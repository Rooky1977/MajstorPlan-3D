import { useProjectStore } from '../../store/projectStore'
import { NumberField } from './NumberField'

export function BathroomForm() {
  const p = useProjectStore((s) => s.project.bathroom)
  const patch = useProjectStore((s) => s.patchBathroom)
  const applyBest = useProjectStore((s) => s.applyBathroomBestLayout)

  return (
    <div className="form-grid">
      <fieldset className="fieldset">
        <legend>Dimenzije prostora</legend>
        <div className="fields-2">
          <NumberField label="Dužina" unit="cm" value={p.lengthCm} onChange={(v) => patch({ lengthCm: v })} min={140} />
          <NumberField label="Širina" unit="cm" value={p.widthCm} onChange={(v) => patch({ widthCm: v })} min={120} />
          <NumberField label="Visina" unit="cm" value={p.heightCm} onChange={(v) => patch({ heightCm: v })} min={220} />
          <NumberField label="Vertikala (poz.)" unit="cm" value={p.stackPosCm} onChange={(v) => patch({ stackPosCm: v })} min={10} />
          <NumberField label="Vrata — pozicija" unit="cm" value={p.doorPosCm} onChange={(v) => patch({ doorPosCm: v })} min={0} />
          <NumberField label="Vrata — širina" unit="cm" value={p.doorWidthCm} onChange={(v) => patch({ doorWidthCm: v })} min={60} />
        </div>
      </fieldset>

      <fieldset className="fieldset">
        <legend>Mokra zona</legend>
        <div className="seg">
          <button
            type="button"
            className={p.wetZone === 'showerWalkIn' ? 'seg-btn active' : 'seg-btn'}
            onClick={() => patch({ wetZone: 'showerWalkIn' })}
          >
            Tuš walk-in
          </button>
          <button
            type="button"
            className={p.wetZone === 'bathtub' ? 'seg-btn active' : 'seg-btn'}
            onClick={() => patch({ wetZone: 'bathtub' })}
          >
            Kada
          </button>
        </div>
        <div className="seg" style={{ marginTop: 8 }}>
          <button
            type="button"
            className={p.drainType === 'channel' ? 'seg-btn active' : 'seg-btn'}
            onClick={() => patch({ drainType: 'channel' })}
          >
            Linijska kanalica
          </button>
          <button
            type="button"
            className={p.drainType === 'floorTrap' ? 'seg-btn active' : 'seg-btn'}
            onClick={() => patch({ drainType: 'floorTrap' })}
          >
            Podni sifon
          </button>
        </div>
      </fieldset>

      <fieldset className="fieldset">
        <legend>Sanitarije i oprema</legend>
        <div className="seg" style={{ marginBottom: 8 }}>
          <button
            type="button"
            className={p.wcType === 'wallHung' ? 'seg-btn active' : 'seg-btn'}
            onClick={() => patch({ wcType: 'wallHung' })}
          >
            WC ugradbeni
          </button>
          <button
            type="button"
            className={p.wcType === 'floor' ? 'seg-btn active' : 'seg-btn'}
            onClick={() => patch({ wcType: 'floor' })}
          >
            WC klasični
          </button>
        </div>
        {(
          [
            ['sinkCabinet', 'Umivaonik + ormarić'],
            ['boiler', 'Bojler'],
            ['washingMachine', 'Veš mašina'],
            ['floorHeating', 'Podno grijanje'],
            ['towelRadiator', 'Ljestve radijator'],
          ] as const
        ).map(([key, label]) => (
          <label key={key} className="check-row" style={{ display: 'flex', gap: 8, marginBottom: 6 }}>
            <input
              type="checkbox"
              checked={Boolean(p[key])}
              onChange={(e) => patch({ [key]: e.target.checked })}
            />
            {label}
          </label>
        ))}
      </fieldset>

      <button type="button" className="btn accent" onClick={() => applyBest()}>
        Primijeni najbolji prijedlog izgleda
      </button>

      <fieldset className="fieldset">
        <legend>Otpad / rezerva</legend>
        <NumberField
          label="Otpad"
          unit="%"
          value={p.wastePercent}
          onChange={(v) => patch({ wastePercent: v })}
          max={40}
        />
      </fieldset>
    </div>
  )
}
