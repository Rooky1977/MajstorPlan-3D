/**
 * PDF faktura / troškovnik — samo materijal, po sekcijama (BiH KM/€).
 */
import { groupShoppingItems, moduleLabel, SHOP_GROUP_LABELS } from '../calculators'
import type { ShopGroupId } from '../calculators/shoppingList'
import type { ModuleResult, ProjectState, ShoppingLine } from '../types/project'
import { formatQty } from './formatQty'
import type { ShopCurrency } from './shoppingStorage'

function sanitize(name: string): string {
  return name.replace(/[^\w\-čćžšđČĆŽŠĐ ]+/gi, '').trim().replace(/\s+/g, '-') || 'projekat'
}

function esc(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.rel = 'noopener'
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 2000)
}

const GROUP_ORDER: ShopGroupId[] = [
  'electrical',
  'plumbing',
  'ceramics',
  'metal',
  'building',
  'fire',
  'consumables',
]

function fmtMoney(n: number): string {
  return formatQty(Math.round(n * 100) / 100)
}

export function buildInvoicePrintHtml(
  project: ProjectState,
  result: ModuleResult,
  prices: Record<string, number>,
  currency: ShopCurrency = 'KM',
): string {
  const shopping = result.shoppingList ?? []
  const grouped = groupShoppingItems(shopping)
  const cur = currency === 'EUR' ? '€' : 'KM'
  const date = new Date().toLocaleDateString('bs-BA')

  let grand = 0
  const missing: string[] = []
  const sections: string[] = []

  for (const gid of GROUP_ORDER) {
    const rows = grouped[gid]
    if (!rows.length) continue
    let sub = 0
    const body = rows
      .map((it: ShoppingLine) => {
        const unitP = prices[it.id]
        const has = typeof unitP === 'number' && Number.isFinite(unitP)
        const line = has ? unitP * it.qty : null
        if (line != null) sub += line
        else missing.push(it.name)
        return `<tr>
          <td>${esc(it.name)}${it.recommended ? ' <em>· preporučeno</em>' : ''}${
            it.note ? `<div class="note">${esc(it.note)}</div>` : ''
          }</td>
          <td class="num">${esc(formatQty(it.qty))} ${esc(it.unit)}</td>
          <td class="num">${has ? esc(fmtMoney(unitP)) : '—'}</td>
          <td class="num">${line != null ? esc(fmtMoney(line)) : '—'}</td>
        </tr>`
      })
      .join('')
    grand += sub
    sections.push(`
      <h2>${esc(SHOP_GROUP_LABELS[gid])}</h2>
      <table>
        <thead>
          <tr>
            <th>Stavka</th>
            <th>Količina</th>
            <th>Jed. cijena ${esc(cur)}</th>
            <th>Ukupno ${esc(cur)}</th>
          </tr>
        </thead>
        <tbody>${body}</tbody>
        <tfoot>
          <tr>
            <td colspan="3"><strong>Zbir sekcije</strong></td>
            <td class="num"><strong>${esc(fmtMoney(sub))} ${esc(cur)}</strong></td>
          </tr>
        </tfoot>
      </table>`)
  }

  const missNote =
    missing.length > 0
      ? `<p class="miss">Napomena: bez jedinične cijene (${missing.length}): ${esc(
          missing.slice(0, 8).join(', '),
        )}${missing.length > 8 ? '…' : ''} — zbir nije potpun.</p>`
      : ''

  return `<!doctype html>
<html lang="bs">
<head>
  <meta charset="utf-8"/>
  <title>${esc(project.name)} — faktura materijala</title>
  <style>
    @page { size: A4; margin: 12mm; }
    html, body { margin: 0; padding: 0; background: #fff; color: #111; }
    body { font-family: "Segoe UI", system-ui, sans-serif; font-size: 11px; }
    .page { padding: 8px 12px 20px; }
    .brand { font-size: 10px; letter-spacing: 0.1em; text-transform: uppercase; color: #666; }
    h1 { font-size: 18px; margin: 4px 0 2px; }
    .meta { color: #555; font-size: 11px; margin-bottom: 8px; }
    h2 { font-size: 12px; margin: 14px 0 6px; border-bottom: 1px solid #ccc; padding-bottom: 3px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 4px; }
    th, td { border: 1px solid #ccc; padding: 4px 6px; text-align: left; vertical-align: top; }
    th { background: #f0f0f0; font-weight: 600; }
    tfoot td { background: #fafafa; }
    .num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
    .note { color: #666; font-size: 9.5px; margin-top: 2px; }
    .total { margin-top: 14px; font-size: 14px; padding: 10px; border: 2px solid #111; }
    .miss { color: #8a4b00; font-size: 10px; margin-top: 8px; }
    .foot { margin-top: 12px; font-size: 9.5px; color: #777; }
    .actions { margin: 8px 0 12px; }
    button { padding: 8px 14px; cursor: pointer; font: inherit; }
    @media print {
      .actions { display: none !important; }
    }
  </style>
</head>
<body>
  <div class="page">
    <div class="brand">MajstorPlan 3D — faktura / troškovnik materijala</div>
    <h1>${esc(project.name)}</h1>
    <div class="meta">${esc(moduleLabel(project.moduleId))} · ${esc(date)} · valuta ${esc(cur)}</div>
    <div class="actions">
      <button type="button" onclick="window.print()">Štampaj / sačuvaj PDF</button>
    </div>
    ${sections.join('\n') || '<p>Nema stavki u kupovini.</p>'}
    <div class="total">
      <strong>UKUPNO MATERIJAL: ${esc(fmtMoney(grand))} ${esc(cur)}</strong>
      <div class="foot">Samo materijal · bez ruku/majstora i dostave · BiH referentne / unesene cijene</div>
    </div>
    ${missNote}
    <p class="foot">Proračun je deterministički (SSOT). Korisnik može mijenjati jedinične cijene u aplikaciji.</p>
  </div>
  <script>
    window.addEventListener('load', function () {
      setTimeout(function () {
        try { window.focus(); window.print(); } catch (e) {}
      }, 300);
    });
  </script>
</body>
</html>`
}

export type InvoicePdfResult = 'printed' | 'downloaded' | 'failed'

/** Otvori print dijalog za fakturu (Sačuvaj kao PDF). */
export function openInvoicePdf(
  project: ProjectState,
  result: ModuleResult,
  prices: Record<string, number>,
  currency: ShopCurrency = 'KM',
): InvoicePdfResult {
  const html = buildInvoicePrintHtml(project, result, prices, currency)
  const filename = `${sanitize(project.name)}-faktura.html`

  try {
    const iframe = document.createElement('iframe')
    iframe.title = 'MajstorPlan faktura PDF'
    iframe.setAttribute('aria-hidden', 'true')
    iframe.style.cssText =
      'position:fixed;right:0;bottom:0;width:0;height:0;border:0;opacity:0;pointer-events:none'
    document.body.appendChild(iframe)

    const doc = iframe.contentDocument
    const win = iframe.contentWindow
    if (!doc || !win) {
      iframe.remove()
      downloadBlob(new Blob([html], { type: 'text/html;charset=utf-8' }), filename)
      return 'downloaded'
    }

    doc.open()
    doc.write(html)
    doc.close()

    const cleanup = () => {
      window.setTimeout(() => {
        try {
          iframe.remove()
        } catch {
          /* ignore */
        }
      }, 1500)
    }

    window.setTimeout(() => {
      try {
        win.focus()
        win.print()
        cleanup()
      } catch {
        iframe.remove()
        downloadBlob(new Blob([html], { type: 'text/html;charset=utf-8' }), filename)
      }
    }, 350)

    return 'printed'
  } catch {
    try {
      downloadBlob(new Blob([html], { type: 'text/html;charset=utf-8' }), filename)
      return 'downloaded'
    } catch {
      return 'failed'
    }
  }
}

export function downloadInvoicePrintHtml(
  project: ProjectState,
  result: ModuleResult,
  prices: Record<string, number>,
  currency: ShopCurrency = 'KM',
): void {
  const html = buildInvoicePrintHtml(project, result, prices, currency)
  downloadBlob(
    new Blob([html], { type: 'text/html;charset=utf-8' }),
    `${sanitize(project.name)}-faktura.html`,
  )
}
