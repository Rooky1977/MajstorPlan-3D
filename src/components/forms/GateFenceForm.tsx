import { useProjectStore } from '../../store/projectStore'
import { NumberField } from './NumberField'

export function GateFenceForm() {
  const p = useProjectStore((s) => s.project.gateFence)
  const patch = useProjectStore((s) => s.patchGateFence)
  const isSliding = p.mode === 'sliding'

  return (
    <div className="form-grid">
      <fieldset className="fieldset">
        <legend>Tip konstrukcije</legend>
        <div className="seg">
          {(
            [
              ['single', 'Jednokrilna'],
              ['double', 'Dvokrilna'],
              ['sliding', 'Klizna'],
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
        <legend>{isSliding ? 'Otvor i visina' : 'Dimenzije'}</legend>
        <div className="fields-2">
          <NumberField
            label={isSliding ? 'Širina otvora' : 'Širina'}
            unit="cm"
            value={p.widthCm}
            onChange={(v) => patch({ widthCm: v })}
            min={50}
          />
          <NumberField label="Visina" unit="cm" value={p.heightCm} onChange={(v) => patch({ heightCm: v })} min={50} />
        </div>
      </fieldset>

      {isSliding && (
        <fieldset className="fieldset">
          <legend>Klizni sistem</legend>
          <div className="fields-2">
            <NumberField
              label="Dužina šine / betona"
              unit="cm"
              value={p.railLengthCm || p.widthCm * 2}
              onChange={(v) => patch({ railLengthCm: v })}
              hint="tipično ≈ 2× otvor (npr. 800 cm)"
            />
            <NumberField
              label="Točkići na ležajevima"
              unit="kom"
              value={p.wheelCount}
              onChange={(v) => patch({ wheelCount: Math.max(2, Math.round(v)) })}
              min={2}
            />
          </div>
        </fieldset>
      )}

      <fieldset className="fieldset">
        <legend>Stubovi i ram (PRO oznaka)</legend>
        <div className="fields-2">
          <NumberField label="Stub — širina" unit="cm" value={p.postSizeCm} onChange={(v) => patch({ postSizeCm: v })} step={0.5} />
          <NumberField label="Stub — debljina" unit="cm" value={p.postThicknessCm} onChange={(v) => patch({ postThicknessCm: v })} step={0.5} />
          <NumberField
            label="Ram — profil"
            unit="cm"
            value={p.frameProfileCm}
            onChange={(v) => patch({ frameProfileCm: v })}
            step={0.1}
            hint="npr. 6 = 60 mm"
          />
          <NumberField
            label="Ram — debljina"
            unit="cm"
            value={p.frameThicknessCm}
            onChange={(v) => patch({ frameThicknessCm: v })}
            step={0.1}
            hint="npr. 4 = 40 mm"
          />
          <NumberField
            label="Stijenka rama"
            unit="mm"
            value={p.wallThicknessMm}
            onChange={(v) => patch({ wallThicknessMm: v })}
            step={0.1}
            min={0.5}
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
          <NumberField label="Ispuna — širina" unit="cm" value={p.slatWidthCm} onChange={(v) => patch({ slatWidthCm: v })} step={0.1} hint="npr. 2 = 20 mm" />
          <NumberField label="Ispuna — debljina" unit="cm" value={p.slatThicknessCm} onChange={(v) => patch({ slatThicknessCm: v })} step={0.1} />
          <NumberField label="Stijenka ispune" unit="mm" value={p.fillWallThicknessMm} onChange={(v) => patch({ fillWallThicknessMm: v })} step={0.1} min={0.5} />
          <NumberField label="Razmak / korak" unit="cm" value={p.slatGapCm} onChange={(v) => patch({ slatGapCm: v })} step={0.5} />
          <NumberField label="Šipka u prodaji" unit="cm" value={p.stockLengthCm} onChange={(v) => patch({ stockLengthCm: v })} />
          {!isSliding && (
            <NumberField
              label="Šarke po krilu"
              unit="kom"
              value={p.hingeCountPerLeaf}
              onChange={(v) => patch({ hingeCountPerLeaf: Math.max(0, Math.round(v)) })}
            />
          )}
          <NumberField label="Otpad / rezerva" unit="%" value={p.wastePercent} onChange={(v) => patch({ wastePercent: v })} max={40} />
        </div>
      </fieldset>
    </div>
  )
}
