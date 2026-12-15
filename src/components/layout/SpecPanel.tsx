import { downloadCsv } from '../../services/exportCsv'
import { downloadProjectJson } from '../../services/exportJson'
import { openProjectPlanPdf } from '../../services/exportPlan'
import { formatQty } from '../../services/formatQty'
import { useProjectStore } from '../../store/projectStore'

interface Props {
  compact?: boolean
  spacious?: boolean
}

export function SpecPanel({ compact = false, spacious = false }: Props) {
  const project = useProjectStore((s) => s.project)
  const result = useProjectStore((s) => s.result)

  return (
    <aside
      className={`spec-panel min-w-0 ${compact ? 'compact' : ''} ${spacious ? 'spacious' : ''}`.trim()}
    >
      <div className="panel-head">
        <h2>{spacious ? 'Specifikacija materijala' : 'PRO specifikacija'}</h2>
        <span className="badge">Čisto / otpad / ukupno</span>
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

      <div className={spacious ? 'spec-grid' : 'spec-stack'}>
        <div className="min-w-0">
          <h3>Materijal</h3>
          <div className="table-wrap">
            <table className="spec-table">
              <thead>
                <tr>
                  <th scope="col">Profil / stavka</th>
                  <th scope="col">Čisto</th>
                  <th scope="col">Otpad</th>
                  <th scope="col">Ukupno</th>
                </tr>
              </thead>
              <tbody>
                {result.materials.map((m) => (
                  <tr key={m.id}>
                    <td>
                      <div className="mat-name">{m.name}</div>
                      <div className="mat-note">
                        {m.unit}
                        {typeof m.wastePercent === 'number' && m.wastePercent > 0
                          ? ` · rezerva ${m.wastePercent}%`
                          : ''}
                        {m.note ? ` · ${m.note}` : ''}
                      </div>
                    </td>
                    <td className="num">{formatQty(m.cleanQty)}</td>
                    <td className="num">{formatQty(m.wasteQty)}</td>
                    <td className="num strong">{formatQty(m.totalQty)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="min-w-0">
          <h3>Krojna lista</h3>
          <div className="table-wrap">
            <table className="spec-table">
              <thead>
                <tr>
                  <th scope="col">Stavka</th>
                  <th scope="col">Duž. cm</th>
                  <th scope="col">Kom.</th>
                  <th scope="col">/šipka</th>
                </tr>
              </thead>
              <tbody>
                {result.cutList.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <div className="mat-name">{c.label}</div>
                      {c.note ? <div className="mat-note">{c.note}</div> : null}
                    </td>
                    <td className="num">{formatQty(c.lengthCm)}</td>
                    <td className="num">{formatQty(c.count)}</td>
                    <td className="num">{c.perStock != null ? formatQty(c.perStock) : '—'}</td>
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
