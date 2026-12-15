import { useRef } from 'react'
import type { Group } from 'three'
import { GateFenceForm } from './components/forms/GateFenceForm'
import { FireplaceForm } from './components/forms/FireplaceForm'
import { PaintingForm } from './components/forms/PaintingForm'
import { ModuleNav } from './components/layout/ModuleNav'
import { SpecPanel } from './components/layout/SpecPanel'
import { Toolbar } from './components/layout/Toolbar'
import { SceneCanvas } from './components/scene/SceneCanvas'
import { useProjectStore } from './store/projectStore'

export default function App() {
  const moduleId = useProjectStore((s) => s.project.moduleId)
  const sceneRef = useRef<Group>(null)

  return (
    <div className="app">
      <header className="hero-bar">
        <div className="brand-block">
          <p className="brand">MajstorPlan 3D</p>
          <p className="tagline">
            Deterministički proračun materijala i real-time 3D skica — bez zavisnosti od AI-ja.
          </p>
        </div>
        <ModuleNav />
      </header>

      <Toolbar sceneRef={sceneRef} />

      <main className="workspace">
        <section className="panel params-panel">
          <h2>Parametri</h2>
          {moduleId === 'gateFence' && <GateFenceForm />}
          {moduleId === 'fireplace' && <FireplaceForm />}
          {moduleId === 'painting' && <PaintingForm />}
        </section>

        <section className="panel scene-panel">
          <div className="panel-head">
            <h2>3D skica</h2>
            <span className="badge">Jedan izvor istine</span>
          </div>
          <SceneCanvas exportRef={sceneRef} />
        </section>

        <SpecPanel />
      </main>

      <footer className="footer">
        MajstorPlan 3D · kalkulatori i geometrija dijele iste parametre · lokalni rad bez API ključeva
      </footer>
    </div>
  )
}
