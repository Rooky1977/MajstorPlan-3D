import {
  electricalAreaM2,
  electricalRouteM,
  STANDARD_CEILING_CM,
  suggestedElectricalRoomDims,
  syncElectricalRoomMetrics,
} from '../../calculators/electrical'
import { useProjectStore } from '../../store/projectStore'
import type { ElectricalScope } from '../../types/project'
import { NumberField } from './NumberField'

const SCOPES: Array<[ElectricalScope, string]> = [
  ['bathroom', 'Kupatilo'],
  ['room', 'Soba / stan'],
  ['garage', 'Garaža / radionica'],
  ['byPoints', 'Po broju tačaka'],
]

export function ElectricalForm() {
  const p = useProjectStore((s) => s.project.electrical)
  const patch = useProjectStore((s) => s.patchElectrical)

  const area = electricalAreaM2(p.lengthCm, p.widthCm)
  const route = electricalRouteM(p.lengthCm, p.widthCm)

  function patchDims(partial: { lengthCm?: number; widthCm?: number; heightCm?: number }) {
    patch(
      syncElectricalRoomMetrics({
        ...p,
        ...partial,
      }),
    )
  }

  function setScope(scope: ElectricalScope) {
    const dims = suggestedElectricalRoomDims(scope)
    patch(
      syncElectricalRoomMetrics({
        ...p,
        scope,
        ...dims,
      }),
    )
  }

  return (
    <div className="form-grid">
      <fieldset className="fieldset">
        <legend>Tip zahvata</legend>
        <div className="seg">
          {SCOPES.map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={p.scope === id ? 'seg-btn active' : 'seg-btn'}
              onClick={() => setScope(id)}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="fields-2" style={{ marginTop: 10 }}>
          <NumberField
            label="Širina sobe"
            unit="cm"
            value={p.widthCm}
            onChange={(v) => patchDims({ widthCm: v })}
            min={50}
            step={10}
          />
          <NumberField
            label="Dužina sobe"
            unit="cm"
            value={p.lengthCm}
            onChange={(v) => patchDims({ lengthCm: v })}
            min={50}
            step={10}
          />
          <NumberField
            label="Visina sobe"
            unit="cm"
            value={p.heightCm || STANDARD_CEILING_CM}
            onChange={(v) => patchDims({ heightCm: v })}
            min={200}
            max={400}
            step={5}
          />
        </div>
        <p className="hint" style={{ marginTop: 8, opacity: 0.85, fontSize: 12 }}>
          Ti unosiš širinu i dužinu. Visina je standard ({STANDARD_CEILING_CM} cm) — možeš korigovati.
          Površina ≈ {area.toFixed(2).replace('.', ',')} m² · trasa ≈ {String(route).replace('.', ',')}{' '}
          m (auto).
        </p>
      </fieldset>

      <fieldset className="fieldset">
        <legend>Tačke</legend>
        <div className="fields-2">
          <NumberField
            label="Utičnice"
            unit="kom"
            value={p.socketsNormal}
            onChange={(v) => patch({ socketsNormal: Math.max(0, Math.round(v)) })}
            min={0}
          />
          <NumberField
            label="Duple/trostruke"
            unit="kom"
            value={p.socketsMulti}
            onChange={(v) => patch({ socketsMulti: Math.max(0, Math.round(v)) })}
            min={0}
          />
          <NumberField
            label="IP44 / IP55"
            unit="kom"
            value={p.socketsIp44}
            onChange={(v) => patch({ socketsIp44: Math.max(0, Math.round(v)) })}
            min={0}
          />
          <NumberField
            label="Rasvjeta"
            unit="kom"
            value={p.lights}
            onChange={(v) => patch({ lights: Math.max(0, Math.round(v)) })}
            min={0}
          />
          <NumberField
            label="Prekidači obični"
            unit="kom"
            value={p.switchesSimple}
            onChange={(v) => patch({ switchesSimple: Math.max(0, Math.round(v)) })}
            min={0}
          />
          <NumberField
            label="Serijski"
            unit="kom"
            value={p.switchesSeries}
            onChange={(v) => patch({ switchesSeries: Math.max(0, Math.round(v)) })}
            min={0}
          />
          <NumberField
            label="Izmjenični"
            unit="kom"
            value={p.switchesAlternating}
            onChange={(v) => patch({ switchesAlternating: Math.max(0, Math.round(v)) })}
            min={0}
          />
        </div>
      </fieldset>

      <fieldset className="fieldset">
        <legend>Namjenski potrošači (zasebni krugovi)</legend>
        {(
          [
            ['boiler', 'Bojler'],
            ['washingMachine', 'Veš mašina'],
            ['dryer', 'Sušilica'],
            ['oven', 'Pećnica'],
            ['induction3ph', 'Indukcija 3f'],
            ['acUnit', 'Klima'],
            ['floorHeating', 'Električno podno grijanje'],
          ] as const
        ).map(([key, label]) => (
          <label key={key} style={{ display: 'flex', gap: 8, marginBottom: 6 }}>
            <input
              type="checkbox"
              checked={Boolean(p[key])}
              onChange={(e) => patch({ [key]: e.target.checked })}
            />
            {label}
          </label>
        ))}
      </fieldset>

      <fieldset className="fieldset">
        <legend>Rezerva kablova</legend>
        <NumberField
          label="Otpad / rezervа"
          unit="%"
          value={p.wastePercent}
          onChange={(v) => patch({ wastePercent: v })}
          min={5}
          max={25}
        />
      </fieldset>
    </div>
  )
}
