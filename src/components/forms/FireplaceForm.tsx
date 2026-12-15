import { useProjectStore } from '../../store/projectStore'
import { NumberField } from './NumberField'

export function FireplaceForm() {
  const p = useProjectStore((s) => s.project.fireplace)
  const patch = useProjectStore((s) => s.patchFireplace)

  return (
    <div className="form-grid">
      <fieldset className="fieldset">
        <legend>Tijelo</legend>
        <div className="fields-2">
          <NumberField label="Širina" unit="cm" value={p.widthCm} onChange={(v) => patch({ widthCm: v })} />
          <NumberField label="Dubina" unit="cm" value={p.depthCm} onChange={(v) => patch({ depthCm: v })} />
          <NumberField label="Visina" unit="cm" value={p.heightCm} onChange={(v) => patch({ heightCm: v })} />
          <NumberField label="Fuga / malter" unit="cm" value={p.jointCm} onChange={(v) => patch({ jointCm: v })} step={0.1} />
        </div>
      </fieldset>

      <fieldset className="fieldset">
        <legend>Cigla / blok</legend>
        <div className="fields-2">
          <NumberField label="Dužina" unit="cm" value={p.brickLengthCm} onChange={(v) => patch({ brickLengthCm: v })} step={0.5} />
          <NumberField label="Širina" unit="cm" value={p.brickWidthCm} onChange={(v) => patch({ brickWidthCm: v })} step={0.5} />
          <NumberField label="Visina" unit="cm" value={p.brickHeightCm} onChange={(v) => patch({ brickHeightCm: v })} step={0.1} />
          <NumberField label="Šamot — debljina" unit="cm" value={p.chamotteThicknessCm} onChange={(v) => patch({ chamotteThicknessCm: v })} step={0.5} />
        </div>
      </fieldset>

      <fieldset className="fieldset">
        <legend>Ložište</legend>
        <div className="fields-2">
          <NumberField label="Širina" unit="cm" value={p.fireboxWidthCm} onChange={(v) => patch({ fireboxWidthCm: v })} />
          <NumberField label="Visina" unit="cm" value={p.fireboxHeightCm} onChange={(v) => patch({ fireboxHeightCm: v })} />
          <NumberField label="Dubina" unit="cm" value={p.fireboxDepthCm} onChange={(v) => patch({ fireboxDepthCm: v })} />
        </div>
      </fieldset>

      <fieldset className="fieldset">
        <legend>Dimnjak / napa</legend>
        <div className="fields-2">
          <NumberField label="Visina dimnjaka" unit="cm" value={p.chimneyHeightCm} onChange={(v) => patch({ chimneyHeightCm: v })} />
          <NumberField label="Vanjski presjek" unit="cm" value={p.chimneyOuterCm} onChange={(v) => patch({ chimneyOuterCm: v })} />
          <NumberField label="Unutrašnji otvor" unit="cm" value={p.chimneyInnerCm} onChange={(v) => patch({ chimneyInnerCm: v })} />
          <NumberField label="Lom / otpad" unit="%" value={p.wastePercent} onChange={(v) => patch({ wastePercent: v })} max={40} />
        </div>
        <label className="check">
          <input
            type="checkbox"
            checked={p.includeHood}
            onChange={(e) => patch({ includeHood: e.target.checked })}
          />
          Uključi napu / kapu iznad tijela
        </label>
      </fieldset>
    </div>
  )
}
