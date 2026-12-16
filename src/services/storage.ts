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
  return { ...DEFAULT_FIREPLACE, ...(isObject(raw) ? (raw as Partial<FireplaceParams>) : {}) }
}

function mergePainting(raw: unknown): PaintingParams {
  return { ...DEFAULT_PAINTING, ...(isObject(raw) ? (raw as Partial<PaintingParams>) : {}) }
}

function mergeBathroom(raw: unknown): BathroomParams {
  return { ...DEFAULT_BATHROOM, ...(isObject(raw) ? (raw as Partial<BathroomParams>) : {}) }
}

function mergeElectrical(raw: unknown): ElectricalParams {
  return { ...DEFAULT_ELECTRICAL, ...(isObject(raw) ? (raw as Partial<ElectricalParams>) : {}) }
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
  }
}
