/**
 * AI audit klijent — Gemini (free) + Groq fallback.
 * Vraća samo strukturirani JSON nalaza. Matematika ostaje u computeModuleResult.
 */
import type { AuditCategory, AuditFinding, AuditReport, AuditSeverity } from '../types/aiAudit'
import type { ModuleResult, ProjectState } from '../types/project'
import { resolveAiApiKeys } from './aiKeysStorage'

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

/** Sistemska uputstva — AI samo audit/JSON; matematika u lokalnom kodu. */
export const AI_AUDIT_SYSTEM = `Ti si glavni majstorski projektant za BiH (KM).
Zadatak: nađi greške, neusaglašenosti i NEDOSTAJUĆE tehničke stavke; predloži whitelist patch + trase + addMaterials.
ZABRANJENO: računati otpad, packing šipki, zbirove troškovnika ili ukupne cijene — to radi lokalni deterministički kod (computeModuleResult / bihPrices).
DOZVOLJENO u patches.addMaterials: qty (kom/komplet) + unitPriceKm (najpovoljnija BiH referentna ili 0 ako ne znaš).
Fokus: najpovoljnija tehnički ispravna opcija SAMO MATERIJAL (BiH KM) — predloži jeftiniju ispravnu varijantu u tekstu nalaza, bez kompromisa za sigurnost, pad odvoda, hidro, nosivost, vatrootpornost i ispravan rad.
Gdje fali kota/podatak: usvoji logičnu pretpostavku i stavi je u "assumptions" + summaryNote.
Odgovor: ISKLJUČIVO validan JSON (bez markdown).`

const VIEW_HINTS: Record<string, string> = {
  bathroom: 'bath-plan (tlocrt), bath-elev, bath-mep',
  electrical: 'elec-plan (tlocrt), elec-elev, elec-circuits',
  fireplace: 'front, side, top, foundation',
  painting: 'plan, elevation, drywall',
  gateFence: 'front, top, side, foundation',
}

export function buildAuditPrompt(project: ProjectState, result: ModuleResult): string {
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

  const overlays = project.planOverlays ?? { routes: [], marks: [] }
  const manuals = project.manualMaterials ?? []
  const viewHint = VIEW_HINTS[project.moduleId] ?? 'plan'

  return `${AI_AUDIT_SYSTEM}

Modul: ${project.moduleId}
Naziv: ${project.name}
View id-jevi za planOverlays: ${viewHint}
Parametri (SSOT): ${JSON.stringify(slice)}
Sažetak: ${JSON.stringify(result.summary)}
Materijal (već u SSOT): ${JSON.stringify(materials)}
Kupovina: ${JSON.stringify(shopping)}
Postojeća upozorenja: ${JSON.stringify(warnings)}
Već primijenjene trase/oznake: ${JSON.stringify(overlays)}
Već dodate AI/ručne stavke: ${JSON.stringify(manuals)}

CHECKLISTA — redovno provjeri i predloži što fali (kao finding + po potrebi patches/planOverlays/addMaterials):

VODA/ODVOD (kupatilo / vodovod):
- trase hladne i tople vode + odvod („kuda šta ide”) kao planOverlays.routes (coldWater / hotWater / drain)
- pad odvoda 1,5–2%/m (fallPercent 1.5–2 na drain), strelica smjera pada
- gdje stane: 2× koljeno 45° umjesto horizontalnog 90° na PVC/HT
- fitinzi, zaporni/kutni ventili, sifoni/slivnici, cijevna izolacija, obujmice, zaptivni materijal → addMaterials ako fale u specifikaciji
- hidroizolacija usklađena s mokrim zonama + manžetne; oznake elemenata koji fale (marks)

STRUJA:
- FID (RCD), MCB osigurači po krugovima, IP44 u zonama vlage → addMaterials ako fale
- uzemljenje / izjednačavanje potencijala (PE)
- dozne / razvodne kutije / spojnice (WAGO)
- kablovi i namjenski krugovi za veća trošila (bojler, veš, pećnica, klima, indukcija)
- strujne trase od GRO ormara kao planOverlays kind=electrical (viewId elec-plan)

OSTALO (bravarija / kapija, ložište/roštilj/pečenjara, farbanje/rigips):
- brava, vertikalni zasun, podni graničnik, šarke, kvaka → addMaterials ako fale
- konstruktivni profili, sidrenje/temelj, šamot/vatrootpornost, spojni/potrošni elementi
- jasno označi pretpostavke u assumptions[]

JSON shema:
{
  "version": 1,
  "findings": [
    {
      "id": "string-unique",
      "severity": "error"|"warn"|"info",
      "category": "plumbing"|"electrical"|"structure"|"fire"|"finish"|"consistency"|"general",
      "title": "kratko",
      "detail": "objašnjenje + jeftinija ispravna opcija ako ima",
      "summaryNote": "opciono",
      "patches": {
        "bathroom": {},
        "electrical": {},
        "fireplace": {},
        "gateFence": {},
        "painting": {},
        "planOverlays": {
          "routes": [
            {
              "id": "drain-1",
              "kind": "coldWater"|"hotWater"|"drain"|"electrical"|"other",
              "viewId": "bath-plan",
              "points": [{"x":0,"y":0},{"x":100,"y":50}],
              "label": "opciono",
              "fallPercent": 1.5
            }
          ],
          "marks": [{ "id": "m1", "viewId": "bath-plan", "x": 40, "y": 80, "text": "Sifon Ø50" }]
        },
        "addMaterials": [
          {
            "id": "ai-lock",
            "name": "Brava za kapiju",
            "unit": "kom",
            "qty": 1,
            "unitPriceKm": 25,
            "group": "metal",
            "note": "opciono"
          }
        ]
      }
    }
  ],
  "assumptions": ["projektantska pretpostavka…"]
}
patches: poznata SSOT polja + planOverlays (cm) + addMaterials.
addMaterials: samo stavke koje Nisu već u Materijal listi; qty > 0; unitPriceKm = najpovoljnija BiH KM ili 0.
Primijeni odabrano ubacuje addMaterials u specifikaciju/kupovinu. Trase se crtaju TEK na Primijeni.
Nemoj duplicirati postojeće overlay id-jeve ni materijalne id-jeve. Nemoj packing/otpad/zbirove.`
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

/** Aktivni free-tier modeli (stari 2.0-flash / llama-3.3 su POVUCENI → 404). */
const GEMINI_MODELS = ['gemini-flash-latest', 'gemini-3.8-flash', 'gemini-3.5-flash'] as const
const GROQ_MODELS = ['openai/gpt-oss-20b', 'openai/gpt-oss-120b', 'qwen/qwen3.8-27b'] as const

function shortApiError(provider: string, status: number, body: string): string {
  try {
    const j = JSON.parse(body) as { error?: { message?: string } }
    const msg = j.error?.message ?? body
    return `${provider} ${status}: ${msg.slice(0, 160)}`
  } catch {
    return `${provider} ${status}: ${(body || 'greška').slice(0, 160)}`
  }
}

async function callGemini(apiKey: string, prompt: string): Promise<string> {
  const errors: string[] = []
  for (const model of GEMINI_MODELS) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: AI_AUDIT_SYSTEM }] },
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: 'application/json',
        },
      }),
    })
    if (!res.ok) {
      const errText = await res.text().catch(() => '')
      errors.push(shortApiError(`Gemini(${model})`, res.status, errText))
      continue
    }
    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>
    }
    const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? ''
    if (!text.trim()) {
      errors.push(`Gemini(${model}): prazan odgovor`)
      continue
    }
    return text
  }
  throw new Error(errors.join(' · ') || 'Gemini: svi modeli nedostupni')
}

async function callGroq(apiKey: string, prompt: string): Promise<string> {
  const errors: string[] = []
  for (const model of GROQ_MODELS) {
    const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: AI_AUDIT_SYSTEM },
          { role: 'user', content: prompt },
        ],
      }),
    })
    if (!res.ok) {
      const errText = await res.text().catch(() => '')
      errors.push(shortApiError(`Groq(${model})`, res.status, errText))
      continue
    }
    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>
    }
    const text = data.choices?.[0]?.message?.content ?? ''
    if (!text.trim()) {
      errors.push(`Groq(${model}): prazan odgovor`)
      continue
    }
    return text
  }
  throw new Error(errors.join(' · ') || 'Groq: svi modeli nedostupni')
}

export type RunAiAuditResult =
  | { ok: true; report: AuditReport }
  | { ok: false; error: string }

/** Pokreni AI audit: Gemini pa Groq fallback. */
export async function runAiProjectAudit(
  project: ProjectState,
  result: ModuleResult,
): Promise<RunAiAuditResult> {
  const keys = resolveAiApiKeys()
  if (!keys.geminiKey && !keys.groqKey) {
    return {
      ok: false,
      error:
        'Nema API ključa. Dodaj VITE_GEMINI_API_KEY u .env.local ili unesi key u UI (localStorage). Opciono VITE_GROQ_API_KEY / Groq.',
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
