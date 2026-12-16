/**
 * AI audit klijent — Gemini (free) + Groq fallback.
 * Vraća samo strukturirani JSON nalaza. Matematika ostaje u computeModuleResult.
 */
import type { AuditCategory, AuditFinding, AuditReport, AuditSeverity } from '../types/aiAudit'
import type { ModuleResult, ProjectState } from '../types/project'
import { loadAiApiKeys } from './aiKeysStorage'

const SEVERITIES: AuditSeverity[] = ['error', 'warn', 'info']
const CATEGORIES: AuditCategory[] = [
  'plumbing',
  'electrical',
  'structure',
  'fire',
  'finish',
  'consistency',
  'general',
]

function buildAuditPrompt(project: ProjectState, result: ModuleResult): string {
  const materials = result.materials.map((m) => ({
    id: m.id,
    name: m.name,
    unit: m.unit,
    clean: m.cleanQty,
    waste: m.wasteQty,
    total: m.totalQty,
  }))
  const shopping = (result.shoppingList ?? []).map((s) => ({
    id: s.id,
    name: s.name,
    unit: s.unit,
    qty: s.qty,
    group: s.group,
  }))
  const warnings = (result.warnings ?? []).map((w) => ({
    id: w.id,
    severity: w.severity,
    message: w.message,
  }))

  const slice =
    project.moduleId === 'bathroom'
      ? project.bathroom
      : project.moduleId === 'electrical'
        ? project.electrical
        : project.moduleId === 'fireplace'
          ? project.fireplace
          : project.moduleId === 'painting'
            ? project.painting
            : project.gateFence

  return `Ti si majstorski projektant (BiH). Analiziraj projekat i nađi greške, neusaglašenosti i nedostajuće stavke.
NE RAČUNAJ količine, otpad ni cijene — to radi lokalni kod. Vrati SAMO JSON (bez markdown).

Modul: ${project.moduleId}
Naziv: ${project.name}
Parametri (SSOT): ${JSON.stringify(slice)}
Sažetak: ${JSON.stringify(result.summary)}
Materijal: ${JSON.stringify(materials)}
Kupovina: ${JSON.stringify(shopping)}
Postojeća upozorenja: ${JSON.stringify(warnings)}

Provjeri po domeni:
- voda/odvod: trase H/T, pad 1.5–2%/m, fitinzi, ventili, sifoni/slivnici, izolacija, hidro, 2×45° umjesto horizontalnih 90
- struja: FID, osigurači, IP44 u mokrim zonama, PE/uzemljenje, dozne, kablovi za veća trošila
- konstrukcija/ložište/završni: profili, sidrenje, šamot, spojni materijal

JSON shema:
{
  "version": 1,
  "findings": [
    {
      "id": "string-unique",
      "severity": "error"|"warn"|"info",
      "category": "plumbing"|"electrical"|"structure"|"fire"|"finish"|"consistency"|"general",
      "title": "kratko",
      "detail": "objašnjenje",
      "summaryNote": "opciono napomena za sažetak",
      "patches": {
        "bathroom": { },
        "electrical": { },
        "fireplace": { },
        "gateFence": { },
        "painting": { },
        "planOverlays": {
          "routes": [
            {
              "id": "drain-1",
              "kind": "coldWater"|"hotWater"|"drain"|"electrical"|"other",
              "viewId": "bath-plan|elec-plan|…",
              "points": [{"x":0,"y":0},{"x":100,"y":50}],
              "label": "opciono",
              "fallPercent": 1.5
            }
          ],
          "marks": [
            { "id": "m1", "viewId": "bath-plan", "x": 40, "y": 80, "text": "Sifon Ø50" }
          ]
        }
      }
    }
  ],
  "assumptions": ["kratke pretpostavke gdje fali podatak"]
}
patches: samo poznata SSOT polja (cm, boolean, enum) + planOverlays trase/oznake u cm.
Za odvod stavi kind=drain + fallPercent 1.5–2 i strelica (renderer). Nemoj stavljati qty/cijene.`
}

function extractJsonObject(text: string): unknown {
  const trimmed = text.trim()
  const fence = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i)
  const body = fence ? fence[1].trim() : trimmed
  const start = body.indexOf('{')
  const end = body.lastIndexOf('}')
  if (start < 0 || end <= start) throw new Error('AI odgovor nije JSON objekat')
  return JSON.parse(body.slice(start, end + 1)) as unknown
}

function asFinding(raw: unknown, index: number): AuditFinding | null {
  if (typeof raw !== 'object' || raw === null) return null
  const o = raw as Record<string, unknown>
  const severity = SEVERITIES.includes(o.severity as AuditSeverity)
    ? (o.severity as AuditSeverity)
    : 'warn'
  const category = CATEGORIES.includes(o.category as AuditCategory)
    ? (o.category as AuditCategory)
    : 'general'
  const title = typeof o.title === 'string' ? o.title.trim() : ''
  const detail = typeof o.detail === 'string' ? o.detail.trim() : ''
  if (!title && !detail) return null
  const id =
    typeof o.id === 'string' && o.id.trim()
      ? o.id.trim()
      : `ai-${index + 1}-${title.slice(0, 24).replace(/\s+/g, '-') || 'finding'}`
  const finding: AuditFinding = {
    id,
    severity,
    category,
    title: title || `Nalaz ${index + 1}`,
    detail: detail || title,
  }
  if (typeof o.summaryNote === 'string' && o.summaryNote.trim()) {
    finding.summaryNote = o.summaryNote.trim()
  }
  if (typeof o.patches === 'object' && o.patches !== null) {
    finding.patches = o.patches as AuditFinding['patches']
  }
  return finding
}

export function parseAuditReportJson(
  raw: unknown,
  provider: 'gemini' | 'groq',
): AuditReport {
  if (typeof raw !== 'object' || raw === null) {
    throw new Error('Neispravan AI audit JSON')
  }
  const o = raw as Record<string, unknown>
  const findingsIn = Array.isArray(o.findings) ? o.findings : []
  const findings = findingsIn
    .map((f, i) => asFinding(f, i))
    .filter((f): f is AuditFinding => f != null)
  const assumptions = Array.isArray(o.assumptions)
    ? o.assumptions.filter((a): a is string => typeof a === 'string' && a.trim().length > 0)
    : []
  return {
    version: 1,
    provider,
    findings,
    assumptions,
  }
}

async function callGemini(apiKey: string, prompt: string): Promise<string> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.2,
        responseMimeType: 'application/json',
      },
    }),
  })
  if (!res.ok) {
    const errText = await res.text().catch(() => '')
    throw new Error(`Gemini ${res.status}: ${errText.slice(0, 180) || res.statusText}`)
  }
  const data = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>
  }
  const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? ''
  if (!text.trim()) throw new Error('Gemini: prazan odgovor')
  return text
}

async function callGroq(apiKey: string, prompt: string): Promise<string> {
  const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: 'llama-3.3-70b-versatile',
      temperature: 0.2,
      response_format: { type: 'json_object' },
      messages: [
        {
          role: 'system',
          content:
            'Vraćaš isključivo validan JSON za majstorski audit projekta. Bez markdowna.',
        },
        { role: 'user', content: prompt },
      ],
    }),
  })
  if (!res.ok) {
    const errText = await res.text().catch(() => '')
    throw new Error(`Groq ${res.status}: ${errText.slice(0, 180) || res.statusText}`)
  }
  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>
  }
  const text = data.choices?.[0]?.message?.content ?? ''
  if (!text.trim()) throw new Error('Groq: prazan odgovor')
  return text
}

export type RunAiAuditResult =
  | { ok: true; report: AuditReport }
  | { ok: false; error: string }

/** Pokreni AI audit: Gemini pa Groq fallback. */
export async function runAiProjectAudit(
  project: ProjectState,
  result: ModuleResult,
): Promise<RunAiAuditResult> {
  const keys = loadAiApiKeys()
  if (!keys.geminiKey && !keys.groqKey) {
    return {
      ok: false,
      error:
        'Unesi besplatni Gemini API key (Google AI Studio). Opciono i Groq key kao rezervu.',
    }
  }

  const prompt = buildAuditPrompt(project, result)
  const errors: string[] = []

  if (keys.geminiKey) {
    try {
      const text = await callGemini(keys.geminiKey, prompt)
      const parsed = extractJsonObject(text)
      return { ok: true, report: parseAuditReportJson(parsed, 'gemini') }
    } catch (e) {
      errors.push(e instanceof Error ? e.message : String(e))
    }
  }

  if (keys.groqKey) {
    try {
      const text = await callGroq(keys.groqKey, prompt)
      const parsed = extractJsonObject(text)
      return { ok: true, report: parseAuditReportJson(parsed, 'groq') }
    } catch (e) {
      errors.push(e instanceof Error ? e.message : String(e))
    }
  }

  return {
    ok: false,
    error: errors.join(' · ') || 'AI audit nije uspio',
  }
}
