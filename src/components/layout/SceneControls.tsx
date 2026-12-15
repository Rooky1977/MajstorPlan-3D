import { useProjectStore } from '../../store/projectStore'
import type { SceneLayers } from '../../types/project'

const LAYER_LABELS: Array<{ key: keyof SceneLayers; label: string }> = [
  { key: 'gate', label: 'Kapija' },
  { key: 'wheelsRail', label: 'Točkići / šina' },
  { key: 'postsGuides', label: 'Stubovi' },
  { key: 'concrete', label: 'Beton' },
  { key: 'dimensions', label: 'Dimenzije' },
]

interface Props {
  compact?: boolean
  className?: string
}

export function SceneControls({ compact = false, className = '' }: Props) {
  const project = useProjectStore((s) => s.project)
  const setShowLayers = useProjectStore((s) => s.setShowLayers)
  const setAnimationPlaying = useProjectStore((s) => s.setAnimationPlaying)
  const setGateOpenPercent = useProjectStore((s) => s.setGateOpenPercent)
  const setLayer = useProjectStore((s) => s.setLayer)
  const setCameraPreset = useProjectStore((s) => s.setCameraPreset)

  return (
    <div className={`scene-controls ${compact ? 'compact' : ''} ${className}`.trim()}>
      <div className="btn-row">
        <span className="toolbar-label">Kamera</span>
        {(
          [
            ['iso', '3D'],
            ['front', 'Prednji'],
            ['side', 'Bok'],
            ['top', 'Tlocrt'],
            ['reset', 'Reset'],
          ] as const
        ).map(([id, label]) => (
          <button key={id} type="button" className="btn ghost" onClick={() => setCameraPreset(id)}>
            {label}
          </button>
        ))}
      </div>

      <div className="open-control">
        <span className="toolbar-label">
          Otvaranje {Math.round(project.gateOpenPercent)}%
          {project.gateOpenPercent < 5 ? ' · Zatvoreno' : project.gateOpenPercent > 95 ? ' · Otvoreno' : ''}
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
          {project.animationPlaying ? 'Pauza' : 'Play'}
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
