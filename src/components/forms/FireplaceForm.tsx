import { useProjectStore } from '../../store/projectStore'
import { NumberField } from './NumberField'

export function FireplaceForm() {
  const p = useProjectStore((s) => s.project.fireplace)
  const patch = useProjectStore((s) => s.patchFireplace)

  return (
    <div className="form-grid">
      <fieldset className="fieldset">
        <legend>Režim</legend>
        <label className="check">
          <input
            type="checkbox"
            checked={p.lambSpit}
            onChange={(e) => patch({ lambSpit: e.target.checked })}
          />
          Pečenje janjeta / ražanj (šire ložište + nosači)
        </label>
        <label className="check">
          <input
            type="checkbox"
            checked={p.sideTable}
            onChange={(e) => patch({ sideTable: e.target.checked })}
          />
          Bočni stolić za pripremu hrane
        </label>
        <label className="check">
          <input
            type="checkbox"
            checked={p.includeSlab}
            onChange={(e) => patch({ includeSlab: e.target.checked })}
          />
          Donja betonska ploča
        </label>
      </fieldset>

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

      {(p.sideTable || p.lambSpit) && (
        <fieldset className="fieldset">
          <legend>Bočni stolić</legend>
          <div className="fields-2">
            <NumberField
              label="Širina stolića"
              unit="cm"
              value={p.sideTableWidthCm || 100}
              onChange={(v) => patch({ sideTableWidthCm: v })}
            />
            <NumberField
              label="Visina plohe"
              unit="cm"
              value={p.sideTableHeightCm || 90}
              onChange={(v) => patch({ sideTableHeightCm: v })}
            />
          </div>
        </fieldset>
      )}

      {(p.includeSlab || p.lambSpit || p.sideTable) && (
        <fieldset className="fieldset">
          <legend>Donja betonska ploča</legend>
          <div className="fields-2">
            <NumberField
              label="Dužina (0=auto)"
              unit="cm"
              value={p.slabLengthCm}
              onChange={(v) => patch({ slabLengthCm: v })}
            />
            <NumberField
              label="Širina (0=auto)"
              unit="cm"
              value={p.slabWidthCm}
              onChange={(v) => patch({ slabWidthCm: v })}
            />
            <NumberField
              label="Debljina"
              unit="cm"
              value={p.slabThicknessCm || 15}
              onChange={(v) => patch({ slabThicknessCm: v })}
            />
          </div>
        </fieldset>
      )}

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
