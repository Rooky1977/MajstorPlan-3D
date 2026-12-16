import { pipeLabel } from '../../calculators/labels'
import { recommendGateProfiles } from '../../calculators/profileRecommend'
import { useProjectStore } from '../../store/projectStore'
import { NumberField } from './NumberField'

export function GateFenceForm() {
  const p = useProjectStore((s) => s.project.gateFence)
  const manual = useProjectStore((s) => s.project.gateProfileManual)
  const reason = useProjectStore((s) => s.lastProfileReason)
  const patch = useProjectStore((s) => s.patchGateFence)
  const restoreAuto = useProjectStore((s) => s.restoreAutoProfiles)
  const isSliding = p.mode === 'sliding'
  const rec = recommendGateProfiles(p.mode, p.widthCm, p.heightCm)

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
          <NumberField
            label="Visina"
            unit="cm"
            value={p.heightCm}
            onChange={(v) => patch({ heightCm: v })}
            min={50}
          />
        </div>
      </fieldset>

      <fieldset className="fieldset">
        <legend>Poseban / pješački ulaz</legend>
        <div className="seg" style={{ marginBottom: 8 }}>
          <button
            type="button"
            className={p.sideEntrance ? 'seg-btn active' : 'seg-btn'}
            onClick={() =>
              patch({
                sideEntrance: true,
                sideEntranceWidthCm: p.sideEntranceWidthCm > 0 ? p.sideEntranceWidthCm : 95,
              })
            }
          >
            Uključen
          </button>
          <button
            type="button"
            className={!p.sideEntrance ? 'seg-btn active' : 'seg-btn'}
            onClick={() => patch({ sideEntrance: false })}
          >
            Isključen
          </button>
        </div>
        {p.sideEntrance ? (
          <div className="fields-2">
            <NumberField
              label="Širina ulaza"
              unit="cm"
              value={p.sideEntranceWidthCm > 0 ? p.sideEntranceWidthCm : 95}
              onChange={(v) => patch({ sideEntranceWidthCm: v })}
              hint="Zasebni stubovi, okvir, šarke, brava · visina = kapija"
              min={60}
              max={140}
            />
          </div>
        ) : (
          <p className="hint-inline" style={{ margin: 0, color: 'var(--muted)', fontSize: '0.82rem' }}>
            Za kliznu + tekst „poseban / zaseban / neovisan ulaz” parser automatski uključuje ~95 cm
            vratanca.
          </p>
        )}
      </fieldset>

      <div className={manual ? 'auto-banner manual' : 'auto-banner'}>
        <div>
          <strong>{manual ? 'Ručni profili' : 'Auto-preporuka prema dimenzijama'}</strong>
          <p>
            Klasa {rec.tier} — {rec.tierLabel}. {reason}
          </p>
          <div className="auto-chips">
            <span className="chip">
              Stub {pipeLabel(p.postSizeCm, p.postThicknessCm, p.wallThicknessMm)}
            </span>
            <span className="chip">
              Ram {pipeLabel(p.frameProfileCm, p.frameThicknessCm, p.wallThicknessMm)}
            </span>
            <span className="chip">
              Ispuna {pipeLabel(p.slatWidthCm, p.slatThicknessCm, p.fillWallThicknessMm)}
            </span>
            {isSliding ? (
              <>
                <span className="chip">Šina {p.railLengthCm || Math.round(p.widthCm * 1.4)} cm</span>
                <span className="chip">Točkići {p.wheelCount}</span>
              </>
            ) : null}
          </div>
        </div>
        {manual && (
          <button type="button" className="btn accent shrink-0" onClick={() => restoreAuto()}>
            Vrati auto-preporuku
          </button>
        )}
      </div>

      <fieldset className="fieldset">
        <legend>Beton / temelji</legend>
        <div className="fields-2">
          <NumberField
            label="Traka — širina"
            unit="cm"
            value={p.stripWidthCm || 25}
            onChange={(v) => patch({ stripWidthCm: v })}
            hint={isSliding ? 'Ispod šine · standard 25×30' : 'Samo klizna kapija'}
            min={10}
          />
          <NumberField
            label="Traka — dubina"
            unit="cm"
            value={p.stripDepthCm || 30}
            onChange={(v) => patch({ stripDepthCm: v })}
            min={10}
          />
          <NumberField
            label="Temelj stuba — širina"
            unit="cm"
            value={p.postFootingWidthCm || Math.max(30, p.postSizeCm + 10)}
            onChange={(v) => patch({ postFootingWidthCm: v })}
            hint="0 = auto (stub + 10 cm, min. 30)"
            min={0}
          />
          <NumberField
            label="Temelj stuba — dužina"
            unit="cm"
            value={p.postFootingLengthCm || p.postFootingWidthCm || Math.max(30, p.postSizeCm + 10)}
            onChange={(v) => patch({ postFootingLengthCm: v })}
            hint="0 = kvadrat"
            min={0}
          />
          <NumberField
            label="Ukop stubova"
            unit="cm"
            value={p.postEmbedDepthCm || 50}
            onChange={(v) => patch({ postEmbedDepthCm: v })}
            min={20}
          />
        </div>
      </fieldset>

      {isSliding && (
        <fieldset className="fieldset">
          <legend>Klizni sistem</legend>
          <div className="fields-2">
            <NumberField
              label="Dužina šine / betona"
              unit="cm"
              value={p.railLengthCm || Math.round(p.widthCm * 1.4)}
              onChange={(v) => patch({ railLengthCm: v })}
              hint="auto ≈ 1,4× otvor (krilo + rep)"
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
          <NumberField label="Stub — širina" unit="cm" value={p.postSizeCm} onChange={(v) => patch({ postSizeCm: v })} step={0.1} />
          <NumberField label="Stub — debljina" unit="cm" value={p.postThicknessCm} onChange={(v) => patch({ postThicknessCm: v })} step={0.1} />
          <NumberField label="Ram — profil" unit="cm" value={p.frameProfileCm} onChange={(v) => patch({ frameProfileCm: v })} step={0.1} />
          <NumberField label="Ram — debljina" unit="cm" value={p.frameThicknessCm} onChange={(v) => patch({ frameThicknessCm: v })} step={0.1} />
          <NumberField label="Stijenka rama" unit="mm" value={p.wallThicknessMm} onChange={(v) => patch({ wallThicknessMm: v })} step={0.1} min={0.5} />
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
          <NumberField label="Ispuna — širina" unit="cm" value={p.slatWidthCm} onChange={(v) => patch({ slatWidthCm: v })} step={0.1} />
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
