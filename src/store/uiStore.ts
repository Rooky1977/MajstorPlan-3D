import { create } from 'zustand'

export type ThemeMode = 'dark' | 'light'
export type WorkspaceView = 'overview' | 'studio' | 'plan' | 'specs'

const THEME_KEY = 'majstorplan-3d-theme'
const VIEW_KEY = 'majstorplan-3d-view'

function readTheme(): ThemeMode {
  if (typeof localStorage === 'undefined') return 'dark'
  try {
    const v = localStorage.getItem(THEME_KEY)
    if (v === 'light' || v === 'dark') return v
  } catch {
    /* ignore */
  }
  return 'dark'
}

function readView(): WorkspaceView {
  if (typeof localStorage === 'undefined') return 'overview'
  try {
    const v = localStorage.getItem(VIEW_KEY)
    if (v === 'overview' || v === 'studio' || v === 'plan' || v === 'specs') return v
  } catch {
    /* ignore */
  }
  return 'overview'
}

function applyThemeToDom(theme: ThemeMode) {
  if (typeof document === 'undefined') return
  document.documentElement.dataset.theme = theme
  document.documentElement.style.colorScheme = theme
}

applyThemeToDom(readTheme())

interface UiStore {
  theme: ThemeMode
  workspaceView: WorkspaceView
  immersive3d: boolean
  setTheme: (theme: ThemeMode) => void
  toggleTheme: () => void
  setWorkspaceView: (view: WorkspaceView) => void
  setImmersive3d: (v: boolean) => void
}

export const useUiStore = create<UiStore>((set, get) => ({
  theme: readTheme(),
  workspaceView: readView(),
  immersive3d: false,

  setTheme: (theme) => {
    applyThemeToDom(theme)
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem(THEME_KEY, theme)
      } catch {
        /* ignore */
      }
    }
    set({ theme })
  },

  toggleTheme: () => {
    const next = get().theme === 'dark' ? 'light' : 'dark'
    get().setTheme(next)
  },

  setWorkspaceView: (view) => {
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem(VIEW_KEY, view)
      } catch {
        /* ignore */
      }
    }
    set({ workspaceView: view, immersive3d: false })
  },

  setImmersive3d: (v) => set({ immersive3d: v }),
}))
