/**
 * Deterministička primjena AI nalaza na ProjectState.
 * Whitelist: SSOT parametri + planOverlays + addMaterials (nedostajuće stavke).
 * Otpad / packing / zbirove i dalje računa lokalni kod.
 */
import type { AuditFinding, AuditPatches, AuditReport } from '../types/aiAudit'
import { mergePlanOverlays, sanitizePlanOverlays } from '../plans/planOverlays'
import type {
  BathroomParams,
  ElectricalParams,
  FireplaceParams,
  GateFenceParams,
  PaintingParams,
  PlanOverlays,
  ProjectState,
} from '../types/project'
import {
  drawingPlanHasContent,
  drawingPlanToOverlays,
  mergeDrawingPlans,
  sanitizeDrawingPlan,
} from './drawingPlan'
import {
  mergeManualMaterialLists,
  sanitizeManualMaterials,
  seedManualMaterialPrices,
} from './manualMaterials'

const BATHROOM_KEYS = new Set<keyof BathroomParams>([
  'lengthCm',
  'widthCm',
  'heightCm',
  'doorPosCm',
  'doorWidthCm',
  'windowWidthCm',
  'windowPosCm',
  'stackPosCm',
  'wetZone',
  'wcType',
  'sinkCabinet',
  'boiler',
  'washingMachine',
  'drainType',
  'floorHeating',
  'towelRadiator',
])

const ELECTRICAL_KEYS = new Set<keyof ElectricalParams>([
  'scope',
  'lengthCm',
  'widthCm',
  'heightCm',
  'areaM2',
  'routeLengthM',
  'socketsNormal',
  'socketsMulti',
  'socketsIp44',
  'lights',
  'switchesSimple',
  'switchesSeries',
  'switchesAlternating',
  'boiler',
  'washingMachine',
  'dryer',
  'oven',
  'induction3ph',
  'acUnit',
  'floorHeating',
])

const FIREPLACE_KEYS = new Set<keyof FireplaceParams>([
  'widthCm',
  'depthCm',
  'heightCm',
  'fireboxWidthCm',
  'fireboxHeightCm',
  'fireboxDepthCm',
  'chamotteThicknessCm',
  'chimneyHeightCm',
  'chimneyOuterCm',
  'chimneyInnerCm',
  'includeHood',
  'lambSpit',
  'sideTable',
  'sideTableWidthCm',
  'sideTableHeightCm',
  'includeSlab',
  'slabLengthCm',
  'slabWidthCm',
  'slabThicknessCm',
  'pecenjara',
])

const GATE_KEYS = new Set<keyof GateFenceParams>([
  'mode',
  'widthCm',
  'heightCm',
  'stripWidthCm',
  'stripDepthCm',
  'postEmbedDepthCm',
  'postFootingWidthCm',
  'postFootingLengthCm',
  'sideEntrance',
  'sideEntranceWidthCm',
  'railLengthCm',
  'wheelCount',
])

const PAINTING_KEYS = new Set<keyof PaintingParams>([
  'roomLengthM',
  'roomWidthM',
  'roomHeightM',
  'paintCeiling',
  'doorCount',
  'windowCount',
  'drywallEnabled',
  'drywallSides',
  'drywallWidthCm',
  'drywallHeightCm',
  'drywallCdSpacingCm',
])

function pickFiniteNumber(v: unknown): number | undefined {
  if (typeof v !== 'number' || !Number.isFinite(v)) return undefined
  return v
}

function pickBool(v: unknown): boolean | undefined {
  return typeof v === 'boolean' ? v : undefined
}

function pickStringEnum<T extends string>(v: unknown, allowed: readonly T[]): T | undefined {
  return typeof v === 'string' && (allowed as readonly string[]).includes(v)
    ? (v as T)
    : undefined
}

function assignNum(out: Record<string, unknown>, key: string, v: unknown): void {
  const n = pickFiniteNumber(v)
  if (n !== undefined && n >= 0) out[key] = n
}

function assignBool(out: Record<string, unknown>, key: string, v: unknown): void {
  const b = pickBool(v)
  if (b !== undefined) out[key] = b
}

function sanitizeBathroom(raw: Partial<BathroomParams> | undefined): Partial<BathroomParams> {
  if (!raw) return {}
  const out: Record<string, unknown> = {}
  for (const key of Object.keys(raw) as Array<keyof BathroomParams>) {
    if (!BATHROOM_KEYS.has(key)) continue
    const v = raw[key]
    if (key === 'wetZone') {
      const e = pickStringEnum(v, ['showerWalkIn', 'bathtub'] as const)
      if (e) out.wetZone = e
      continue
    }
    if (key === 'wcType') {
      const e = pickStringEnum(v, ['floor', 'wallHung'] as const)
      if (e) out.wcType = e
      continue
    }
    if (key === 'drainType') {
      const e = pickStringEnum(v, ['channel', 'floorTrap'] as const)
      if (e) out.drainType = e
      continue
    }
    if (
      key === 'sinkCabinet' ||
      key === 'boiler' ||
      key === 'washingMachine' ||
      key === 'floorHeating' ||
      key === 'towelRadiator'
    ) {
      assignBool(out, key, v)
      continue
    }
    assignNum(out, key, v)
  }
  return out as Partial<BathroomParams>
}

function sanitizeElectrical(raw: Partial<ElectricalParams> | undefined): Partial<ElectricalParams> {
  if (!raw) return {}
  const out: Record<string, unknown> = {}
  for (const key of Object.keys(raw) as Array<keyof ElectricalParams>) {
    if (!ELECTRICAL_KEYS.has(key)) continue
    const v = raw[key]
    if (key === 'scope') {
      const e = pickStringEnum(v, ['bathroom', 'room', 'garage', 'byPoints'] as const)
      if (e) out.scope = e
      continue
    }
    if (
      key === 'boiler' ||
      key === 'washingMachine' ||
      key === 'dryer' ||
      key === 'oven' ||
      key === 'induction3ph' ||
      key === 'acUnit' ||
      key === 'floorHeating'
    ) {
      assignBool(out, key, v)
      continue
    }
    assignNum(out, key, v)
  }
  return out as Partial<ElectricalParams>
}

function sanitizeFireplace(raw: Partial<FireplaceParams> | undefined): Partial<FireplaceParams> {
  if (!raw) return {}
  const out: Record<string, unknown> = {}
  for (const key of Object.keys(raw) as Array<keyof FireplaceParams>) {
    if (!FIREPLACE_KEYS.has(key)) continue
    const v = raw[key]
    if (
      key === 'includeHood' ||
      key === 'lambSpit' ||
      key === 'sideTable' ||
      key === 'includeSlab' ||
      key === 'pecenjara'
    ) {
      assignBool(out, key, v)
      continue
    }
    assignNum(out, key, v)
  }
  return out as Partial<FireplaceParams>
}

function sanitizeGate(raw: Partial<GateFenceParams> | undefined): Partial<GateFenceParams> {
  if (!raw) return {}
  const out: Record<string, unknown> = {}
  for (const key of Object.keys(raw) as Array<keyof GateFenceParams>) {
    if (!GATE_KEYS.has(key)) continue
    const v = raw[key]
    if (key === 'mode') {
      const e = pickStringEnum(v, ['single', 'double', 'fence', 'sliding'] as const)
      if (e) out.mode = e
      continue
    }
    if (key === 'sideEntrance') {
      assignBool(out, key, v)
      continue
    }
    assignNum(out, key, v)
  }
  return out as Partial<GateFenceParams>
}

function sanitizePainting(raw: Partial<PaintingParams> | undefined): Partial<PaintingParams> {
  if (!raw) return {}
  const out: Record<string, unknown> = {}
  for (const key of Object.keys(raw) as Array<keyof PaintingParams>) {
    if (!PAINTING_KEYS.has(key)) continue
    const v = raw[key]
    if (key === 'paintCeiling' || key === 'drywallEnabled') {
      assignBool(out, key, v)
      continue
    }
    if (key === 'drywallSides') {
      const n = pickFiniteNumber(v)
      if (n === 1 || n === 2) out.drywallSides = n
      continue
    }
    assignNum(out, key, v)
  }
  return out as Partial<PaintingParams>
}

export function sanitizeAuditPatches(patches: AuditPatches | undefined): AuditPatches {
  if (!patches) return {}
  const overlays = patches.planOverlays
    ? sanitizePlanOverlays(patches.planOverlays)
    : undefined
  const addMaterials = sanitizeManualMaterials(patches.addMaterials)
  const drawingPlan = sanitizeDrawingPlan(patches.drawingPlan)
  return {
    bathroom: sanitizeBathroom(patches.bathroom),
    electrical: sanitizeElectrical(patches.electrical),
    fireplace: sanitizeFireplace(patches.fireplace),
    gateFence: sanitizeGate(patches.gateFence),
    painting: sanitizePainting(patches.painting),
    planOverlays:
      overlays && (overlays.routes.length > 0 || overlays.marks.length > 0)
        ? overlays
        : undefined,
    addMaterials: addMaterials.length ? addMaterials : undefined,
    drawingPlan,
  }
}

function mergePatch<T extends object>(base: T, patch: Partial<T> | undefined): T {
  if (!patch || Object.keys(patch).length === 0) return base
  return { ...base, ...patch }
}

export interface ApplyAuditResult {
  project: ProjectState
  appliedFindingIds: string[]
  notes: string[]
}

/** Spoji odabrane nalaze u novo ProjectState (ne mutira ulaz). */
export function applyAuditFindings(
  project: ProjectState,
  report: AuditReport,
  selectedIds?: Set<string>,
): ApplyAuditResult {
  const findings = report.findings.filter((f) => !selectedIds || selectedIds.has(f.id))
  let next = { ...project }
  const applied: string[] = []
  const notes: string[] = []

  for (const f of findings) {
    const clean = sanitizeAuditPatches(f.patches)
    const before = JSON.stringify({
      b: next.bathroom,
      e: next.electrical,
      f: next.fireplace,
      g: next.gateFence,
      p: next.painting,
      o: next.planOverlays,
      m: next.manualMaterials,
      d: next.drawingPlan,
    })
    let nextOverlays: PlanOverlays = clean.planOverlays
      ? mergePlanOverlays(next.planOverlays ?? { routes: [], marks: [] }, clean.planOverlays)
      : (next.planOverlays ?? { routes: [], marks: [] })
    const nextMaterials = clean.addMaterials?.length
      ? mergeManualMaterialLists(next.manualMaterials, clean.addMaterials)
      : next.manualMaterials
    if (clean.addMaterials?.length) {
      seedManualMaterialPrices(clean.addMaterials)
    }
    let nextDrawing = next.drawingPlan
    if (clean.drawingPlan) {
      nextDrawing = mergeDrawingPlans(nextDrawing, clean.drawingPlan)
      // Sync routes/annotations → planOverlays za kompatibilnost
      nextOverlays = mergePlanOverlays(nextOverlays, drawingPlanToOverlays(clean.drawingPlan))
    }
    next = {
      ...next,
      bathroom: mergePatch(next.bathroom, clean.bathroom),
      electrical: mergePatch(next.electrical, clean.electrical),
      fireplace: mergePatch(next.fireplace, clean.fireplace),
      gateFence: mergePatch(next.gateFence, clean.gateFence),
      painting: mergePatch(next.painting, clean.painting),
      planOverlays: nextOverlays,
      manualMaterials: nextMaterials,
      drawingPlan: nextDrawing,
    }
    const after = JSON.stringify({
      b: next.bathroom,
      e: next.electrical,
      f: next.fireplace,
      g: next.gateFence,
      p: next.painting,
      o: next.planOverlays,
      m: next.manualMaterials,
      d: next.drawingPlan,
    })
    if (before !== after) applied.push(f.id)
    if (f.summaryNote?.trim()) notes.push(f.summaryNote.trim())
    else if (f.title.trim()) notes.push(`AI: ${f.title.trim()}`)
  }

  // Report-level drawingPlan (glavni AI nacrt) — uvijek pri Primijeni odabranih nalaza
  const reportPlan = sanitizeDrawingPlan(report.drawingPlan)
  if (reportPlan && findings.length > 0) {
    const beforeDp = JSON.stringify(next.drawingPlan)
    next = {
      ...next,
      drawingPlan: mergeDrawingPlans(next.drawingPlan, reportPlan),
      planOverlays: mergePlanOverlays(
        next.planOverlays ?? { routes: [], marks: [] },
        drawingPlanToOverlays(reportPlan),
      ),
    }
    if (JSON.stringify(next.drawingPlan) !== beforeDp) {
      notes.push(`AI nacrt: ${reportPlan.title || 'tehnički drawingPlan'}`)
      if (!applied.length) applied.push('drawingPlan')
    }
  }

  for (const a of report.assumptions) {
    if (a.trim()) notes.push(`Pretpostavka: ${a.trim()}`)
  }

  // Uvijek novo updatedAt → store.derive → computeModuleResult → ekran + izvoz
  return {
    project: { ...next, updatedAt: new Date().toISOString() },
    appliedFindingIds: applied,
    notes,
  }
}

export function findingHasPatch(f: AuditFinding): boolean {
  const p = sanitizeAuditPatches(f.patches)
  return Boolean(
    (p.bathroom && Object.keys(p.bathroom).length) ||
      (p.electrical && Object.keys(p.electrical).length) ||
      (p.fireplace && Object.keys(p.fireplace).length) ||
      (p.gateFence && Object.keys(p.gateFence).length) ||
      (p.painting && Object.keys(p.painting).length) ||
      (p.planOverlays &&
        (p.planOverlays.routes.length > 0 || p.planOverlays.marks.length > 0)) ||
      (p.addMaterials && p.addMaterials.length > 0) ||
      drawingPlanHasContent(p.drawingPlan),
  )
}
