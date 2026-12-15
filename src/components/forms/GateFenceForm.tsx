import { useProjectStore } from '../../store/projectStore'
import { NumberField } from './NumberField'

export function GateFenceForm() {
  const p = useProjectStore((s) => s.project.gateFence)
  const patch = useProjectStore((s) => s.patchGateFence)

  return (
    <div className="form-grid">
      <fieldset className="fieldset">
        <legend>Tip konstrukcije</legend>
        <div className="seg">
          {(
            [
              ['single', 'Jednokrilna'],
              ['double', 'Dvokrilna'],
              ['fence', 'Ograda'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={p.mode === id ? 'seg-btn active' : 'seg-btn'}
              onClick={() => patch({ mode: id })}
            >
              {label}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="fieldset">
        <legend>Dimenzije</legend>
        <div className="fields-2">
          <NumberField label="Širina" unit="cm" value={p.widthCm} onChange={(v) => patch({ widthCm: v })} min={50} />
          <NumberField label="Visina" unit="cm" value={p.heightCm} onChange={(v) => patch({ heightCm: v })} min={50} />
        </div>
      </fieldset>

      <fieldset className="fieldset">
        <legend>Stubovi i profili (PRO oznaka)</legend>
        <div className="fields-2">
          <NumberField label="Stub — širina" unit="cm" value={p.postSizeCm} onChange={(v) => patch({ postSizeCm: v })} step={0.5} />
          <NumberField label="Stub — debljina" unit="cm" value={p.postThicknessCm} onChange={(v) => patch({ postThicknessCm: v })} step={0.5} />
          <NumberField label="Okvir — profil" unit="cm" value={p.frameProfileCm} onChange={(v) => patch({ frameProfileCm: v })} step={0.5} />
          <NumberField label="Okvir — debljina" unit="cm" value={p.frameThicknessCm} onChange={(v) => patch({ frameThicknessCm: v })} step={0.5} />
          <NumberField
            label="Debljina stijenke"
            unit="mm"
            value={p.wallThicknessMm}
            onChange={(v) => patch({ wallThicknessMm: v })}
            step={0.1}
            min={0.5}
            hint="npr. 1.5 / 2.0 / 3.0 — ulazi u oznaku Cijev …×…×2.0 mm"
          />
        </div>
      </fieldset>

      <fieldset className="fieldset">
        <legend>Ispuna / letve</legend>
        <div className="seg" style={{ marginBottom: 8 }}>
          <button
            type="button"
            className={p.slatOrientation === 'vertical' ? 'seg-btn active' : 'seg-btn'}
            onClick={() => patch({ slatOrientation: 'vertical' })}
          >
            Vertikalne
          </button>
          <button
            type="button"
            className={p.slatOrientation === 'horizontal' ? 'seg-btn active' : 'seg-btn'}
            onClick={() => patch({ slatOrientation: 'horizontal' })}
          >
            Horizontalne
          </button>
        </div>
        <div className="fields-2">
          <NumberField label="Širina letve" unit="cm" value={p.slatWidthCm} onChange={(v) => patch({ slatWidthCm: v })} step={0.5} />
          <NumberField label="Debljina letve" unit="cm" value={p.slatThicknessCm} onChange={(v) => patch({ slatThicknessCm: v })} step={0.5} />
          <NumberField label="Razmak / korak" unit="cm" value={p.slatGapCm} onChange={(v) => patch({ slatGapCm: v })} step={0.5} />
          <NumberField
            label="Šipka u prodaji"
            unit="cm"
            value={p.stockLengthCm}
            onChange={(v) => patch({ stockLengthCm: v })}
            hint="npr. 600, 400 ili 300"
          />
        </div>
      </fieldset>

      <fieldset className="fieldset">
        <legend>Okov i otpad</legend>
        <div className="fields-2">
          <NumberField
            label="Šarke po krilu"
            unit="kom"
            value={p.hingeCountPerLeaf}
            onChange={(v) => patch({ hingeCountPerLeaf: Math.max(0, Math.round(v)) })}
            step={1}
          />
          <NumberField
            label="Otpad / rezerva"
            unit="%"
            value={p.wastePercent}
            onChange={(v) => patch({ wastePercent: v })}
            min={0}
            max={40}
            step={1}
          />
        </div>
      </fieldset>
    </div>
  )
}
