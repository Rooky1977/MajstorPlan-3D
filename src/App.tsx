import { useRef, useState } from 'react'
import type { Group } from 'three'
import { GateFenceForm } from './components/forms/GateFenceForm'
import { FireplaceForm } from './components/forms/FireplaceForm'
import { PaintingForm } from './components/forms/PaintingForm'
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

  return (
    <div className="app">
      <header className="hero-bar">
        <div className="hero-top">
          <div className="brand-block">
            <p className="brand">MajstorPlan 3D</p>
            <p className="tagline">
              PRO radni prostor — deterministički proračun, 3D studio, tehnički plan i specifikacija
              materijala. Jedan izvor istine, bez AI-ja u runtimeu.
            </p>
          </div>
          <div className="hero-actions">
            <button
              type="button"
              className="btn theme-toggle"
              onClick={() => toggleTheme()}
              aria-label={theme === 'dark' ? 'Uključi svijetlu temu' : 'Uključi tamnu temu'}
              title="Prekidač teme"
            >
              {theme === 'dark' ? 'Svijetla tema' : 'Tamna tema'}
            </button>
            <button
              type="button"
              className="btn accent"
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

      <main className={`workspace-view view-${view}`}>
        {view === 'overview' && (
          <div className="view-overview">
            <section className="panel params-panel">
              <div className="panel-head">
                <h2>Parametri</h2>
                <span className="badge">SSOT</span>
              </div>
              {moduleId === 'gateFence' && <GateFenceForm />}
              {moduleId === 'fireplace' && <FireplaceForm />}
              {moduleId === 'painting' && <PaintingForm />}
            </section>

            <section className="panel scene-panel overview-scene">
              <div className="panel-head">
                <h2>3D pregled</h2>
                <button type="button" className="btn ghost" onClick={() => setView('studio')}>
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
            <section className="panel studio-panel">
              <div className="panel-head">
                <h2>3D studio / Animacija</h2>
                <span className="badge">Play · slojevi · Ceo ekran</span>
              </div>
              <p className="view-lead">
                Animirajte otvaranje, mijenjajte ugao kamere i koristite <strong>Ceo ekran</strong>{' '}
                za prikaz modela preko cijelog ekrana.
              </p>
              <SceneStudio sceneRef={sceneRef} tall />
            </section>
            <aside className="panel params-side">
              <div className="panel-head">
                <h2>Brzi parametri</h2>
              </div>
              {moduleId === 'gateFence' && <GateFenceForm />}
              {moduleId === 'fireplace' && <FireplaceForm />}
              {moduleId === 'painting' && <PaintingForm />}
            </aside>
          </div>
        )}

        {view === 'plan' && (
          <div className="view-plan">
            <PlanPanel spacious />
          </div>
        )}

        {view === 'specs' && (
          <div className="view-specs">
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
