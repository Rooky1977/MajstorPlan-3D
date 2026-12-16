import { create } from 'zustand'
import { computeGeometry, computeModuleResult } from '../calculators'
import { applyBathroomLayoutPreset } from '../calculators/bathroom'
import { syncElectricalRoomMetrics } from '../calculators/electrical'
import { applyFireplacePurpose, applyLambGrillPreset } from '../calculators/fireplace'
import type { FireplacePurpose } from '../types/project'
import {
  applyProfileRecommendation,
  recommendGateProfiles,
} from '../calculators/profileRecommend'
import type {
  BathroomParams,
  ElectricalParams,
  FireplaceParams,
  GateFenceParams,
  ModuleId,
  ModuleResult,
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
  EMPTY_PLAN_OVERLAYS,
} from '../types/project'
import { loadProject, saveProject } from '../services/storage'

export type CameraPreset = 'iso' | 'front' | 'side' | 'top' | 'wheels' | 'reset'

const PROFILE_KEYS: Array<keyof GateFenceParams> = [
  'postSizeCm',
  'postThicknessCm',
  'wallThicknessMm',
  'frameProfileCm',
  'frameThicknessCm',
  'slatWidthCm',
  'slatThicknessCm',
  'fillWallThicknessMm',
  'slatGapCm',
  'railLengthCm',
  'wheelCount',
  'hingeCountPerLeaf',
  'stockLengthCm',
]

function isProfilePatch(patch: Partial<GateFenceParams>): boolean {
  return PROFILE_KEYS.some((k) => k in patch)
}

function withAutoProfiles(gate: GateFenceParams, manual: boolean): GateFenceParams {
  if (manual) return gate
  return applyProfileRecommendation(gate)
}

interface ProjectStore {
  project: ProjectState
  result: ModuleResult
  geometry: ReturnType<typeof computeGeometry>
  cameraPreset: CameraPreset
  lastProfileReason: string
  setModule: (id: ModuleId) => void
  setName: (name: string) => void
  patchGateFence: (patch: Partial<GateFenceParams>) => void
  restoreAutoProfiles: () => void
  patchFireplace: (patch: Partial<FireplaceParams>) => void
  applyFireplacePurposePreset: (purpose: FireplacePurpose) => void
  patchPainting: (patch: Partial<PaintingParams>) => void
  patchBathroom: (patch: Partial<BathroomParams>) => void
  applyBathroomBestLayout: () => void
  patchElectrical: (patch: Partial<ElectricalParams>) => void
  setShowDimensions: (v: boolean) => void
  setShowLayers: (v: boolean) => void
  setAnimationPlaying: (v: boolean) => void
  setGateOpenPercent: (v: number) => void
  setLayer: (key: keyof SceneLayers, v: boolean) => void
  setCameraPreset: (preset: CameraPreset) => void
  persistLocal: () => void
  loadLocal: () => boolean
  replaceProject: (project: ProjectState) => void
  /** Vizuelni CTA „Novi projekat” — isti SSOT defaulti. */
  newProject: () => void
}

function buildDefaults(): ProjectState {
  const gateFence = withAutoProfiles({ ...DEFAULT_GATE_FENCE }, false)
  return {
    name: 'Novi projekat',
    moduleId: 'gateFence',
    updatedAt: new Date().toISOString(),
    gateFence,
    fireplace: { ...DEFAULT_FIREPLACE },
    painting: { ...DEFAULT_PAINTING },
    bathroom: { ...DEFAULT_BATHROOM },
    electrical: { ...DEFAULT_ELECTRICAL },
    showDimensions: true,
    showLayers: true,
    animationPlaying: false,
    gateOpenPercent: 0,
    layers: { ...DEFAULT_LAYERS },
    gateProfileManual: false,
    planOverlays: { ...EMPTY_PLAN_OVERLAYS, routes: [], marks: [] },
  }
}

function derive(project: ProjectState) {
  return {
    result: computeModuleResult(project),
    geometry: computeGeometry(project),
  }
}

function touch(project: ProjectState): ProjectState {
  return { ...project, updatedAt: new Date().toISOString() }
}

const initial = buildDefaults()
const initialDerived = derive(initial)
const initialReason = recommendGateProfiles(
  initial.gateFence.mode,
  initial.gateFence.widthCm,
  initial.gateFence.heightCm,
).reason

export const useProjectStore = create<ProjectStore>((set, get) => ({
  project: initial,
  result: initialDerived.result,
  geometry: initialDerived.geometry,
  cameraPreset: 'iso',
  lastProfileReason: initialReason,

  setModule: (id) => {
    const project = touch({ ...get().project, moduleId: id })
    set({ project, ...derive(project) })
  },

  setName: (name) => {
    set({ project: touch({ ...get().project, name }) })
  },

  patchGateFence: (patch) => {
    const prev = get().project
    let manual = prev.gateProfileManual
    let next = { ...prev.gateFence, ...patch }

    const dimOrModeChanged = 'widthCm' in patch || 'heightCm' in patch || 'mode' in patch
    const profileTouched = isProfilePatch(patch) && !dimOrModeChanged

    if (profileTouched) {
      manual = true
    }

    if (dimOrModeChanged && !manual) {
      const auto = withAutoProfiles(next, false)
      // Parsirane / eksplicitne vrijednosti profila iz istog patch-a (preko dimenzija)
      const overlay = {} as Partial<GateFenceParams>
      for (const k of PROFILE_KEYS) {
        const val = patch[k]
        if (typeof val === 'number') {
          ;(overlay as Record<string, number>)[k] = val
        }
      }
      next = { ...auto, ...overlay }
      const recVals = recommendGateProfiles(next.mode, next.widthCm, next.heightCm).values
      const diverged = PROFILE_KEYS.some((k) => {
        if (!(k in overlay)) return false
        const a = next[k]
        const b = recVals[k as keyof typeof recVals]
        if (typeof a !== 'number' || typeof b !== 'number') return a !== b
        return Math.abs(a - b) >= 0.06
      })
      if (diverged) manual = true
    }

    const rec = recommendGateProfiles(next.mode, next.widthCm, next.heightCm)
    const project = touch({ ...prev, gateFence: next, gateProfileManual: manual })
    set({ project, ...derive(project), lastProfileReason: rec.reason })
  },

  restoreAutoProfiles: () => {
    const prev = get().project
    const gateFence = withAutoProfiles(prev.gateFence, false)
    const rec = recommendGateProfiles(gateFence.mode, gateFence.widthCm, gateFence.heightCm)
    const project = touch({ ...prev, gateFence, gateProfileManual: false })
    set({ project, ...derive(project), lastProfileReason: rec.reason })
  },

  patchFireplace: (patch) => {
    const prev = get().project.fireplace
    const toggledLayout =
      patch.lambSpit === true ||
      patch.sideTable === true ||
      (typeof patch.fireboxWidthCm === 'number' && patch.fireboxWidthCm >= 120) ||
      (typeof patch.fireboxDepthCm === 'number' && patch.fireboxDepthCm >= 55)
    const fireplace = toggledLayout
      ? applyLambGrillPreset(prev, patch)
      : { ...prev, ...patch }
    const project = touch({ ...get().project, fireplace })
    set({ project, ...derive(project) })
  },

  applyFireplacePurposePreset: (purpose) => {
    const fireplace = applyFireplacePurpose(get().project.fireplace, purpose)
    const project = touch({ ...get().project, fireplace })
    set({ project, ...derive(project) })
  },

  patchPainting: (patch) => {
    const project = touch({
      ...get().project,
      painting: { ...get().project.painting, ...patch },
    })
    set({ project, ...derive(project) })
  },

  patchBathroom: (patch) => {
    const project = touch({
      ...get().project,
      bathroom: { ...get().project.bathroom, ...patch },
    })
    set({ project, ...derive(project) })
  },

  applyBathroomBestLayout: () => {
    const bathroom = applyBathroomLayoutPreset(get().project.bathroom)
    const project = touch({ ...get().project, bathroom })
    set({ project, ...derive(project) })
  },

  patchElectrical: (patch) => {
    const merged = { ...get().project.electrical, ...patch }
    const needsSync =
      patch.lengthCm != null || patch.widthCm != null || patch.heightCm != null || patch.scope != null
    const electrical = needsSync ? syncElectricalRoomMetrics(merged) : merged
    const project = touch({
      ...get().project,
      electrical,
    })
    set({ project, ...derive(project) })
  },

  setShowDimensions: (v) => {
    set({
      project: touch({
        ...get().project,
        showDimensions: v,
        layers: { ...get().project.layers, dimensions: v },
      }),
    })
  },

  setShowLayers: (v) => {
    set({ project: touch({ ...get().project, showLayers: v }) })
  },

  setAnimationPlaying: (v) => {
    set({ project: { ...get().project, animationPlaying: v } })
  },

  setGateOpenPercent: (v) => {
    const pct = Math.max(0, Math.min(100, v))
    set({ project: { ...get().project, gateOpenPercent: pct } })
  },

  setLayer: (key, v) => {
    const layers = { ...get().project.layers, [key]: v }
    const project = touch({
      ...get().project,
      layers,
      showDimensions: key === 'dimensions' ? v : get().project.showDimensions,
    })
    set({ project })
  },

  setCameraPreset: (preset) => {
    set({
      cameraPreset: preset,
      project: { ...get().project, animationPlaying: false },
    })
  },

  persistLocal: () => saveProject(get().project),

  loadLocal: () => {
    const loaded = loadProject()
    if (!loaded) return false
    const rec = recommendGateProfiles(
      loaded.gateFence.mode,
      loaded.gateFence.widthCm,
      loaded.gateFence.heightCm,
    )
    set({ project: loaded, ...derive(loaded), lastProfileReason: rec.reason })
    return true
  },

  newProject: () => {
    const next = buildDefaults()
    const rec = recommendGateProfiles(
      next.gateFence.mode,
      next.gateFence.widthCm,
      next.gateFence.heightCm,
    )
    set({
      project: next,
      ...derive(next),
      cameraPreset: 'iso',
      lastProfileReason: rec.reason,
    })
  },

  replaceProject: (project) => {
    const next = touch({
      ...project,
      animationPlaying: false,
      layers: { ...DEFAULT_LAYERS, ...project.layers },
      gateOpenPercent: project.gateOpenPercent ?? 0,
      gateProfileManual: project.gateProfileManual ?? true,
    })
    const rec = recommendGateProfiles(
      next.gateFence.mode,
      next.gateFence.widthCm,
      next.gateFence.heightCm,
    )
    set({ project: next, ...derive(next), lastProfileReason: rec.reason })
  },
}))
