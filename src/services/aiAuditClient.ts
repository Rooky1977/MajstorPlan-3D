/**
 * AI audit klijent — Gemini (free) + Groq fallback.
 * Vraća samo strukturirani JSON nalaza. Matematika ostaje u computeModuleResult.
 */
import type { AuditCategory, AuditFinding, AuditPatches, AuditReport, AuditSeverity } from '../types/aiAudit'
import type { ModuleResult, ProjectState } from '../types/project'
import { resolveAiApiKeys } from './aiKeysStorage'
import {
  AUDIT_PATCH_WHITELIST,
  buildAuditCalcSnapshot,
} from './auditCalcSnapshot'
import { sanitizeDrawingPlan } from './drawingPlan'

const SEVERITIES: AuditSeverity[] = ['error', 'warn', 'info']
const CATEGORIES: AuditCategory[] = [
  'plumbing',
  'electrical',
  'structure',
  'fire',
  'finish',
  'consistency',
  'general',
  'code_bug',
]

/** Sistemska uputstva — AI glavni projektant/crtač; matematika u lokalnom kodu. */
export const AI_AUDIT_SYSTEM = `Ti si GLAVNI majstorski projektant i crtač tehničkog nacrta za BiH (KM).
Zadatak: (1) nađi greške/neusaglašenosti/nedostatke između parametara, nacrta i IZRAČUNATIH vrijednosti (calcSnapshot); (2) UZ SVAKI ispravljiv nalaz ODMAH daj konkretan whitelist patch (polje patches ili patch); (3) OBAVEZNO generiši drawingPlan.
PRAVILO PATCH: ako se greška može ispraviti SSOT parametrom, okovom, trasom ili addMaterials — NE ostavljaj samo tekst; pošalji patches.
Ako je greška očigledno u FORMULI koda (pogrešan zbir/jedinica/packing) — category "code_bug", codeTarget = tačan naziv funkcije/polja (npr. "gateFence.concreteVolumeM3"); NEMOJ patch-ovati količine/cijene.
ZABRANJENO: računati otpad, packing šipki, zbirove troškovnika ili ukupne cijene — to radi lokalni computeModuleResult / bihPrices.
DOZVOLJENO u patches.addMaterials: qty + unitPriceKm (BiH referent ili 0).
Fokus: najpovoljnija tehnički ispravna opcija SAMO MATERIJAL (BiH KM).
Odgovor: ISKLJUČIVO validan JSON (bez markdown).`

const VIEW_HINTS: Record<string, string> = {
  bathroom: 'bath-plan (tlocrt), bath-elev, bath-mep',
  electrical: 'elec-plan (tlocrt), elec-elev, elec-circuits',
  fireplace: 'front, side, top, foundation',
  painting: 'plan, elevation, drywall',
  gateFence: 'front, top, side, foundation',
}

export function buildAuditPrompt(project: ProjectState, result: ModuleResult): string {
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

  const calcSnapshot = buildAuditCalcSnapshot(project, result)
  const overlays = project.planOverlays ?? { routes: [], marks: [] }
  const manuals = project.manualMaterials ?? []
  const activeDrawing = project.drawingPlan
    ? { title: project.drawingPlan.title, views: project.drawingPlan.views?.length ?? 0 }
    : null
  const viewHint = VIEW_HINTS[project.moduleId] ?? 'plan'
  const whitelist =
    AUDIT_PATCH_WHITELIST[project.moduleId] ?? AUDIT_PATCH_WHITELIST.gateFence

  return `${AI_AUDIT_SYSTEM}

Modul: ${project.moduleId}
Naziv: ${project.name}
View id-jevi (hint): ${viewHint}
Parametri (SSOT ulaz): ${JSON.stringify(slice)}
Whitelist patch ključevi (${project.moduleId}): ${JSON.stringify(whitelist)}
+ planOverlays, addMaterials, drawingPlan

IZRAČUNATO (computeModuleResult — usporedi s ulazom/nacrtom):
${JSON.stringify(calcSnapshot)}

Već primijenjene trase/oznake: ${JSON.stringify(overlays)}
Već dodate AI/ručne stavke: ${JSON.stringify(manuals)}
Aktivan drawingPlan: ${JSON.stringify(activeDrawing)}

PRAVILO NALAZA:
- Greška/nedostatak koji se može ispraviti stanjem → OBAVEZNO "patches" (ili alias "patch") s dozvoljenim ključevima.
- Primjeri: plitak ukop → gateFence.postEmbedDepthCm; fali brava → addMaterials; fali trasa → planOverlays/drawingPlan.routes.
- Neslaganje clean+waste vs total / pogrešna jedinica u formuli → category "code_bug" + codeTarget (bez qty patcha).
- drawingPlan: ≥1 view (elements + dimensions).

JSON shema:
{
  "version": 1,
  "findings": [
    {
      "id": "embed-fix",
      "severity": "error",
      "category": "structure",
      "title": "Ukop stuba prenizak",
      "detail": "Preporuka ≥60–80 cm",
      "summaryNote": "Ukop podešen na 80 cm",
      "patches": { "gateFence": { "postEmbedDepthCm": 80, "postFootingWidthCm": 40 } }
    },
    {
      "id": "miss-lock",
      "severity": "warn",
      "category": "structure",
      "title": "Nedostaje brava",
      "detail": "Dodaj bravu",
      "patch": {
        "addMaterials": [
          { "id": "ai-lock", "name": "Brava", "unit": "kom", "qty": 1, "unitPriceKm": 25, "group": "metal" }
        ]
      }
    },
    {
      "id": "bug-vol",
      "severity": "error",
      "category": "code_bug",
      "title": "Sumnja na formulu betona",
      "detail": "Zapremina ne odgovara stopi×ukop×stubovi",
      "codeTarget": "gateFence.concreteVolumeM3"
    }
  ],
  "assumptions": ["…"],
  "drawingPlan": {
    "version": 1,
    "title": "Tehnički nacrt",
    "legend": ["HV", "TV", "Odvod"],
    "notes": ["samo materijal · najpovoljnija ispravna"],
    "views": [
      {
        "id": "main",
        "title": "1 — Tlocrt / izgled",
        "viewMode": "tlocrt",
        "elements": [
          { "id": "wall-1", "kind": "wall", "x": 0, "y": 0, "w": 300, "h": 12, "label": "Zid" }
        ],
        "routes": [
          { "id": "drain-1", "kind": "drain", "points": [{"x":40,"y":20},{"x":120,"y":80}], "fallPercent": 1.5, "label": "ODVOD" }
        ],
        "dimensions": [
          { "id": "d-w", "orientation": "h", "x1": 0, "y1": 0, "x2": 300, "y2": 0, "offset": -36, "valueCm": 300, "label": "Širina" }
        ],
        "annotations": [{ "id": "a1", "x": 10, "y": 10, "text": "±0,00", "kind": "note" }]
      }
    ]
  }
}
Primijeni odabrano → SSOT + computeModuleResult + osvježen nacrt/spec. Nemoj packing/otpad/zbirove cijena.`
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
  // AI može slati "patches" ili alias "patch"
  const patchRaw =
    typeof o.patches === 'object' && o.patches !== null
      ? o.patches
      : typeof o.patch === 'object' && o.patch !== null
        ? o.patch
        : null
  if (patchRaw) {
    finding.patches = patchRaw as AuditPatches
  }
  if (typeof o.codeTarget === 'string' && o.codeTarget.trim()) {
    finding.codeTarget = o.codeTarget.trim().slice(0, 160)
  } else if (category === 'code_bug' && !finding.codeTarget) {
    // Pokušaj izvući iz detail/title ako AI zaboravi polje
    const hint = `${title} ${detail}`.match(
      /\b([a-zA-Z][\w.]{2,80}(?:Volume|Qty|Count|Length|Depth|Width|Bars|Purchase)[\w.]*)\b/,
    )
    if (hint) finding.codeTarget = hint[1]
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
  const drawingPlan = sanitizeDrawingPlan(o.drawingPlan)
  const report: AuditReport = {
    version: 1,
    provider,
    findings,
    assumptions,
  }
  if (drawingPlan) report.drawingPlan = drawingPlan
  return report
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
