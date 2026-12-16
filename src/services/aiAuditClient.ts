/**
 * AI audit klijent — brzi Gemini Flash + Groq fallback, timeout/Abort.
 * Matematika ostaje u computeModuleResult.
 */
import type {
  AuditCategory,
  AuditFinding,
  AuditPatches,
  AuditReport,
  AuditSeverity,
} from '../types/aiAudit'
import type { ModuleResult, ProjectState } from '../types/project'
import { resolveAiApiKeys } from './aiKeysStorage'
import {
  AUDIT_PATCH_WHITELIST,
  buildAuditCalcSnapshot,
  buildAuditCalcSnapshotCompact,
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

/** Kratka sistemska uputstva — manje tokena → brži JSON. */
export const AI_AUDIT_SYSTEM = `Glavni majstor/crtač BiH (KM). JSON only.
Zadaci: (1) nalazi grešaka/nedostataka vs SSOT+calc; (2) uz ispravljiv nalaz ODMAH patches/patch; (3) drawingPlan (≥1 view).
Sažeto: title≤60 znakova, detail≤120. Bez dugih eseja.
Patch whitelist: SSOT params, planOverlays, addMaterials, drawingPlan.
code_bug + codeTarget za grešku u formuli (bez qty/cijena patcha).
ZABRANJENO: otpad/packing/zbirovi cijena — to je computeModuleResult/bihPrices.
addMaterials: qty + unitPriceKm (BiH ili 0). Samo materijal, najpovoljnija ispravna.
VAŽNO: 0 u SSOT = AUTO (npr. slabLengthCm/slabWidthCm/slabThicknessCm=0, railLengthCm=0, sideEntranceWidthCm=0, sideTableWidthCm=0) — NE prijavljuj kao „nedostaje dimenzija”; calc već računa vrijednost. Patch samo ako je auto rezultat tehnički loš.`

const VIEW_HINTS: Record<string, string> = {
  bathroom: 'bath-plan,bath-elev,bath-mep',
  electrical: 'elec-plan,elec-elev,elec-circuits',
  fireplace: 'front,side,top,foundation',
  painting: 'plan,elevation,drywall',
  gateFence: 'front,top,side,foundation',
}

export type AuditPromptMode = 'auto' | 'manual'

const JSON_SCHEMA_MINI = `{
  "version":1,
  "findings":[{"id":"e1","severity":"error|warn|info","category":"structure|plumbing|electrical|fire|finish|consistency|general|code_bug","title":"kratko","detail":"≤120","patches":{"gateFence":{"postEmbedDepthCm":80}},"codeTarget":"opciono"}],
  "assumptions":["…"],
  "drawingPlan":{"version":1,"title":"Nacrt","views":[{"id":"main","title":"1","viewMode":"tlocrt","elements":[{"id":"w1","kind":"wall","x":0,"y":0,"w":100,"h":12}],"routes":[],"dimensions":[{"id":"d1","orientation":"h","x1":0,"y1":0,"x2":100,"y2":0,"offset":-28,"valueCm":100,"label":"Š"}],"annotations":[]}]}
}`

function moduleSlice(project: ProjectState): unknown {
  return project.moduleId === 'bathroom'
    ? project.bathroom
    : project.moduleId === 'electrical'
      ? project.electrical
      : project.moduleId === 'fireplace'
        ? project.fireplace
        : project.moduleId === 'painting'
          ? project.painting
          : project.gateFence
}

/** Prompt: auto = kompaktan; manual = puni kontekst. */
export function buildAuditPrompt(
  project: ProjectState,
  result: ModuleResult,
  mode: AuditPromptMode = 'manual',
): string {
  const slice = moduleSlice(project)
  const whitelist =
    AUDIT_PATCH_WHITELIST[project.moduleId] ?? AUDIT_PATCH_WHITELIST.gateFence
  const viewHint = VIEW_HINTS[project.moduleId] ?? 'plan'
  const calc =
    mode === 'auto'
      ? buildAuditCalcSnapshotCompact(project, result)
      : buildAuditCalcSnapshot(project, result)

  const overlays =
    mode === 'auto'
      ? {
          routes: (project.planOverlays?.routes ?? []).length,
          marks: (project.planOverlays?.marks ?? []).length,
        }
      : (project.planOverlays ?? { routes: [], marks: [] })

  const manuals =
    mode === 'auto'
      ? (project.manualMaterials ?? []).slice(0, 8).map((m) => ({
          id: m.id,
          name: m.name.slice(0, 40),
          qty: m.qty,
          u: m.unit,
        }))
      : (project.manualMaterials ?? [])

  const activeDrawing = project.drawingPlan
    ? {
        title: project.drawingPlan.title,
        views: project.drawingPlan.views?.length ?? 0,
      }
    : null

  const header =
    mode === 'auto'
      ? 'MODE=auto (kompaktno). Sažeti nalazi+patch+drawingPlan.'
      : 'MODE=manual (puni kontekst). Sažeti nalazi+patch+drawingPlan.'

  return `${AI_AUDIT_SYSTEM}

${header}
Modul: ${project.moduleId} · ${project.name}
Views: ${viewHint}
SSOT: ${JSON.stringify(slice)}
Whitelist: ${JSON.stringify(whitelist)} + planOverlays,addMaterials,drawingPlan
Calc: ${JSON.stringify(calc)}
Overlays: ${JSON.stringify(overlays)}
ManualMat: ${JSON.stringify(manuals)}
Drawing: ${JSON.stringify(activeDrawing)}

Shema: ${JSON_SCHEMA_MINI}
Primijeni→SSOT+computeModuleResult (cijeli project state). Bez packing/zbirova cijena.
0=auto polja ne flaguj kao missing. Svaki nalaz s greškom/dopunom mora imati konkretan patches objekat.`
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
  let title = typeof o.title === 'string' ? o.title.trim() : ''
  let detail = typeof o.detail === 'string' ? o.detail.trim() : ''
  if (!title && !detail) return null
  // Sažmi preduge odgovore (UI + storage)
  if (title.length > 80) title = `${title.slice(0, 77)}…`
  if (detail.length > 200) detail = `${detail.slice(0, 197)}…`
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
    finding.summaryNote = o.summaryNote.trim().slice(0, 160)
  }
  const patchRaw =
    typeof o.patches === 'object' && o.patches !== null
      ? o.patches
      : typeof o.patch === 'object' && o.patch !== null
        ? o.patch
        : null
  if (patchRaw) finding.patches = patchRaw as AuditPatches
  if (typeof o.codeTarget === 'string' && o.codeTarget.trim()) {
    finding.codeTarget = o.codeTarget.trim().slice(0, 160)
  } else if (category === 'code_bug' && !finding.codeTarget) {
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
    ? o.assumptions
        .filter((a): a is string => typeof a === 'string' && a.trim().length > 0)
        .map((a) => a.trim().slice(0, 160))
        .slice(0, 12)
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

/** Brzi modeli prvi; ostali kao rezervni. */
const GEMINI_MODELS = ['gemini-flash-latest', 'gemini-2.0-flash', 'gemini-3.5-flash'] as const
const GROQ_MODELS = [
  'llama-3.1-8b-instant',
  'openai/gpt-oss-20b',
  'llama-3.3-70b-versatile',
] as const

/** Timeout po pokušaju (ms). Auto kraći. */
export const AI_AUDIT_TIMEOUT_MS = {
  auto: 12_000,
  manual: 22_000,
} as const

function shortApiError(provider: string, status: number, body: string): string {
  try {
    const j = JSON.parse(body) as { error?: { message?: string } }
    const msg = j.error?.message ?? body
    return `${provider} ${status}: ${msg.slice(0, 160)}`
  } catch {
    return `${provider} ${status}: ${(body || 'greška').slice(0, 160)}`
  }
}

function mergeSignals(a?: AbortSignal, b?: AbortSignal): AbortSignal | undefined {
  if (!a && !b) return undefined
  if (a && !b) return a
  if (b && !a) return b
  const ctrl = new AbortController()
  const onAbort = () => ctrl.abort()
  if (a!.aborted || b!.aborted) {
    ctrl.abort()
    return ctrl.signal
  }
  a!.addEventListener('abort', onAbort, { once: true })
  b!.addEventListener('abort', onAbort, { once: true })
  return ctrl.signal
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number,
  outer?: AbortSignal,
): Promise<Response> {
  const local = new AbortController()
  const timer = globalThis.setTimeout(() => local.abort(), timeoutMs)
  const signal = mergeSignals(outer, local.signal)
  try {
    return await fetch(url, { ...init, signal })
  } catch (e) {
    if (local.signal.aborted && !outer?.aborted) {
      throw new Error(`Timeout ${Math.round(timeoutMs / 1000)}s`)
    }
    throw e
  } finally {
    globalThis.clearTimeout(timer)
  }
}

async function callGemini(
  apiKey: string,
  prompt: string,
  timeoutMs: number,
  signal?: AbortSignal,
  onModel?: (model: string) => void,
): Promise<string> {
  const errors: string[] = []
  for (const model of GEMINI_MODELS) {
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError')
    onModel?.(model)
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`
    try {
      const res = await fetchWithTimeout(
        url,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: AI_AUDIT_SYSTEM }] },
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: 0.15,
              maxOutputTokens: 4096,
              responseMimeType: 'application/json',
            },
          }),
        },
        timeoutMs,
        signal,
      )
      if (!res.ok) {
        const errText = await res.text().catch(() => '')
        errors.push(shortApiError(`Gemini(${model})`, res.status, errText))
        continue
      }
      const data = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>
      }
      const text =
        data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? ''
      if (!text.trim()) {
        errors.push(`Gemini(${model}): prazan odgovor`)
        continue
      }
      return text
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') throw e
      errors.push(
        `Gemini(${model}): ${e instanceof Error ? e.message : String(e)}`.slice(0, 160),
      )
    }
  }
  throw new Error(errors.join(' · ') || 'Gemini: svi modeli nedostupni')
}

async function callGroq(
  apiKey: string,
  prompt: string,
  timeoutMs: number,
  signal?: AbortSignal,
  onModel?: (model: string) => void,
): Promise<string> {
  const errors: string[] = []
  for (const model of GROQ_MODELS) {
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError')
    onModel?.(model)
    try {
      const res = await fetchWithTimeout(
        'https://api.groq.com/openai/v1/chat/completions',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            model,
            temperature: 0.15,
            max_tokens: 4096,
            response_format: { type: 'json_object' },
            messages: [
              { role: 'system', content: AI_AUDIT_SYSTEM },
              { role: 'user', content: prompt },
            ],
          }),
        },
        timeoutMs,
        signal,
      )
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
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') throw e
      errors.push(`Groq(${model}): ${e instanceof Error ? e.message : String(e)}`.slice(0, 160))
    }
  }
  throw new Error(errors.join(' · ') || 'Groq: svi modeli nedostupni')
}

export type RunAiAuditResult =
  | { ok: true; report: AuditReport; durationMs: number; provider: 'gemini' | 'groq' }
  | { ok: false; error: string; durationMs: number; aborted?: boolean }

export interface RunAiAuditOptions {
  mode?: AuditPromptMode
  signal?: AbortSignal
  onProgress?: (message: string) => void
}

/** Pokreni AI audit: brzi Gemini → Groq, s timeout/abort. */
export async function runAiProjectAudit(
  project: ProjectState,
  result: ModuleResult,
  options: RunAiAuditOptions = {},
): Promise<RunAiAuditResult> {
  const t0 = performance.now()
  const mode = options.mode ?? 'manual'
  const timeoutMs = AI_AUDIT_TIMEOUT_MS[mode]
  const keys = resolveAiApiKeys()
  if (!keys.geminiKey && !keys.groqKey) {
    return {
      ok: false,
      durationMs: performance.now() - t0,
      error:
        'Nema API ključa. Dodaj VITE_GEMINI_API_KEY u .env.local ili unesi key u UI (localStorage). Opciono VITE_GROQ_API_KEY / Groq.',
    }
  }

  const prompt = buildAuditPrompt(project, result, mode)
  const errors: string[] = []
  const signal = options.signal

  if (keys.geminiKey) {
    try {
      options.onProgress?.('Provjera u toku (Gemini)…')
      const text = await callGemini(
        keys.geminiKey,
        prompt,
        timeoutMs,
        signal,
        (model) => options.onProgress?.(`Provjera u toku (Gemini · ${model})…`),
      )
      const parsed = extractJsonObject(text)
      const report = parseAuditReportJson(parsed, 'gemini')
      return {
        ok: true,
        report,
        provider: 'gemini',
        durationMs: performance.now() - t0,
      }
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') {
        return {
          ok: false,
          aborted: true,
          durationMs: performance.now() - t0,
          error: 'Provjera prekinuta',
        }
      }
      errors.push(e instanceof Error ? e.message : String(e))
      options.onProgress?.('Gemini nije stigao — prelazim na Groq…')
    }
  }

  if (keys.groqKey) {
    try {
      options.onProgress?.('Provjera u toku (Groq)…')
      const text = await callGroq(
        keys.groqKey,
        prompt,
        timeoutMs,
        signal,
        (model) => options.onProgress?.(`Provjera u toku (Groq · ${model})…`),
      )
      const parsed = extractJsonObject(text)
      const report = parseAuditReportJson(parsed, 'groq')
      return {
        ok: true,
        report,
        provider: 'groq',
        durationMs: performance.now() - t0,
      }
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') {
        return {
          ok: false,
          aborted: true,
          durationMs: performance.now() - t0,
          error: 'Provjera prekinuta',
        }
      }
      errors.push(e instanceof Error ? e.message : String(e))
    }
  }

  return {
    ok: false,
    durationMs: performance.now() - t0,
    error: errors.join(' · ') || 'AI audit nije uspio',
  }
}

export function formatAuditDuration(ms: number): string {
  const s = ms / 1000
  return s < 10 ? s.toFixed(1) : String(Math.round(s))
}
