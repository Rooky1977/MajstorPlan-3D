import { useRef, useState } from 'react'
import type { Group } from 'three'
import { GateFenceForm } from './components/forms/GateFenceForm'
import { FireplaceForm } from './components/forms/FireplaceForm'
import { PaintingForm } from './components/forms/PaintingForm'
import { InstallAppBanner } from './components/layout/InstallAppBanner'
import { ModuleNav } from './components/layout/ModuleNav'
import { PlanPanel } from './components/layout/PlanPanel'
import { ProjectBar } from './components/layout/ProjectBar'
import { SceneStudio } from './components/layout/SceneStudio'
import { SpecPanel } from './components/layout/SpecPanel'
import { WorkspaceNav } from './components/layout/WorkspaceNav'
import { pickUpNewVersion } from './services/versionUpdate'
import { useProjectStore } from './store/projectStore'
import { useUiStore } from './store/uiStore'

export default function App() {
  const moduleId = useProjectStore((s) => s.project.moduleId)
  const sceneRef = useRef<Group>(null)
  const theme = useUiStore((s) => s.theme)
  const toggleTheme = useUiStore((s) => s.toggleTheme)
  const view = useUiStore((s) => s.workspaceView)
  const setView = useUiStore((s) => s.setWorkspaceView)
  const [toast, setToast] = useState('')

  function flash(msg: string) {
    setToast(msg)
    window.setTimeout(() => setToast(''), 2800)
  }

  const paramsForm =
    moduleId === 'gateFence' ? (
      <GateFenceForm />
    ) : moduleId === 'fireplace' ? (
      <FireplaceForm />
    ) : (
      <PaintingForm />
    )

  return (
    <div className={`app app-view-${view}`}>
      <InstallAppBanner />
      <header className="hero-bar">
        <div className="hero-top">
          <div className="brand-block min-w-0">
            <p className="brand">MajstorPlan 3D</p>
            <p className="tagline">
              PRO radni prostor — proračun, 3D, nacrt i specifikacija. Web + instalacija na telefon /
              računar.
            </p>
          </div>
          <div className="hero-actions">
            <button
              type="button"
              className="btn theme-toggle shrink-0"
              onClick={() => toggleTheme()}
              aria-label={theme === 'dark' ? 'Uključi svijetlu temu' : 'Uključi tamnu temu'}
              title="Prekidač teme"
            >
              {theme === 'dark' ? 'Svijetla tema' : 'Tamna tema'}
            </button>
            <button
              type="button"
              className="btn accent shrink-0"
              onClick={() => {
                void pickUpNewVersion((_s, message) => flash(message))
              }}
            >
              Pokupi novu verziju
            </button>
          </div>
        </div>
        <ModuleNav />
        <WorkspaceNav />
      </header>

      <ProjectBar sceneRef={sceneRef} />

      <main className="workspace-view min-w-0">
        {view === 'overview' && (
          <div className="view-overview">
            <section className="panel params-panel min-w-0">
              <div className="panel-head">
                <h2>Parametri</h2>
                <span className="badge">SSOT</span>
              </div>
              {paramsForm}
            </section>

            <section className="panel scene-panel overview-scene min-w-0">
              <div className="panel-head">
                <h2>3D pregled</h2>
                <button type="button" className="btn ghost shrink-0" onClick={() => setView('studio')}>
                  Otvori 3D studio
                </button>
              </div>
              <SceneStudio sceneRef={sceneRef} />
            </section>

            <SpecPanel compact />
          </div>
        )}

        {view === 'studio' && (
          <div className="view-studio">
            <aside className="panel params-side min-w-0">
              <div className="panel-head">
                <h2>Parametri</h2>
                <span className="badge">SSOT</span>
              </div>
              {paramsForm}
            </aside>
            <section className="panel studio-panel min-w-0">
              <div className="panel-head">
                <h2>3D studio</h2>
                <span className="badge">Play · slojevi · Ceo ekran</span>
              </div>
              <SceneStudio sceneRef={sceneRef} tall />
            </section>
          </div>
        )}

        {view === 'plan' && (
          <div className="view-plan min-w-0">
            <PlanPanel spacious />
          </div>
        )}

        {view === 'specs' && (
          <div className="view-specs min-w-0">
            <SpecPanel spacious />
          </div>
        )}
      </main>

      <footer className="footer">
        MajstorPlan 3D · parametri → materijal · krojna lista · 3D studio · plan sa kotama · lokalni
        rad
      </footer>

      {toast ? <div className="toast app-toast">{toast}</div> : null}
    </div>
  )
}
