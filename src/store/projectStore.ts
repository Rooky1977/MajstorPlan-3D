import { create } from 'zustand'
import { computeGeometry, computeModuleResult } from '../calculators'
import type {
  FireplaceParams,
  GateFenceParams,
  ModuleId,
  ModuleResult,
  PaintingParams,
  ProjectState,
} from '../types/project'
import {
  DEFAULT_FIREPLACE,
  DEFAULT_GATE_FENCE,
  DEFAULT_PAINTING,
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
  setCameraPreset: (preset: CameraPreset) => void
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
    const project = touch({ ...get().project, name })
    set({ project })
  },

  patchGateFence: (patch) => {
    const project = touch({
      ...get().project,
      gateFence: { ...get().project.gateFence, ...patch },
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
    set({ project: touch({ ...get().project, showDimensions: v }) })
  },

  setShowLayers: (v) => {
    set({ project: touch({ ...get().project, showLayers: v }) })
  },

  setAnimationPlaying: (v) => {
    set({ project: { ...get().project, animationPlaying: v } })
  },

  setCameraPreset: (preset) => {
    set({
      cameraPreset: preset,
      project: { ...get().project, animationPlaying: false },
    })
  },

  persistLocal: () => {
    saveProject(get().project)
  },

  loadLocal: () => {
    const loaded = loadProject()
    if (!loaded) return false
    set({ project: loaded, ...derive(loaded) })
    return true
  },

  replaceProject: (project) => {
    const next = touch({ ...project, animationPlaying: false })
    set({ project: next, ...derive(next) })
  },
}))
