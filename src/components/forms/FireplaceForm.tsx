import {
  describeAutoFireplaceParams,
  type FireplacePurpose,
} from '../../calculators/fireplace'
import { useProjectStore } from '../../store/projectStore'
import { NumberField } from './NumberField'

const PURPOSES: Array<{ id: FireplacePurpose; label: string; hint: string }> = [
  { id: 'pečenjara', label: 'Pečenjara (šamot)', hint: 'Pepeo, pizza, drva, dvižna vrata, damper' },
  { id: 'standard', label: 'Standardni kamin', hint: 'Klasično ložište' },
  { id: 'outdoorGrill', label: 'Vanjski roštilj', hint: 'Veće ložište + stolić' },
  { id: 'lambSpit', label: 'Janje / ražanj', hint: 'Široko ložište + nosači' },
  { id: 'sideTable', label: 'Bočni stolić', hint: 'Radna ploha + ploča' },
]

export function FireplaceForm() {
  const p = useProjectStore((s) => s.project.fireplace)
  const patch = useProjectStore((s) => s.patchFireplace)
  const applyPurpose = useProjectStore((s) => s.applyFireplacePurposePreset)
  const autoLines = describeAutoFireplaceParams(p)

  return (
    <div className="form-grid">
      <fieldset className="fieldset">
        <legend>Namjena (automatski parametri)</legend>
        <p className="mat-note" style={{ marginBottom: '0.5rem' }}>
          Odaberite namjenu — gabariti, ložište, stolić i ploča se popunjavaju sami. Ručni unos nije
          obavezan.
        </p>
        <div className="fields-2">
          {PURPOSES.map((opt) => (
            <button
              key={opt.id}
              type="button"
              className="btn"
              onClick={() => applyPurpose(opt.id)}
              title={opt.hint}
            >
              {opt.label}
            </button>
          ))}
        </div>
        <ul className="hint-notes" style={{ marginTop: '0.65rem' }}>
          {autoLines.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
        <label className="check">
          <input
            type="checkbox"
            checked={p.lambSpit}
            onChange={(e) => patch({ lambSpit: e.target.checked })}
          />
          Pečenje janjeta / ražanj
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

      <details className="fieldset">
        <summary>Napredno — ručne dimenzije (opciono)</summary>
        <div className="fields-2" style={{ marginTop: '0.65rem' }}>
          <NumberField label="Širina tijela" unit="cm" value={p.widthCm} onChange={(v) => patch({ widthCm: v })} />
          <NumberField label="Dubina tijela" unit="cm" value={p.depthCm} onChange={(v) => patch({ depthCm: v })} />
          <NumberField label="Visina tijela" unit="cm" value={p.heightCm} onChange={(v) => patch({ heightCm: v })} />
          <NumberField label="Fuga / malter" unit="cm" value={p.jointCm} onChange={(v) => patch({ jointCm: v })} step={0.1} />
          <NumberField label="Ložište širina" unit="cm" value={p.fireboxWidthCm} onChange={(v) => patch({ fireboxWidthCm: v })} />
          <NumberField label="Ložište visina" unit="cm" value={p.fireboxHeightCm} onChange={(v) => patch({ fireboxHeightCm: v })} />
          <NumberField label="Ložište dubina" unit="cm" value={p.fireboxDepthCm} onChange={(v) => patch({ fireboxDepthCm: v })} />
          <NumberField label="Šamot debljina" unit="cm" value={p.chamotteThicknessCm} onChange={(v) => patch({ chamotteThicknessCm: v })} step={0.5} />
          <NumberField label="Cigla dužina" unit="cm" value={p.brickLengthCm} onChange={(v) => patch({ brickLengthCm: v })} step={0.5} />
          <NumberField label="Cigla širina" unit="cm" value={p.brickWidthCm} onChange={(v) => patch({ brickWidthCm: v })} step={0.5} />
          <NumberField label="Cigla visina" unit="cm" value={p.brickHeightCm} onChange={(v) => patch({ brickHeightCm: v })} step={0.1} />
          <NumberField label="Dimnjak visina" unit="cm" value={p.chimneyHeightCm} onChange={(v) => patch({ chimneyHeightCm: v })} />
          <NumberField label="Dimnjak vanjski" unit="cm" value={p.chimneyOuterCm} onChange={(v) => patch({ chimneyOuterCm: v })} />
          <NumberField label="Dimnjak otvor" unit="cm" value={p.chimneyInnerCm} onChange={(v) => patch({ chimneyInnerCm: v })} />
          <NumberField label="Stolić širina" unit="cm" value={p.sideTableWidthCm || 100} onChange={(v) => patch({ sideTableWidthCm: v })} />
          <NumberField label="Stolić visina" unit="cm" value={p.sideTableHeightCm || 90} onChange={(v) => patch({ sideTableHeightCm: v })} />
          <NumberField label="Ploča dužina (0=auto)" unit="cm" value={p.slabLengthCm} onChange={(v) => patch({ slabLengthCm: v })} />
          <NumberField label="Ploča širina (0=auto)" unit="cm" value={p.slabWidthCm} onChange={(v) => patch({ slabWidthCm: v })} />
          <NumberField label="Ploča debljina" unit="cm" value={p.slabThicknessCm || 15} onChange={(v) => patch({ slabThicknessCm: v })} />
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
      </details>
    </div>
  )
}
