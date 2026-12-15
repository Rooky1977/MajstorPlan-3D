import { useProjectStore } from '../../store/projectStore'
import { NumberField } from './NumberField'

export function PaintingForm() {
  const p = useProjectStore((s) => s.project.painting)
  const patch = useProjectStore((s) => s.patchPainting)

  return (
    <div className="form-grid">
      <fieldset className="fieldset">
        <legend>Način unosa</legend>
        <div className="seg">
          <button
            type="button"
            className={!p.useDirectArea ? 'seg-btn active' : 'seg-btn'}
            onClick={() => patch({ useDirectArea: false })}
          >
            Dimenzije prostorije
          </button>
          <button
            type="button"
            className={p.useDirectArea ? 'seg-btn active' : 'seg-btn'}
            onClick={() => patch({ useDirectArea: true })}
          >
            Direktna kvadratura
          </button>
        </div>
      </fieldset>

      {!p.useDirectArea ? (
        <fieldset className="fieldset">
          <legend>Prostorija</legend>
          <div className="fields-2">
            <NumberField label="Dužina" unit="m" value={p.roomLengthM} onChange={(v) => patch({ roomLengthM: v })} step={0.1} />
            <NumberField label="Širina" unit="m" value={p.roomWidthM} onChange={(v) => patch({ roomWidthM: v })} step={0.1} />
            <NumberField label="Visina" unit="m" value={p.roomHeightM} onChange={(v) => patch({ roomHeightM: v })} step={0.05} />
          </div>
        </fieldset>
      ) : (
        <fieldset className="fieldset">
          <legend>Kvadratura</legend>
          <div className="fields-2">
            <NumberField label="Zidovi" unit="m²" value={p.wallAreaM2} onChange={(v) => patch({ wallAreaM2: v })} step={0.1} />
            <NumberField label="Plafon" unit="m²" value={p.ceilingAreaM2} onChange={(v) => patch({ ceilingAreaM2: v })} step={0.1} />
          </div>
        </fieldset>
      )}

      <fieldset className="fieldset">
        <legend>Otvori (oduzimanje)</legend>
        <div className="fields-2">
          <NumberField label="Broj vrata" value={p.doorCount} onChange={(v) => patch({ doorCount: Math.max(0, Math.round(v)) })} />
          <NumberField label="Vrata Š×V" unit="m" value={p.doorWidthM} onChange={(v) => patch({ doorWidthM: v })} step={0.05} hint="širina" />
          <NumberField label="Visina vrata" unit="m" value={p.doorHeightM} onChange={(v) => patch({ doorHeightM: v })} step={0.05} />
          <NumberField label="Broj prozora" value={p.windowCount} onChange={(v) => patch({ windowCount: Math.max(0, Math.round(v)) })} />
          <NumberField label="Prozor — širina" unit="m" value={p.windowWidthM} onChange={(v) => patch({ windowWidthM: v })} step={0.05} />
          <NumberField label="Prozor — visina" unit="m" value={p.windowHeightM} onChange={(v) => patch({ windowHeightM: v })} step={0.05} />
        </div>
      </fieldset>

      <fieldset className="fieldset">
        <legend>Boja i podloga</legend>
        <div className="fields-2">
          <NumberField label="Broj ruku" value={p.coats} onChange={(v) => patch({ coats: Math.max(1, Math.round(v)) })} min={1} />
          <NumberField label="Pokrivnost boje" unit="m²/l" value={p.coverageM2PerLiter} onChange={(v) => patch({ coverageM2PerLiter: v })} step={0.5} />
          <NumberField label="Pokrivnost grunda" unit="m²/l" value={p.primerCoverageM2PerLiter} onChange={(v) => patch({ primerCoverageM2PerLiter: v })} step={0.5} />
          <NumberField label="Trake (role)" value={p.tapeRollsEstimate} onChange={(v) => patch({ tapeRollsEstimate: Math.max(0, Math.round(v)) })} />
          <NumberField label="Rezerva" unit="%" value={p.wastePercent} onChange={(v) => patch({ wastePercent: v })} max={40} />
        </div>
        <label className="check">
          <input type="checkbox" checked={p.paintCeiling} onChange={(e) => patch({ paintCeiling: e.target.checked })} />
          Farbaj plafon
        </label>
        <label className="check">
          <input type="checkbox" checked={p.usePrimer} onChange={(e) => patch({ usePrimer: e.target.checked })} />
          Uključi podlogu / grund
        </label>
      </fieldset>

      <fieldset className="fieldset">
        <legend>Suva gradnja / rigips</legend>
        <label className="check">
          <input
            type="checkbox"
            checked={p.drywallEnabled}
            onChange={(e) => patch({ drywallEnabled: e.target.checked })}
          />
          Zatvaranje otvora / pregradni zid (GKP + UD/CD)
        </label>
        {p.drywallEnabled && (
          <>
            <div className="seg" style={{ marginTop: 10 }}>
              <button
                type="button"
                className={p.drywallSides === 1 ? 'seg-btn active' : 'seg-btn'}
                onClick={() => patch({ drywallSides: 1 })}
              >
                Jednostrano
              </button>
              <button
                type="button"
                className={p.drywallSides === 2 ? 'seg-btn active' : 'seg-btn'}
                onClick={() => patch({ drywallSides: 2 })}
              >
                Obostrano
              </button>
            </div>
            <div className="fields-2">
              <NumberField
                label="Otvor — širina"
                unit="cm"
                value={p.drywallWidthCm}
                onChange={(v) => patch({ drywallWidthCm: v })}
                step={1}
              />
              <NumberField
                label="Otvor — visina"
                unit="cm"
                value={p.drywallHeightCm}
                onChange={(v) => patch({ drywallHeightCm: v })}
                step={1}
              />
              <NumberField
                label="Ploča Š"
                unit="cm"
                value={p.drywallBoardWidthCm}
                onChange={(v) => patch({ drywallBoardWidthCm: v })}
                step={1}
              />
              <NumberField
                label="Ploča V"
                unit="cm"
                value={p.drywallBoardHeightCm}
                onChange={(v) => patch({ drywallBoardHeightCm: v })}
                step={1}
              />
              <NumberField
                label="Razmak CD"
                unit="cm"
                value={p.drywallCdSpacingCm}
                onChange={(v) => patch({ drywallCdSpacingCm: v })}
                step={5}
                hint="standard 40"
              />
              <NumberField
                label="Šipka UD/CD"
                unit="cm"
                value={p.drywallStockCm}
                onChange={(v) => patch({ drywallStockCm: v })}
                step={10}
              />
            </div>
          </>
        )}
      </fieldset>
    </div>
  )
}
