import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import type { Group } from 'three'
import { pipeLabel } from '../../calculators/labels'
import { SceneCanvas } from '../scene/SceneCanvas'
import { useProjectStore, type CameraPreset } from '../../store/projectStore'
import { useUiStore } from '../../store/uiStore'
import type { SceneLayers } from '../../types/project'

interface Props {
  sceneRef: RefObject<Group | null>
  /** Veći prikaz u studio tabu. */
  tall?: boolean
}

const CAMERA_BTNS: Array<{ id: CameraPreset; label: string }> = [
  { id: 'iso', label: '3D Izgled' },
  { id: 'side', label: 'Bok (Skica)' },
  { id: 'top', label: 'Odozgo (Tlocrt)' },
  { id: 'wheels', label: 'Točkić i šina' },
]

const LAYER_ROWS: Array<{ key: keyof SceneLayers; label: string; tone: string }> = [
  { key: 'gate', label: 'Kapija (ram i ispuna)', tone: 'tone-gate' },
  { key: 'wheelsRail', label: 'Točkići i šina', tone: 'tone-wheels' },
  { key: 'postsGuides', label: 'Stubovi i vodilice', tone: 'tone-posts' },
  { key: 'concrete', label: 'Beton / staza', tone: 'tone-concrete' },
  { key: 'dimensions', label: 'Mjere i dimenzije', tone: 'tone-dims' },
]

export function SceneStudio({ sceneRef, tall = false }: Props) {
  const shellRef = useRef<HTMLDivElement>(null)
  const immersive = useUiStore((s) => s.immersive3d)
  const setImmersive = useUiStore((s) => s.setImmersive3d)
  const [nativeFs, setNativeFs] = useState(false)
  const [fsFailed, setFsFailed] = useState(false)
  const wasNative = useRef(false)
  const cameraPreset = useProjectStore((s) => s.cameraPreset)

  const project = useProjectStore((s) => s.project)
  const geometry = useProjectStore((s) => s.geometry)
  const setLayer = useProjectStore((s) => s.setLayer)
  const setCameraPreset = useProjectStore((s) => s.setCameraPreset)
  const setAnimationPlaying = useProjectStore((s) => s.setAnimationPlaying)
  const setGateOpenPercent = useProjectStore((s) => s.setGateOpenPercent)

  const gate = project.gateFence
  const travelCm = useMemo(() => {
    if (geometry.moduleId !== 'gateFence') return 0
    return Math.max(0, geometry.openingWidthCm)
  }, [geometry])

  const openCm = Math.round((project.gateOpenPercent / 100) * travelCm)

  const modelTitle = useMemo(() => {
    if (project.moduleId === 'fireplace') {
      return project.fireplace.lambSpit
        ? 'Roštilj / kamin za janje — 3D skica'
        : 'Zidani kamin / roštilj — 3D skica'
    }
    if (project.moduleId === 'painting') return 'Prostorija — 3D skica'
    if (geometry.moduleId === 'gateFence') {
      if (geometry.mode === 'sliding') return 'Klasična klizna kapija na šini — 3D skica'
      if (geometry.mode === 'double') return 'Dvokrilna kapija — 3D skica'
      if (geometry.mode === 'fence') return 'Ograda — 3D skica'
      return 'Jednokrilna kapija — 3D skica'
    }
    return '3D skica'
  }, [project.moduleId, geometry])

  const dims = useMemo(() => {
    if (geometry.moduleId === 'gateFence') {
      return {
        opening: Math.round(geometry.openingWidthCm),
        height: Math.round(geometry.heightCm),
        rail: geometry.mode === 'sliding' ? Math.round(geometry.railLengthCm) : null,
        frame: pipeLabel(gate.frameProfileCm, gate.frameThicknessCm, gate.wallThicknessMm),
        fill: pipeLabel(gate.slatWidthCm, gate.slatThicknessCm, gate.fillWallThicknessMm || 1.5),
        slats: geometry.slatsPerLeaf * Math.max(1, geometry.leaves),
        wheels: geometry.wheelCount,
      }
    }
    if (geometry.moduleId === 'fireplace') {
      return {
        opening: Math.round(geometry.widthCm),
        height: Math.round(geometry.heightCm),
        rail: null as number | null,
        frame: '',
        fill: '',
        slats: 0,
        wheels: 0,
      }
    }
    if (geometry.moduleId === 'bathroom') {
      return {
        opening: Math.round(geometry.lengthCm),
        height: Math.round(geometry.heightCm),
        rail: null as number | null,
        frame: '',
        fill: '',
        slats: 0,
        wheels: 0,
      }
    }
    if (geometry.moduleId === 'electrical') {
      return {
        opening: Math.round(geometry.wallWidthM * 100),
        height: Math.round(geometry.wallHeightM * 100),
        rail: null as number | null,
        frame: '',
        fill: '',
        slats: 0,
        wheels: 0,
      }
    }
    return {
      opening: Math.round(geometry.lengthM * 100),
      height: Math.round(geometry.heightM * 100),
      rail: null as number | null,
      frame: '',
      fill: '',
      slats: 0,
      wheels: 0,
    }
  }, [geometry, gate])

  const exitImmersive = useCallback(async () => {
    setImmersive(false)
    if (document.fullscreenElement) {
      try {
        await document.exitFullscreen()
      } catch {
        /* ignore */
      }
    }
    setNativeFs(false)
    setFsFailed(false)
    wasNative.current = false
  }, [setImmersive])

  const enterImmersive = useCallback(async () => {
    const el = shellRef.current
    if (!el) return
    setFsFailed(false)
    setImmersive(true)
    try {
      if (!el.requestFullscreen) {
        setFsFailed(true)
        return
      }
      await el.requestFullscreen()
      wasNative.current = true
      setNativeFs(true)
    } catch {
      setNativeFs(false)
      setFsFailed(true)
    }
  }, [setImmersive])

  useEffect(() => {
    const onFsChange = () => {
      const active = document.fullscreenElement === shellRef.current
      if (wasNative.current && !active) {
        wasNative.current = false
        setNativeFs(false)
        setFsFailed(false)
        setImmersive(false)
        return
      }
      wasNative.current = active
      setNativeFs(active)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && immersive && !document.fullscreenElement) {
        void exitImmersive()
      }
    }
    document.addEventListener('fullscreenchange', onFsChange)
    window.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange)
      window.removeEventListener('keydown', onKey)
    }
  }, [immersive, exitImmersive, setImmersive])

  const overlayMode = immersive && fsFailed && !nativeFs
  const activeCam = cameraPreset === 'reset' ? 'iso' : cameraPreset

  return (
    <div
      ref={shellRef}
      className={[
        'scene-studio',
        tall ? 'tall' : '',
        immersive ? 'immersive' : '',
        overlayMode ? 'overlay-fallback' : '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div className="scene-studio-stage">
        <SceneCanvas exportRef={sceneRef} />

        <aside className="scene-hud scene-hud-info" aria-label="Info modela">
          <div className="scene-hud-title">{modelTitle}</div>
          <p className="scene-hud-dims-line">
            Otvor <strong>{dims.opening} cm</strong>
            {' · '}
            Visina <strong>{dims.height} cm</strong>
            {dims.rail != null && (
              <>
                {' · '}
                Šina i beton ~<strong>{dims.rail} cm</strong>
              </>
            )}
          </p>
          {dims.frame && (
            <p className="scene-hud-meta">
              {dims.frame}
              {dims.fill ? ` · Ispuna ${dims.fill.replace(/^Cijev /, '')}` : ''}
              {dims.slats > 0 ? ` · ${dims.slats} kom` : ''}
            </p>
          )}
          <ul className="scene-hud-hint-list">
            <li>
              1 prst / lijevi klik: <strong>rotacija</strong>
            </li>
            <li>
              2 prsta / desni klik: <strong>pomjeranje</strong>
            </li>
            <li>
              Scroll / štipanje: <strong>zum</strong>
            </li>
          </ul>
        </aside>

        <aside className="scene-hud scene-hud-right" aria-label="Kamera i slojevi">
          <div className="scene-hud-block">
            <div className="scene-hud-label">Brzi uglovi kamere</div>
            <div className="scene-hud-cam">
              {CAMERA_BTNS.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  className={`btn ghost scene-hud-cam-btn${activeCam === b.id ? ' active' : ''}`}
                  onClick={() => setCameraPreset(b.id)}
                >
                  {b.label}
                </button>
              ))}
            </div>
          </div>

          <div className="scene-hud-block">
            <div className="scene-hud-label">Prikaz slojeva</div>
            <div className="scene-hud-layers">
              {LAYER_ROWS.map(({ key, label, tone }) => (
                <label key={key} className={`check compact scene-hud-layer ${tone}`}>
                  <input
                    type="checkbox"
                    checked={project.layers[key]}
                    onChange={(e) => setLayer(key, e.target.checked)}
                  />
                  <span className="scene-hud-swatch" aria-hidden />
                  {label}
                </label>
              ))}
            </div>
            <p className="scene-hud-note note-wheels">
              Točkići na ležajevima nose krilo i kotrljaju se po šini.
            </p>
            <p className="scene-hud-note note-guide">
              Gornja vodilica drži krilo uspravno pri otvaranju.
            </p>
          </div>

          <button
            type="button"
            className="btn accent scene-hud-fs"
            onClick={() => void (immersive ? exitImmersive() : enterImmersive())}
          >
            {immersive ? 'Izađi iz punog ekrana' : 'Ceo ekran'}
          </button>
        </aside>

        <div className="scene-hud scene-hud-open" role="toolbar" aria-label="Otvaranje kapije">
          <div className="scene-hud-open-meta">
            <span className="scene-hud-label">Otvaranje / zatvaranje kapije</span>
            <span className="scene-hud-open-pill">
              {Math.round(project.gateOpenPercent)}% ({openCm} cm)
            </span>
          </div>
          <button
            type="button"
            className={project.animationPlaying ? 'btn accent' : 'btn'}
            onClick={() => setAnimationPlaying(!project.animationPlaying)}
          >
            {project.animationPlaying ? 'Zaustavi' : 'Pokreni'}
          </button>
          <div className="scene-hud-slider-wrap">
            <span>Zatvoreno</span>
            <input
              type="range"
              min={0}
              max={100}
              value={project.gateOpenPercent}
              onChange={(e) => {
                setAnimationPlaying(false)
                setGateOpenPercent(Number(e.target.value))
              }}
              aria-label="Klizač otvaranja kapije"
              className="open-slider scene-hud-slider"
            />
            <span>Otvoreno ({travelCm} cm)</span>
          </div>
        </div>
      </div>
    </div>
  )
}
