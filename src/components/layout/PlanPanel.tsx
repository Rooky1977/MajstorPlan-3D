import { useMemo } from 'react'
import { buildProjectPlan } from '../../plans/buildPlan'
import { renderPlanSvgClean } from '../../plans/renderSvg'
import {
  downloadPlanPng,
  downloadPlanSvg,
  openProjectPlanPdf,
} from '../../services/exportPlan'
import { useProjectStore } from '../../store/projectStore'

export function PlanPanel() {
  const project = useProjectStore((s) => s.project)
  const result = useProjectStore((s) => s.result)

  const svg = useMemo(() => {
    const plan = buildProjectPlan(project, result)
    return renderPlanSvgClean(plan)
  }, [project, result])

  return (
    <section className="panel plan-panel">
      <div className="panel-head">
        <h2>Plan projekta</h2>
        <span className="badge">2D nacrt + kote</span>
      </div>
      <p className="plan-hint">
        Tehnički nacrt sa dimenzijama dijeli iste parametre kao kalkulator i 3D skica.
      </p>
      <div className="plan-preview" dangerouslySetInnerHTML={{ __html: svg }} />
      <div className="btn-row plan-actions">
        <button
          type="button"
          className="btn accent"
          onClick={() => openProjectPlanPdf(project, result)}
        >
          PDF plan
        </button>
        <button
          type="button"
          className="btn"
          onClick={() => {
            void downloadPlanPng(project, result)
          }}
        >
          PNG
        </button>
        <button type="button" className="btn" onClick={() => downloadPlanSvg(project, result)}>
          SVG
        </button>
      </div>
    </section>
  )
}
