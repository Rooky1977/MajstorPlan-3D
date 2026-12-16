import { useRef, useState } from 'react'
import type { Group } from 'three'
import { downloadCsv } from '../../services/exportCsv'
import { exportSceneGltf } from '../../services/exportGltf'
import { downloadProjectJson, parseImportedJson } from '../../services/exportJson'
import {
  downloadPlanPng,
  downloadPlanSvg,
  openProjectPlanPdf,
} from '../../services/exportPlan'
import { parseProjectHintLocally } from '../../services/optionalTextParser'
import { useProjectStore } from '../../store/projectStore'
import { useUiStore } from '../../store/uiStore'

interface Props {
  sceneRef: React.RefObject<Group | null>
}

export function ProjectBar({ sceneRef }: Props) {
  const project = useProjectStore((s) => s.project)
  const result = useProjectStore((s) => s.result)
  const setName = useProjectStore((s) => s.setName)
  const persistLocal = useProjectStore((s) => s.persistLocal)
  const loadLocal = useProjectStore((s) => s.loadLocal)
  const replaceProject = useProjectStore((s) => s.replaceProject)
  const setModule = useProjectStore((s) => s.setModule)
  const patchGateFence = useProjectStore((s) => s.patchGateFence)
  const restoreAutoProfiles = useProjectStore((s) => s.restoreAutoProfiles)
  const patchFireplace = useProjectStore((s) => s.patchFireplace)
  const patchPainting = useProjectStore((s) => s.patchPainting)
  const patchBathroom = useProjectStore((s) => s.patchBathroom)
  const patchElectrical = useProjectStore((s) => s.patchElectrical)
  const view = useUiStore((s) => s.workspaceView)
  const fileRef = useRef<HTMLInputElement>(null)
  const [hint, setHint] = useState('')
  const [hintNotes, setHintNotes] = useState<string[]>([])
  const [toast, setToast] = useState('')

  function flash(msg: string) {
    setToast(msg)
    window.setTimeout(() => setToast(''), 2800)
  }

  const showPlanExport = view === 'plan' || view === 'overview' || view === 'specs'
  const showDataExport = view === 'specs' || view === 'overview'
  const showGlb = view === 'studio' || view === 'overview'

  return (
    <div className="project-bar">
      <div className="project-bar-row">
        <label className="name-field">
          <span>Projekat</span>
          <input
            value={project.name}
            onChange={(e) => setName(e.target.value)}
            aria-label="Naziv projekta"
          />
        </label>

        <div className="tool-group">
          <span className="tool-group-label">Projekat</span>
          <div className="btn-row">
            <button
              type="button"
              className="btn"
              onClick={() => {
                persistLocal()
                flash('Sačuvano lokalno')
              }}
            >
              Sačuvaj
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => flash(loadLocal() ? 'Učitano lokalno' : 'Nema sačuvanog projekta')}
            >
              Učitaj
            </button>
            <button type="button" className="btn" onClick={() => fileRef.current?.click()}>
              Uvezi JSON
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              hidden
              onChange={async (e) => {
                const file = e.target.files?.[0]
                if (!file) return
                const text = await file.text()
                const parsed = parseImportedJson(text)
                if (parsed) {
                  replaceProject(parsed)
                  flash('Projekat uvezen')
                } else flash('Neispravan JSON')
                e.target.value = ''
              }}
            />
          </div>
        </div>

        <div className="tool-group">
          <span className="tool-group-label">Izvoz</span>
          <div className="btn-row">
            {showPlanExport && (
              <>
                <button
                  type="button"
                  className="btn accent"
                  onClick={() => {
                    const status = openProjectPlanPdf(project, result)
                    if (status === 'printed' || status === 'opened') {
                      flash('PDF: odaberi „Sačuvaj kao PDF” u dijalogu štampe')
                    } else if (status === 'downloaded') {
                      flash('Print HTML preuzet — otvori i sačuvaj kao PDF')
                    } else {
                      flash('PDF export nije uspio')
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
                      .then(() => flash('PNG nacrt preuzet'))
                      .catch(() => flash('PNG export nije uspio'))
                  }}
                >
                  PNG nacrt
                </button>
                <button type="button" className="btn" onClick={() => downloadPlanSvg(project, result)}>
                  SVG nacrt
                </button>
              </>
            )}
            {showDataExport && (
              <>
                <button type="button" className="btn" onClick={() => downloadCsv(project, result)}>
                  CSV
                </button>
                <button type="button" className="btn" onClick={() => downloadProjectJson(project)}>
                  JSON
                </button>
              </>
            )}
            {showGlb && (
              <button
                type="button"
                className="btn"
                onClick={async () => {
                  const ok = await exportSceneGltf(
                    sceneRef.current,
                    project.name.replace(/\s+/g, '-') || 'scena',
                  )
                  flash(ok ? 'GLB izvezen' : '3D scena nije spremna')
                }}
              >
                GLB
              </button>
            )}
          </div>
        </div>
      </div>

      <details className="hint-box">
        <summary>Opcioni tekstualni unos (lokalni parser, bez AI)</summary>
        <div className="hint-body">
          <textarea
            value={hint}
            onChange={(e) => setHint(e.target.value)}
            placeholder='npr. "klizna kapija 400x150", "kupatilo tuš WC", "elektro FID utičnice"'
            rows={2}
          />
          <button
            type="button"
            className="btn"
            onClick={() => {
              const parsed = parseProjectHintLocally(hint)
              setHintNotes(parsed.notes)
              if (parsed.moduleHint) setModule(parsed.moduleHint)
              if (parsed.patches.gateFence) {
                patchGateFence(parsed.patches.gateFence)
                if (parsed.gatePreferAuto) restoreAutoProfiles()
              }
              if (parsed.patches.fireplace) patchFireplace(parsed.patches.fireplace)
              if (parsed.patches.painting) patchPainting(parsed.patches.painting)
              if (parsed.patches.bathroom) patchBathroom(parsed.patches.bathroom)
              if (parsed.patches.electrical) patchElectrical(parsed.patches.electrical)
              flash('Parser primijenjen')
            }}
          >
            Primijeni lokalni parser
          </button>
          {hintNotes.length > 0 && (
            <ul className="hint-notes">
              {hintNotes.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
          )}
        </div>
      </details>

      {toast ? <div className="toast">{toast}</div> : null}
    </div>
  )
}
