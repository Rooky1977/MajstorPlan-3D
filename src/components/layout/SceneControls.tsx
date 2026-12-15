import { useProjectStore, type CameraPreset } from '../../store/projectStore'
import type { SceneLayers } from '../../types/project'

const LAYER_LABELS: Array<{ key: keyof SceneLayers; label: string }> = [
  { key: 'gate', label: 'Kapija (ram i ispuna)' },
  { key: 'wheelsRail', label: 'Točkići i šina' },
  { key: 'postsGuides', label: 'Stubovi i vodilice' },
  { key: 'concrete', label: 'Beton / staza' },
  { key: 'dimensions', label: 'Mjere i dimenzije' },
]

const CAMERA_BTNS: Array<{ id: CameraPreset; label: string }> = [
  { id: 'iso', label: '3D Izgled' },
  { id: 'side', label: 'Bok (Skica)' },
  { id: 'top', label: 'Odozgo (Tlocrt)' },
  { id: 'wheels', label: 'Točkić i šina' },
]

interface Props {
  compact?: boolean
  className?: string
}

/** Rezervne kontrole (npr. drugi layouti). Studio koristi ugrađeni HUD. */
export function SceneControls({ compact = false, className = '' }: Props) {
  const project = useProjectStore((s) => s.project)
  const geometry = useProjectStore((s) => s.geometry)
  const setShowLayers = useProjectStore((s) => s.setShowLayers)
  const setAnimationPlaying = useProjectStore((s) => s.setAnimationPlaying)
  const setGateOpenPercent = useProjectStore((s) => s.setGateOpenPercent)
  const setLayer = useProjectStore((s) => s.setLayer)
  const setCameraPreset = useProjectStore((s) => s.setCameraPreset)

  const travelCm = geometry.moduleId === 'gateFence' ? geometry.openingWidthCm : 0
  const openCm = Math.round((project.gateOpenPercent / 100) * Math.max(0, travelCm))

  return (
    <div className={`scene-controls ${compact ? 'compact' : ''} ${className}`.trim()}>
      <div className="btn-row">
        <span className="toolbar-label">Brzi uglovi kamere</span>
        {CAMERA_BTNS.map((b) => (
          <button key={b.id} type="button" className="btn ghost" onClick={() => setCameraPreset(b.id)}>
            {b.label}
          </button>
        ))}
      </div>

      <div className="open-control">
        <span className="toolbar-label">
          Otvaranje / zatvaranje · {Math.round(project.gateOpenPercent)}% · {openCm} cm
        </span>
        <input
          type="range"
          min={0}
          max={100}
          value={project.gateOpenPercent}
          onChange={(e) => {
            setAnimationPlaying(false)
            setGateOpenPercent(Number(e.target.value))
          }}
          aria-label="Otvaranje kapije"
          className="open-slider"
        />
        <button
          type="button"
          className={project.animationPlaying ? 'btn accent' : 'btn'}
          onClick={() => setAnimationPlaying(!project.animationPlaying)}
        >
          {project.animationPlaying ? 'Zaustavi' : 'Pokreni'}
        </button>
      </div>

      <div className="btn-row layers-row">
        <label className="check compact">
          <input
            type="checkbox"
            checked={project.showLayers}
            onChange={(e) => setShowLayers(e.target.checked)}
          />
          Svi slojevi
        </label>
        {LAYER_LABELS.map(({ key, label }) => (
          <label key={key} className="check compact">
            <input
              type="checkbox"
              checked={project.layers[key]}
              onChange={(e) => setLayer(key, e.target.checked)}
            />
            {label}
          </label>
        ))}
      </div>
    </div>
  )
}
