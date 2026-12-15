import { useProjectStore } from '../../store/projectStore'

export function SpecPanel() {
  const result = useProjectStore((s) => s.result)

  return (
    <aside className="spec-panel">
      <h2>PRO specifikacija</h2>
      <ul className="summary-list">
        {result.summary.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ul>

      <h3>Materijal</h3>
      <div className="table-wrap">
        <table className="spec-table">
          <thead>
            <tr>
              <th>Profil / stavka</th>
              <th>Čisto</th>
              <th>Otpad / rezerva</th>
              <th>Ukupno</th>
            </tr>
          </thead>
          <tbody>
            {result.materials.map((m) => (
              <tr key={m.id}>
                <td>
                  <div className="mat-name">{m.name}</div>
                  <div className="mat-note">
                    {m.totalQty} {m.unit}
                    {typeof m.wastePercent === 'number' && m.wastePercent > 0
                      ? ` · rezerva ${m.wastePercent}%`
                      : ''}
                    {m.note ? ` · ${m.note}` : ''}
                  </div>
                </td>
                <td className="num">{m.cleanQty}</td>
                <td className="num">{m.wasteQty}</td>
                <td className="num strong">{m.totalQty}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3>Krojna lista</h3>
      <div className="table-wrap">
        <table className="spec-table">
          <thead>
            <tr>
              <th>Stavka</th>
              <th>Duž. cm</th>
              <th>Kom.</th>
              <th>/šipka</th>
            </tr>
          </thead>
          <tbody>
            {result.cutList.map((c) => (
              <tr key={c.id}>
                <td>
                  <div className="mat-name">{c.label}</div>
                  {c.note ? <div className="mat-note">{c.note}</div> : null}
                </td>
                <td className="num">{c.lengthCm}</td>
                <td className="num">{c.count}</td>
                <td className="num">{c.perStock ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </aside>
  )
}
