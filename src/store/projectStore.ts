import { create } from 'zustand'
import { computeGeometry, computeModuleResult } from '../calculators'
import type {
  FireplaceParams,
  GateFenceParams,
  ModuleId,
  ModuleResult,
  PaintingParams,
  ProjectState,
  SceneLayers,
} from '../types/project'
import {
  DEFAULT_FIREPLACE,
  DEFAULT_GATE_FENCE,
  DEFAULT_LAYERS,
  DEFAULT_PAINTING,
  DEFAULT_SLIDING_GATE,
} from '../types/project'
import { loadProject, saveProject } from '../services/storage'

export type CameraPreset = 'iso' | 'front' | 'side' | 'top' | 'reset'

interface ProjectStore {
  project: ProjectState
  result: ModuleResult
  geometry: ReturnType<typeof computeGeometry>
  cameraPreset: CameraPreset
  setModule: (id: ModuleId) => void
  setName: (name: string) => void
  patchGateFence: (patch: Partial<GateFenceParams>) => void
  patchFireplace: (patch: Partial<FireplaceParams>) => void
  patchPainting: (patch: Partial<PaintingParams>) => void
  setShowDimensions: (v: boolean) => void
  setShowLayers: (v: boolean) => void
  setAnimationPlaying: (v: boolean) => void
  setGateOpenPercent: (v: number) => void
  setLayer: (key: keyof SceneLayers, v: boolean) => void
  setCameraPreset: (preset: CameraPreset) => void
  applySlidingDefaults: () => void
  persistLocal: () => void
  loadLocal: () => boolean
  replaceProject: (project: ProjectState) => void
}

function buildDefaults(): ProjectState {
  return {
    name: 'Novi projekat',
    moduleId: 'gateFence',
    updatedAt: new Date().toISOString(),
    gateFence: { ...DEFAULT_GATE_FENCE },
    fireplace: { ...DEFAULT_FIREPLACE },
    painting: { ...DEFAULT_PAINTING },
    showDimensions: true,
    showLayers: true,
    animationPlaying: false,
    gateOpenPercent: 0,
    layers: { ...DEFAULT_LAYERS },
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

export const useProjectStore = create<ProjectStore>((set, get) => ({
  project: initial,
  result: initialDerived.result,
  geometry: initialDerived.geometry,
  cameraPreset: 'iso',

  setModule: (id) => {
    const project = touch({ ...get().project, moduleId: id })
    set({ project, ...derive(project) })
  },

  setName: (name) => {
    set({ project: touch({ ...get().project, name }) })
  },

  patchGateFence: (patch) => {
    let next = { ...get().project.gateFence, ...patch }
    if (patch.mode === 'sliding') {
      next = { ...next, ...DEFAULT_SLIDING_GATE, ...patch, mode: 'sliding' }
    }
    const project = touch({ ...get().project, gateFence: next })
    set({ project, ...derive(project) })
  },

  applySlidingDefaults: () => {
    const project = touch({
      ...get().project,
      moduleId: 'gateFence',
      gateFence: { ...DEFAULT_GATE_FENCE, ...DEFAULT_SLIDING_GATE, mode: 'sliding' },
    })
    set({ project, ...derive(project) })
  },

  patchFireplace: (patch) => {
    const project = touch({
      ...get().project,
      fireplace: { ...get().project.fireplace, ...patch },
    })
    set({ project, ...derive(project) })
  },

  patchPainting: (patch) => {
    const project = touch({
      ...get().project,
      painting: { ...get().project.painting, ...patch },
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
    // Ne gasi animaciju — slider ručno je već isključuje preko onChange + setAnimationPlaying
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
    set({ project: loaded, ...derive(loaded) })
    return true
  },

  replaceProject: (project) => {
    const next = touch({
      ...project,
      animationPlaying: false,
      layers: { ...DEFAULT_LAYERS, ...project.layers },
      gateOpenPercent: project.gateOpenPercent ?? 0,
    })
    set({ project: next, ...derive(next) })
  },
}))
