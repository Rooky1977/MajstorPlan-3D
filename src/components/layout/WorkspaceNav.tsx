import { useUiStore, type WorkspaceView } from '../../store/uiStore'

const TABS: Array<{ id: WorkspaceView; label: string; hint: string }> = [
  { id: 'overview', label: 'Pregled i parametri', hint: 'Modul, forme i sažetak' },
  { id: 'studio', label: '3D studio / Animacija', hint: 'Scena, Play i Ceo ekran' },
  { id: 'plan', label: 'Plan projekta', hint: 'Tehnički nacrt i kote' },
  { id: 'specs', label: 'Specifikacija materijala', hint: 'Materijal, otpad, kroj' },
]

export function WorkspaceNav() {
  const view = useUiStore((s) => s.workspaceView)
  const setView = useUiStore((s) => s.setWorkspaceView)

  return (
    <nav className="workspace-nav min-w-0" aria-label="Radni ekrani">
      {TABS.map((tab) => (
        <button
          key={tab.id}
          type="button"
          className={view === tab.id ? 'workspace-tab active min-w-0' : 'workspace-tab min-w-0'}
          onClick={() => setView(tab.id)}
          title={tab.hint}
        >
          <span className="workspace-tab-label">{tab.label}</span>
          <span className="workspace-tab-hint">{tab.hint}</span>
        </button>
      ))}
    </nav>
  )
}
