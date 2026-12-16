import { useRef, useState } from 'react'
import type { Group } from 'three'
import { BathroomForm } from './components/forms/BathroomForm'
import { ElectricalForm } from './components/forms/ElectricalForm'
import { GateFenceForm } from './components/forms/GateFenceForm'
import { FireplaceForm } from './components/forms/FireplaceForm'
import { PaintingForm } from './components/forms/PaintingForm'
import { InstallAppBanner } from './components/layout/InstallAppBanner'
import { InstallQrCard } from './components/layout/InstallQrCard'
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
  const newProject = useProjectStore((s) => s.newProject)
  const projectName = useProjectStore((s) => s.project.name)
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
    ) : moduleId === 'bathroom' ? (
      <BathroomForm />
    ) : moduleId === 'electrical' ? (
      <ElectricalForm />
    ) : (
      <PaintingForm />
    )

  return (
    <div className={`app app-view-${view}`}>
      <InstallAppBanner />

      <header className="app-chrome">
        <div className="chrome-top">
          <div className="brand-flag">
            <div className="brand-flag-mark" aria-hidden>
              <svg viewBox="0 0 48 48" width="36" height="36">
                <path
                  fill="currentColor"
                  d="M8 22 L24 10 L40 22 V40 H30 V28 H18 V40 H8 Z"
                />
              </svg>
            </div>
            <div className="brand-flag-text">
              <p className="brand">MajstorPlan 3D</p>
              <p className="tagline">Planiraj. Projektuj. Izgradi.</p>
            </div>
          </div>

          <nav className="chrome-nav" aria-label="Glavna navigacija">
            <button
              type="button"
              className={view === 'overview' ? 'chrome-nav-btn active' : 'chrome-nav-btn'}
              onClick={() => setView('overview')}
            >
              <span className="chrome-nav-ico" aria-hidden>
                ⌂
              </span>
              Početna
            </button>
            <button
              type="button"
              className={view === 'studio' ? 'chrome-nav-btn active' : 'chrome-nav-btn'}
              onClick={() => setView('studio')}
            >
              <span className="chrome-nav-ico" aria-hidden>
                ▦
              </span>
              Projekti
            </button>
            <button
              type="button"
              className={view === 'specs' ? 'chrome-nav-btn active' : 'chrome-nav-btn'}
              onClick={() => setView('specs')}
            >
              <span className="chrome-nav-ico" aria-hidden>
                ▤
              </span>
              Izvještaji
            </button>
            <button
              type="button"
              className={view === 'plan' ? 'chrome-nav-btn active' : 'chrome-nav-btn'}
              onClick={() => setView('plan')}
            >
              <span className="chrome-nav-ico" aria-hidden>
                ⚙
              </span>
              Nacrt
            </button>
          </nav>

          <div className="chrome-user">
            <div className="chrome-avatar" aria-hidden>
              EU
            </div>
            <div className="chrome-user-meta">
              <strong>MajstorPlan</strong>
              <span>Radni prostor · {projectName}</span>
            </div>
            <button
              type="button"
              className="btn theme-toggle shrink-0"
              onClick={() => toggleTheme()}
              aria-label={theme === 'dark' ? 'Uključi svijetlu temu' : 'Uključi tamnu temu'}
              title="Prekidač teme"
            >
              {theme === 'dark' ? '☀' : '☾'}
            </button>
          </div>
        </div>

        <div className="chrome-actions-row">
          <button
            type="button"
            className="btn accent new-project-btn"
            onClick={() => {
              newProject()
              setView('overview')
              flash('Novi projekat spreman')
            }}
          >
            + Novi projekat
          </button>
          <button
            type="button"
            className="btn ghost shrink-0"
            onClick={() => {
              void pickUpNewVersion((_s, message) => flash(message))
            }}
          >
            Pokupi novu verziju
          </button>
          <InstallQrCard />
        </div>

        <div className="shortcut-cards" aria-label="Brzi prečaci">
          <button type="button" className="shortcut-card" onClick={() => setView('overview')}>
            <span className="shortcut-ico" aria-hidden>
              ▣
            </span>
            <span>
              <strong>Moji projekti</strong>
              <em>Parametri i moduli</em>
            </span>
          </button>
          <button type="button" className="shortcut-card" onClick={() => setView('specs')}>
            <span className="shortcut-ico" aria-hidden>
              ▤
            </span>
            <span>
              <strong>Izvještaji</strong>
              <em>Specifikacija i kupovina</em>
            </span>
          </button>
          <button type="button" className="shortcut-card" onClick={() => setView('studio')}>
            <span className="shortcut-ico" aria-hidden>
              ◈
            </span>
            <span>
              <strong>3D studio</strong>
              <em>Scena i animacija</em>
            </span>
          </button>
        </div>
      </header>

      <section className="filters-bar" aria-label="Brzi filteri">
        <div className="filters-label">Brzi filteri</div>
        <WorkspaceNav />
        <ModuleNav />
      </section>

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
                  Puni ekran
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
