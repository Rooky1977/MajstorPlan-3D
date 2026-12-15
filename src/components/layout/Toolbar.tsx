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
import { pickUpNewVersion } from '../../services/versionUpdate'
import { useProjectStore } from '../../store/projectStore'

interface Props {
  sceneRef: React.RefObject<Group | null>
}

export function Toolbar({ sceneRef }: Props) {
  const project = useProjectStore((s) => s.project)
  const result = useProjectStore((s) => s.result)
  const setName = useProjectStore((s) => s.setName)
  const persistLocal = useProjectStore((s) => s.persistLocal)
  const loadLocal = useProjectStore((s) => s.loadLocal)
  const replaceProject = useProjectStore((s) => s.replaceProject)
  const setShowDimensions = useProjectStore((s) => s.setShowDimensions)
  const setShowLayers = useProjectStore((s) => s.setShowLayers)
  const setAnimationPlaying = useProjectStore((s) => s.setAnimationPlaying)
  const setCameraPreset = useProjectStore((s) => s.setCameraPreset)
  const setModule = useProjectStore((s) => s.setModule)
  const patchGateFence = useProjectStore((s) => s.patchGateFence)
  const patchFireplace = useProjectStore((s) => s.patchFireplace)
  const patchPainting = useProjectStore((s) => s.patchPainting)
  const fileRef = useRef<HTMLInputElement>(null)
  const [hint, setHint] = useState('')
  const [hintNotes, setHintNotes] = useState<string[]>([])
  const [toast, setToast] = useState('')

  function flash(msg: string) {
    setToast(msg)
    window.setTimeout(() => setToast(''), 2800)
  }

  return (
    <div className="toolbar">
      <div className="toolbar-row">
        <label className="name-field">
          <span>Projekat</span>
          <input
            value={project.name}
            onChange={(e) => setName(e.target.value)}
            aria-label="Naziv projekta"
          />
        </label>
        <div className="btn-row">
          <button
            type="button"
            className="btn accent"
            onClick={() => {
              void pickUpNewVersion((_s, message) => flash(message))
            }}
          >
            Pokupi novu verziju
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => {
              persistLocal()
              flash('Sačuvano u localStorage')
            }}
          >
            Sačuvaj
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => {
              const ok = loadLocal()
              flash(ok ? 'Učitano iz localStorage' : 'Nema sačuvanog projekta')
            }}
          >
            Učitaj
          </button>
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
                .then(() => flash('PNG plan preuzet'))
                .catch(() => flash('PNG export nije uspio'))
            }}
          >
            PNG nacrt
          </button>
          <button type="button" className="btn" onClick={() => downloadPlanSvg(project, result)}>
            SVG nacrt
          </button>
          <button type="button" className="btn" onClick={() => downloadCsv(project, result)}>
            CSV
          </button>
          <button type="button" className="btn" onClick={() => downloadProjectJson(project)}>
            JSON
          </button>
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
              } else {
                flash('Neispravan JSON')
              }
              e.target.value = ''
            }}
          />
        </div>
      </div>

      <div className="toolbar-row wrap">
        <div className="btn-row">
          <span className="toolbar-label">Kamera</span>
          {(
            [
              ['iso', 'Izometrija'],
              ['front', 'Prednji'],
              ['side', 'Bočni'],
              ['top', 'Gornji'],
              ['reset', 'Reset'],
            ] as const
          ).map(([id, label]) => (
            <button key={id} type="button" className="btn ghost" onClick={() => setCameraPreset(id)}>
              {label}
            </button>
          ))}
          <button
            type="button"
            className={project.animationPlaying ? 'btn accent' : 'btn'}
            onClick={() => setAnimationPlaying(!project.animationPlaying)}
          >
            {project.animationPlaying ? 'Pauza' : 'Play'}
          </button>
        </div>
        <div className="btn-row">
          <label className="check compact">
            <input
              type="checkbox"
              checked={project.showDimensions}
              onChange={(e) => setShowDimensions(e.target.checked)}
            />
            Dimenzije
          </label>
          <label className="check compact">
            <input
              type="checkbox"
              checked={project.showLayers}
              onChange={(e) => setShowLayers(e.target.checked)}
            />
            Slojevi
          </label>
        </div>
      </div>

      <details className="hint-box">
        <summary>Opcioni tekstualni unos (lokalni parser, bez AI)</summary>
        <div className="hint-body">
          <textarea
            value={hint}
            onChange={(e) => setHint(e.target.value)}
            placeholder='npr. "dvokrilna kapija širina 320 cm visina 180 cm"'
            rows={2}
          />
          <button
            type="button"
            className="btn"
            onClick={() => {
              const parsed = parseProjectHintLocally(hint)
              setHintNotes(parsed.notes)
              if (parsed.moduleHint) setModule(parsed.moduleHint)
              if (parsed.patches.gateFence) patchGateFence(parsed.patches.gateFence)
              if (parsed.patches.fireplace) patchFireplace(parsed.patches.fireplace)
              if (parsed.patches.painting) patchPainting(parsed.patches.painting)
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
