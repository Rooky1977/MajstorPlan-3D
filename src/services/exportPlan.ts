import { buildProjectPlan } from '../plans/buildPlan'
import { renderPlanSvg, renderPlanSvgClean } from '../plans/renderSvg'
import type { ProjectPlan } from '../plans/types'
import { moduleLabel } from '../calculators'
import type { ModuleResult, ProjectState } from '../types/project'
import { formatQty } from './formatQty'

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

export function getProjectPlan(project: ProjectState, result: ModuleResult): ProjectPlan {
  return buildProjectPlan(project, result)
}

export function downloadPlanSvg(project: ProjectState, result: ModuleResult): void {
  const plan = buildProjectPlan(project, result)
  const svg = renderPlanSvgClean(plan)
  downloadBlob(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }), `${sanitize(project.name)}-plan.svg`)
}

export async function downloadPlanPng(
  project: ProjectState,
  result: ModuleResult,
  scale = 2,
): Promise<void> {
  const plan = buildProjectPlan(project, result)
  const svg = renderPlanSvgClean(plan)
  // Dimenzije iz viewBox-a — bez podrezivanja donjih kartica/spec
  const vb = svg.match(/viewBox="0 0\s+([\d.]+)\s+([\d.]+)"/i)
  const svgW = vb ? Number(vb[1]) : 1240
  const svgH = vb ? Number(vb[2]) : 1860
  const width = Math.max(1, Math.round(svgW * scale))
  const height = Math.max(1, Math.round(svgH * scale))

  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' })
  const url = URL.createObjectURL(blob)

  await new Promise<void>((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext('2d')
      if (!ctx) {
        URL.revokeObjectURL(url)
        reject(new Error('Canvas nije dostupan'))
        return
      }
      ctx.fillStyle = '#f5f5f5'
      ctx.fillRect(0, 0, width, height)
      ctx.drawImage(img, 0, 0, width, height)
      canvas.toBlob((png) => {
        URL.revokeObjectURL(url)
        if (!png) {
          reject(new Error('PNG export nije uspio'))
          return
        }
        downloadBlob(png, `${sanitize(project.name)}-plan.png`)
        resolve()
      }, 'image/png')
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('SVG nije učitan'))
    }
    img.src = url
  })
}

function buildPlanPrintHtml(project: ProjectState, result: ModuleResult): string {
  const plan = buildProjectPlan(project, result)
  // XML prolog lomi inline SVG u HTML dokumentu
  const svg = renderPlanSvgClean(plan).replace(/^\s*<\?xml[^?]*\?>\s*/i, '')

  const rows = plan.materials
    .map(
      (m) =>
        `<tr>
          <td>${esc(m.name)}</td>
          <td>${esc(m.unit)}</td>
          <td class="num">${esc(formatQty(m.cleanQty))} ${esc(m.unit)}</td>
          <td class="num">${esc(formatQty(m.wasteQty))} ${esc(m.unit)}</td>
          <td class="num"><strong>${esc(formatQty(m.totalQty))} ${esc(m.unit)}</strong></td>
          <td>${esc(m.note ?? '')}</td>
        </tr>`,
    )
    .join('')

  const cuts = plan.cutList
    .map(
      (c) =>
        `<tr>
          <td>${esc(c.label)}</td>
          <td class="num">${esc(formatQty(c.lengthCm))}</td>
          <td class="num">${esc(formatQty(c.count))}</td>
          <td class="num">${c.fromStockCm ? esc(formatQty(c.fromStockCm)) : '—'}</td>
          <td>${esc(c.note ?? '')}</td>
        </tr>`,
    )
    .join('')

  const summary = plan.summary.map((s) => `<li>${esc(s)}</li>`).join('')
  const date = new Date(plan.generatedAt).toLocaleString('bs-BA')

  const warnHtml = (result.warnings ?? [])
    .map((w) => `<li class="${w.severity}">${esc(w.message)}</li>`)
    .join('')

  const packHtml = (result.stockPlans ?? [])
    .map((g) => {
      const rows = g.bars
        .map(
          (b) =>
            `<tr>
              <td>Šipka ${b.barIndex}</td>
              <td>${esc(b.pieces.map((p) => `${formatQty(p.lengthCm)} cm`).join(' + '))}</td>
              <td class="num">${esc(formatQty(b.usedCm))}</td>
              <td class="num">${esc(formatQty(b.remnantCm))}</td>
            </tr>`,
        )
        .join('')
      const usable =
        g.usableRemnants.length > 0
          ? `<p style="font-size:11px">Iskoristivi ostaci: ${esc(
              g.usableRemnants
                .map((r) => `Šipka ${r.barIndex}: ${formatQty(r.remnantCm)} cm`)
                .join(' · '),
            )}</p>`
          : ''
      return `<h3 style="font-size:12px;margin:12px 0 6px">${esc(g.profileLabel)} · ${g.bars.length}× šipka ${esc(formatQty(g.stockCm))} cm</h3>
        <table><thead><tr><th>Šipka</th><th>Komadi</th><th>Iskorišteno</th><th>Ostatak</th></tr></thead>
        <tbody>${rows}</tbody></table>${usable}`
    })
    .join('')

  const shopHtml = (result.shoppingList ?? [])
    .map(
      (s) =>
        `<tr>
          <td>${esc(s.group)}</td>
          <td>${esc(s.name)}${s.recommended ? ' · preporučeno' : ''}</td>
          <td class="num">${esc(formatQty(s.qty))} ${esc(s.unit)}</td>
          <td>${esc(s.note ?? '')}</td>
        </tr>`,
    )
    .join('')

  return `<!doctype html>
<html lang="bs">
<head>
  <meta charset="utf-8"/>
  <title>${esc(plan.projectName)} — plan projekta</title>
  <style>
    @page { size: A4; margin: 10mm; }
    html, body { margin: 0; padding: 0; background: #fff; color: #1a1a1a; }
    body { font-family: "Segoe UI", system-ui, sans-serif; }
    .page { padding: 12px 16px 24px; }
    .brand { font-size: 11px; letter-spacing: 0.08em; text-transform: uppercase; color: #666; }
    h1 { font-size: 20px; margin: 4px 0 2px; }
    .meta { color: #555; font-size: 12px; margin-bottom: 10px; }
    .drawing { border: 1px solid #ccc; border-radius: 6px; overflow: hidden; background: #f4f6f7; }
    .drawing svg { width: 100%; height: auto; display: block; max-width: 100%; }
    h2 { font-size: 13px; margin: 18px 0 8px; border-bottom: 1px solid #ddd; padding-bottom: 4px; }
    table { width: 100%; border-collapse: collapse; font-size: 10.5px; }
    th, td { border: 1px solid #ccc; padding: 4px 6px; text-align: left; vertical-align: top; }
    th { background: #f0f0f0; }
    .num { text-align: right; font-variant-numeric: tabular-nums; }
    ul { margin: 0; padding-left: 18px; font-size: 12px; }
    .actions { margin: 10px 0 14px; display: flex; gap: 8px; flex-wrap: wrap; }
    button { padding: 8px 14px; cursor: pointer; font: inherit; }
    @media print {
      .actions { display: none !important; }
      body { background: #fff; }
      .drawing { border: none; border-radius: 0; }
    }
  </style>
</head>
<body>
  <div class="page">
    <div class="brand">MajstorPlan 3D — plan projekta sa dimenzijama</div>
    <h1>${esc(plan.projectName)}</h1>
    <div class="meta">${esc(moduleLabel(project.moduleId))} · ${esc(date)}</div>
    <div class="actions">
      <button type="button" onclick="window.print()">Štampaj / sačuvaj PDF</button>
    </div>
    <div class="drawing">${svg}</div>
    <h2>Sažetak</h2>
    <ul>${summary}</ul>
    ${
      warnHtml
        ? `<h2>Majstorska provjera / upozorenja</h2><ul>${warnHtml}</ul>`
        : ''
    }
    <h2>Specifikacija materijala (čisto · otpad · nabavka)</h2>
    <table>
      <thead>
        <tr><th>Materijal</th><th>Jed.</th><th>Čisto</th><th>Otpad</th><th>Ukupno</th><th>Napomena</th></tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
    <h2>Krojna lista</h2>
    <table>
      <thead>
        <tr><th>Stavka</th><th>Dužina/vr.</th><th>Kom.</th><th>Šipka</th><th>Napomena</th></tr>
      </thead>
      <tbody>${cuts}</tbody>
    </table>
    ${
      packHtml
        ? `<h2>Plan rezanja šipki (1D FFD)</h2>${packHtml}`
        : ''
    }
    ${
      shopHtml
        ? `<h2>Kupovina po radnjama</h2>
      <table>
        <thead><tr><th>Grupa</th><th>Stavka</th><th>Količina</th><th>Napomena</th></tr></thead>
        <tbody>${shopHtml}</tbody>
      </table>`
        : ''
    }
    <p style="margin-top:16px;font-size:10px;color:#777">${esc(plan.scaleNote)} Proračun je deterministički.</p>
  </div>
  <script>
    window.addEventListener('load', function () {
      setTimeout(function () {
        try { window.focus(); window.print(); } catch (e) {}
      }, 350);
    });
  </script>
</body>
</html>`
}

export type PlanPdfResult = 'printed' | 'opened' | 'downloaded' | 'failed'

/**
 * PDF plan: otvara print dijalog (Sačuvaj kao PDF).
 * Ne koristi window.open(..., noopener) — to u Chromeu vraća null i tiho pada.
 */
export function openProjectPlanPdf(project: ProjectState, result: ModuleResult): PlanPdfResult {
  const html = buildPlanPrintHtml(project, result)
  const filename = `${sanitize(project.name)}-plan.html`

  try {
    const iframe = document.createElement('iframe')
    iframe.title = 'MajstorPlan PDF'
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

    const runPrint = () => {
      try {
        win.focus()
        win.print()
        cleanup()
      } catch {
        iframe.remove()
        downloadBlob(new Blob([html], { type: 'text/html;charset=utf-8' }), filename)
      }
    }

    // Ako load već prošao (srcdoc/write sinkrono), print nakon kratkog delay-a za layout SVG-a
    window.setTimeout(runPrint, 400)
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

/** Preuzmi printable HTML (rezerva / ručni print). */
export function downloadPlanPrintHtml(project: ProjectState, result: ModuleResult): void {
  const html = buildPlanPrintHtml(project, result)
  downloadBlob(new Blob([html], { type: 'text/html;charset=utf-8' }), `${sanitize(project.name)}-plan.html`)
}

export { renderPlanSvg, renderPlanSvgClean }
