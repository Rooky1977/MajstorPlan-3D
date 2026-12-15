import { downloadCsv } from '../../services/exportCsv'
import { downloadProjectJson } from '../../services/exportJson'
import { openProjectPlanPdf } from '../../services/exportPlan'
import { useProjectStore } from '../../store/projectStore'

interface Props {
  compact?: boolean
  spacious?: boolean
}

export function SpecPanel({ compact = false, spacious = false }: Props) {
  const project = useProjectStore((s) => s.project)
  const result = useProjectStore((s) => s.result)

  return (
    <aside className={`spec-panel ${compact ? 'compact' : ''} ${spacious ? 'spacious' : ''}`.trim()}>
      <div className="panel-head">
        <h2>{spacious ? 'Specifikacija materijala' : 'PRO specifikacija'}</h2>
        <span className="badge">Čisto · otpad · ukupno</span>
      </div>

      {spacious && (
        <p className="view-lead">
          Detaljan pregled materijala sa oznakama profila/cijevi, otpadom/rezervom i krojnom listom.
          Izvoz dijeli isti SSOT proračun.
        </p>
      )}

      {spacious && (
        <div className="btn-row spec-export-row">
          <button type="button" className="btn" onClick={() => downloadCsv(project, result)}>
            CSV
          </button>
          <button type="button" className="btn" onClick={() => downloadProjectJson(project)}>
            JSON
          </button>
          <button
            type="button"
            className="btn accent"
            onClick={() => openProjectPlanPdf(project, result)}
          >
            PDF plan
          </button>
        </div>
      )}

      <ul className="summary-list">
        {result.summary.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ul>

      <div className={spacious ? 'spec-grid' : undefined}>
        <div>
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
        </div>

        <div>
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
        </div>
      </div>
    </aside>
  )
}
