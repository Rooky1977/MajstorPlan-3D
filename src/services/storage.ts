import type {
  BathroomParams,
  ElectricalParams,
  FireplaceParams,
  GateFenceParams,
  PaintingParams,
  ProjectState,
  SceneLayers,
} from '../types/project'
import {
  DEFAULT_BATHROOM,
  DEFAULT_ELECTRICAL,
  DEFAULT_FIREPLACE,
  DEFAULT_GATE_FENCE,
  DEFAULT_LAYERS,
  DEFAULT_PAINTING,
} from '../types/project'
import { sanitizePlanOverlays } from '../plans/planOverlays'
import { sanitizeDrawingPlan } from './drawingPlan'
import { sanitizeManualMaterials } from './manualMaterials'

const STORAGE_KEY = 'majstorplan3d.project.v4'

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null
}

export function saveProject(project: ProjectState): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(project))
}

export function loadProject(): ProjectState | null {
  const raw =
    localStorage.getItem(STORAGE_KEY) ??
    localStorage.getItem('majstorplan3d.project.v3') ??
    localStorage.getItem('majstorplan3d.project.v2') ??
    localStorage.getItem('majstorplan3d.project.v1')
  if (!raw) return null
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!isObject(parsed)) return null
    return normalizeProject(parsed)
  } catch {
    return null
  }
}

export function clearProject(): void {
  localStorage.removeItem(STORAGE_KEY)
}

function mergeGate(raw: unknown): GateFenceParams {
  return { ...DEFAULT_GATE_FENCE, ...(isObject(raw) ? (raw as Partial<GateFenceParams>) : {}) }
}

function mergeFireplace(raw: unknown): FireplaceParams {
  const partial = isObject(raw) ? (raw as Partial<FireplaceParams>) : {}
  return {
    ...DEFAULT_FIREPLACE,
    ...partial,
    pecenjara: partial.pecenjara ?? DEFAULT_FIREPLACE.pecenjara,
  }
}

function mergePainting(raw: unknown): PaintingParams {
  return { ...DEFAULT_PAINTING, ...(isObject(raw) ? (raw as Partial<PaintingParams>) : {}) }
}

function mergeBathroom(raw: unknown): BathroomParams {
  return { ...DEFAULT_BATHROOM, ...(isObject(raw) ? (raw as Partial<BathroomParams>) : {}) }
}

function mergeElectrical(raw: unknown): ElectricalParams {
  const partial = isObject(raw) ? (raw as Partial<ElectricalParams>) : {}
  const merged: ElectricalParams = { ...DEFAULT_ELECTRICAL, ...partial }
  // Stari save bez L×Š×V — izvedi iz areaM2 ili ostavi default
  if (!(partial.lengthCm! > 0) || !(partial.widthCm! > 0)) {
    const area = Math.max(4, merged.areaM2 || DEFAULT_ELECTRICAL.areaM2)
    const side = Math.round(Math.sqrt(area) * 100)
    merged.lengthCm = partial.lengthCm! > 0 ? partial.lengthCm! : side
    merged.widthCm = partial.widthCm! > 0 ? partial.widthCm! : Math.max(100, Math.round((area * 10000) / merged.lengthCm))
  }
  if (!(partial.heightCm! > 0)) merged.heightCm = 250
  merged.areaM2 = Math.round(((merged.lengthCm * merged.widthCm) / 10000) * 100) / 100
  if (!(partial.routeLengthM! > 0)) {
    merged.routeLengthM = Math.max(
      8,
      Math.round(((2 * (merged.lengthCm + merged.widthCm)) / 100) * 2.5 * 10) / 10,
    )
  }
  return merged
}

function mergeLayers(raw: unknown): SceneLayers {
  return { ...DEFAULT_LAYERS, ...(isObject(raw) ? (raw as Partial<SceneLayers>) : {}) }
}

const MODULE_IDS = new Set(['gateFence', 'fireplace', 'painting', 'bathroom', 'electrical'])

export function normalizeProject(raw: Record<string, unknown>): ProjectState {
  const moduleId =
    typeof raw.moduleId === 'string' && MODULE_IDS.has(raw.moduleId)
      ? (raw.moduleId as ProjectState['moduleId'])
      : 'gateFence'

  return {
    name: typeof raw.name === 'string' ? raw.name : 'Novi projekat',
    moduleId,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
    gateFence: mergeGate(raw.gateFence),
    fireplace: mergeFireplace(raw.fireplace),
    painting: mergePainting(raw.painting),
    bathroom: mergeBathroom(raw.bathroom),
    electrical: mergeElectrical(raw.electrical),
    showDimensions: typeof raw.showDimensions === 'boolean' ? raw.showDimensions : true,
    showLayers: typeof raw.showLayers === 'boolean' ? raw.showLayers : true,
    animationPlaying: false,
    gateOpenPercent: typeof raw.gateOpenPercent === 'number' ? raw.gateOpenPercent : 0,
    layers: mergeLayers(raw.layers),
    gateProfileManual: typeof raw.gateProfileManual === 'boolean' ? raw.gateProfileManual : true,
    planOverlays: raw.planOverlays
      ? sanitizePlanOverlays(raw.planOverlays)
      : { routes: [], marks: [] },
    manualMaterials: sanitizeManualMaterials(raw.manualMaterials),
    drawingPlan: sanitizeDrawingPlan(raw.drawingPlan),
  }
}
