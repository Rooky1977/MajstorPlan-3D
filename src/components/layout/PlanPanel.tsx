import { useMemo, useState } from 'react'
import { buildProjectPlan } from '../../plans/buildPlan'
import { renderPlanSvgClean } from '../../plans/renderSvg'
import {
  downloadPlanPng,
  downloadPlanSvg,
  openProjectPlanPdf,
} from '../../services/exportPlan'
import { useProjectStore } from '../../store/projectStore'

interface Props {
  spacious?: boolean
}

export function PlanPanel({ spacious = false }: Props) {
  const project = useProjectStore((s) => s.project)
  const result = useProjectStore((s) => s.result)
  const [flash, setFlash] = useState('')

  // SSOT: svaka Primijeni / patch → novi updatedAt + result → odmah novi nacrt
  const svg = useMemo(() => {
    const plan = buildProjectPlan(project, result)
    return renderPlanSvgClean(plan).replace(/^\s*<\?xml[^?]*\?>\s*/i, '')
  }, [project, result, project.updatedAt])

  function note(msg: string) {
    setFlash(msg)
    window.setTimeout(() => setFlash(''), 2200)
  }

  return (
    <section className={`panel plan-panel ${spacious ? 'spacious' : ''}`.trim()}>
      <div className="panel-head">
        <h2>Plan projekta</h2>
        <span className="badge">
          {project.drawingPlan?.views?.length
            ? 'AI nacrt (drawingPlan)'
            : 'Katalog / inženjerski nacrt'}
        </span>
      </div>
      <p className="plan-hint">
        {project.drawingPlan?.views?.length
          ? 'Aktivan AI drawingPlan nakon Primijeni — elementi, trase, kote i legenda; količine/cijene lokalno.'
          : 'Deterministički nacrt (SSOT). Pokreni AI provjeru pa Primijeni — AI postaje glavni crtač.'}
      </p>
      <div className="btn-row plan-actions">
        <button
          type="button"
          className="btn accent"
          onClick={() => {
            const status = openProjectPlanPdf(project, result)
            if (status === 'printed' || status === 'opened') {
              note('PDF: odaberi „Sačuvaj kao PDF” u dijalogu štampe')
            } else if (status === 'downloaded') {
              note('Print HTML preuzet — otvori i sačuvaj kao PDF')
            } else {
              note('PDF export nije uspio')
            }
          }}
        >
          PDF plan
        </button>
        <button
          type="button"
          className="btn"
          onClick={() => {
            void downloadPlanPng(project, result)
              .then(() => note('PNG nacrt preuzet'))
              .catch(() => note('PNG export nije uspio'))
          }}
        >
          PNG nacrt
        </button>
        <button
          type="button"
          className="btn"
          onClick={() => {
            downloadPlanSvg(project, result)
            note('SVG nacrt preuzet')
          }}
        >
          SVG nacrt
        </button>
        {flash ? <span className="inline-toast">{flash}</span> : null}
      </div>
      <div
        className="plan-preview"
        key={`plan-${project.updatedAt}-${project.moduleId}-${result.materials.length}`}
        dangerouslySetInnerHTML={{ __html: svg }}
      />
    </section>
  )
}
