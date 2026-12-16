import { useEffect, useMemo, useState } from 'react'
import {
  groupShoppingItems,
  SHOP_GROUP_LABELS,
  USABLE_REMNANT_MIN_CM,
} from '../../calculators'
import type { ShopGroupId } from '../../calculators/shoppingList'
import { mergeSuggestedBihPrices } from '../../services/bihPrices'
import { downloadCsv } from '../../services/exportCsv'
import { downloadProjectJson } from '../../services/exportJson'
import { openInvoicePdf } from '../../services/exportInvoicePdf'
import { openProjectPlanPdf } from '../../services/exportPlan'
import { formatQty } from '../../services/formatQty'
import {
  loadBoughtFlags,
  loadShopCurrency,
  loadShopPrices,
  saveBoughtFlags,
  saveShopCurrency,
  saveShopPrices,
  type ShopCurrency,
} from '../../services/shoppingStorage'
import { useProjectStore } from '../../store/projectStore'
import { AiAuditPanel } from './AiAuditPanel'

interface Props {
  compact?: boolean
  spacious?: boolean
}

export function SpecPanel({ compact = false, spacious = false }: Props) {
  const project = useProjectStore((s) => s.project)
  const result = useProjectStore((s) => s.result)

  const [prices, setPrices] = useState<Record<string, number>>(() => loadShopPrices())
  const [bought, setBought] = useState<Record<string, boolean>>(() => loadBoughtFlags())
  const [currency, setCurrency] = useState<ShopCurrency>(() => loadShopCurrency())

  const shopping = result.shoppingList ?? []
  const grouped = useMemo(() => groupShoppingItems(shopping), [shopping])
  const stockPlans = result.stockPlans ?? []
  const warnings = result.warnings ?? []

  // Automatski popuni prazne cijene BiH referentima → faktura nije 0 KM
  useEffect(() => {
    if (!shopping.length) return
    setPrices((prev) => {
      const merged = mergeSuggestedBihPrices(
        shopping.map((s) => s.id),
        prev,
      )
      const changed = shopping.some(
        (s) => merged[s.id] !== prev[s.id] && typeof merged[s.id] === 'number',
      )
      if (!changed) return prev
      saveShopPrices(merged)
      return merged
    })
  }, [shopping])

  const totalEstimate = useMemo(() => {
    let sum = 0
    for (const it of shopping) {
      const p = prices[it.id]
      if (typeof p === 'number' && Number.isFinite(p)) sum += p * it.qty
    }
    return sum
  }, [shopping, prices])

  function setPrice(id: string, raw: string) {
    const n = raw.trim() === '' ? NaN : Number(raw.replace(',', '.'))
    setPrices((prev) => {
      const next = { ...prev }
      if (!Number.isFinite(n) || n < 0) delete next[id]
      else next[id] = n
      saveShopPrices(next)
      return next
    })
  }

  function applyBihPrices() {
    const merged = mergeSuggestedBihPrices(
      shopping.map((s) => s.id),
      {},
    )
    setPrices(merged)
    saveShopPrices(merged)
  }

  function toggleBought(id: string) {
    setBought((prev) => {
      const next = { ...prev, [id]: !prev[id] }
      saveBoughtFlags(next)
      return next
    })
  }

  function onCurrency(c: ShopCurrency) {
    setCurrency(c)
    saveShopCurrency(c)
  }

  const groupOrder: ShopGroupId[] = [
    'electrical',
    'plumbing',
    'ceramics',
    'metal',
    'building',
    'fire',
    'consumables',
  ]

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
          Detaljan pregled materijala, plana rezanja šipki, kupovine i majstorskih upozorenja. Izvoz
          dijeli isti SSOT proračun.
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
          {shopping.length > 0 && (
            <button
              type="button"
              className="btn accent"
              onClick={() => openInvoicePdf(project, result, prices, currency)}
            >
              PDF faktura
            </button>
          )}
        </div>
      )}

      {warnings.length > 0 && (
        <section className="master-warnings" aria-label="Majstorska provjera">
          <h3>Majstorska provjera / upozorenja</h3>
          <ul>
            {warnings.map((w) => (
              <li key={w.id} className={w.severity === 'warn' ? 'warn' : 'info'}>
                {w.message}
              </li>
            ))}
          </ul>
        </section>
      )}

      <AiAuditPanel />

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
                        Jed. {m.unit}
                        {typeof m.wastePercent === 'number' && m.wastePercent > 0
                          ? ` · rezerva ${m.wastePercent}%`
                          : ''}
                        {m.note ? ` · ${m.note}` : ''}
                      </div>
                    </td>
                    <td className="num">
                      {formatQty(m.cleanQty)}{' '}
                      <span className="mat-unit">{m.unit}</span>
                    </td>
                    <td className="num">
                      {formatQty(m.wasteQty)}{' '}
                      <span className="mat-unit">{m.unit}</span>
                    </td>
                    <td className="num strong">
                      {formatQty(m.totalQty)}{' '}
                      <span className="mat-unit">{m.unit}</span>
                    </td>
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

      {stockPlans.length > 0 && (
        <section className="stock-pack-section" aria-label="Plan rezanja šipki">
          <h3>Plan rezanja šipki (1D optimizacija)</h3>
          <p className="mat-note">
            First-Fit Decreasing · iskoristivi ostaci ≥ {USABLE_REMNANT_MIN_CM} cm · broj šipki =
            nabavka u specifikaciji
          </p>
          {stockPlans.map((g) => (
            <div key={g.key} className="stock-pack-group">
              <h4>
                {g.profileLabel} · šipka {formatQty(g.stockCm)} cm · {g.bars.length}×
              </h4>
              <div className="table-wrap">
                <table className="spec-table">
                  <thead>
                    <tr>
                      <th scope="col">Šipka</th>
                      <th scope="col">Komadi</th>
                      <th scope="col">Iskorišteno</th>
                      <th scope="col">Ostatak</th>
                    </tr>
                  </thead>
                  <tbody>
                    {g.bars.map((b) => (
                      <tr key={b.barIndex}>
                        <td className="strong">Šipka {b.barIndex}</td>
                        <td>
                          {b.pieces
                            .map((p) => `${formatQty(p.lengthCm)} cm`)
                            .join(' + ')}
                        </td>
                        <td className="num">{formatQty(b.usedCm)} cm</td>
                        <td className="num">
                          {formatQty(b.remnantCm)} cm
                          {b.remnantCm >= USABLE_REMNANT_MIN_CM ? ' · iskoristivo' : ''}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {g.usableRemnants.length > 0 && (
                <p className="usable-remnants">
                  Iskoristivi ostaci za naredne radove:{' '}
                  {g.usableRemnants
                    .map((r) => `Šipka ${r.barIndex}: ${formatQty(r.remnantCm)} cm`)
                    .join(' · ')}
                </p>
              )}
              {g.scrapCm > 0 && (
                <p className="mat-note">Sitni škart (zbir): {formatQty(g.scrapCm)} cm</p>
              )}
            </div>
          ))}
        </section>
      )}

      {shopping.length > 0 && (
        <section className="shopping-section" aria-label="Kupovina i troškovnik">
          <div className="panel-head shopping-head">
            <h3>Kupovina i troškovnik / faktura</h3>
            <div className="currency-toggle">
              <button type="button" className="btn" onClick={applyBihPrices} title="Najniže BiH referentne cijene">
                BiH cijene
              </button>
              <button
                type="button"
                className="btn accent"
                onClick={() => openInvoicePdf(project, result, prices, currency)}
                title="Štampaj / sačuvaj fakturu kao PDF"
              >
                PDF faktura
              </button>
              <button
                type="button"
                className={`btn ${currency === 'KM' ? 'accent' : ''}`}
                onClick={() => onCurrency('KM')}
              >
                KM
              </button>
              <button
                type="button"
                className={`btn ${currency === 'EUR' ? 'accent' : ''}`}
                onClick={() => onCurrency('EUR')}
              >
                €
              </button>
            </div>
          </div>
          {groupOrder.map((gid) => {
            const rows = grouped[gid]
            if (!rows.length) return null
            return (
              <div key={gid} className="shop-group">
                <h4>{SHOP_GROUP_LABELS[gid]}</h4>
                <div className="table-wrap">
                  <table className="spec-table shop-table">
                    <thead>
                      <tr>
                        <th scope="col">✓</th>
                        <th scope="col">Stavka</th>
                        <th scope="col">Kol.</th>
                        <th scope="col">Cijena/{currency === 'EUR' ? '€' : 'KM'}</th>
                        <th scope="col">Ukupno</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((it) => {
                        const unitP = prices[it.id]
                        const lineTot =
                          typeof unitP === 'number' && Number.isFinite(unitP)
                            ? unitP * it.qty
                            : null
                        return (
                        <tr key={it.id} className={bought[it.id] ? 'bought' : undefined}>
                          <td>
                            <input
                              type="checkbox"
                              checked={!!bought[it.id]}
                              onChange={() => toggleBought(it.id)}
                              aria-label={`Kupljeno: ${it.name}`}
                            />
                          </td>
                          <td>
                            <div className="mat-name">
                              {it.name}
                              {it.recommended ? ' · preporučeno' : ''}
                            </div>
                            {it.note ? <div className="mat-note">{it.note}</div> : null}
                          </td>
                          <td className="num">
                            {formatQty(it.qty)} {it.unit}
                          </td>
                          <td>
                            <input
                              type="text"
                              inputMode="decimal"
                              className="price-input"
                              placeholder="0"
                              value={prices[it.id] != null ? String(prices[it.id]) : ''}
                              onChange={(e) => setPrice(it.id, e.target.value)}
                              aria-label={`Cijena: ${it.name}`}
                            />
                          </td>
                          <td className="num">
                            {lineTot != null ? formatQty(lineTot) : '—'}
                          </td>
                        </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )
          })}
          <p className="shop-total">
            Faktura / procijenjeni ukupni trošak:{' '}
            <strong>
              {formatQty(totalEstimate)} {currency === 'EUR' ? '€' : 'KM'}
            </strong>
            <span className="mat-note">
              {' '}
              (BiH referentne cijene · možeš mijenjati · čuva se lokalno · bez ruku/dostave)
            </span>
          </p>
        </section>
      )}
    </aside>
  )
}
