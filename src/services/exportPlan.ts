import { buildProjectPlan } from '../plans/buildPlan'
import { renderPlanSvg, renderPlanSvgClean } from '../plans/renderSvg'
import type { ProjectPlan } from '../plans/types'
import { moduleLabel } from '../calculators'
import type { ModuleResult, ProjectState } from '../types/project'

function sanitize(name: string): string {
  return name.replace(/[^\w\-čćžšđČĆŽŠĐ ]+/gi, '').trim().replace(/\s+/g, '-') || 'projekat'
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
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
  const width = 1600 * scale
  const height = 1240 * scale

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

/** Kompletan PDF plan: nacrt sa kotama + specifikacija + krojna lista. */
export function openProjectPlanPdf(project: ProjectState, result: ModuleResult): void {
  const plan = buildProjectPlan(project, result)
  const svg = renderPlanSvgClean(plan)
  const w = window.open('', '_blank', 'noopener,noreferrer,width=1100,height=1200')
  if (!w) return

  const rows = plan.materials
    .map(
      (m) =>
        `<tr>
          <td>${esc(m.name)}</td>
          <td>${esc(m.unit)}</td>
          <td class="num">${m.cleanQty}</td>
          <td class="num">${m.wasteQty}</td>
          <td class="num"><strong>${m.totalQty}</strong></td>
          <td>${esc(m.note ?? '')}</td>
        </tr>`,
    )
    .join('')

  const cuts = plan.cutList
    .map(
      (c) =>
        `<tr>
          <td>${esc(c.label)}</td>
          <td class="num">${c.lengthCm}</td>
          <td class="num">${c.count}</td>
          <td class="num">${c.fromStockCm || '—'}</td>
          <td>${esc(c.note ?? '')}</td>
        </tr>`,
    )
    .join('')

  const summary = plan.summary.map((s) => `<li>${esc(s)}</li>`).join('')
  const date = new Date(plan.generatedAt).toLocaleString('bs-BA')

  w.document.write(`<!doctype html>
<html lang="bs">
<head>
  <meta charset="utf-8"/>
  <title>${esc(plan.projectName)} — plan projekta</title>
  <style>
    @page { size: A4; margin: 12mm; }
    body { font-family: "Segoe UI", system-ui, sans-serif; margin: 0; color: #1a1a1a; background: #fff; }
    .page { padding: 16px 20px 28px; }
    .brand { font-size: 11px; letter-spacing: 0.08em; text-transform: uppercase; color: #666; }
    h1 { font-size: 22px; margin: 4px 0 2px; }
    .meta { color: #555; font-size: 12px; margin-bottom: 12px; }
    .drawing { border: 1px solid #ccc; border-radius: 8px; overflow: hidden; background: #f4f6f7; }
    .drawing svg { width: 100%; height: auto; display: block; }
    h2 { font-size: 14px; margin: 22px 0 8px; border-bottom: 1px solid #ddd; padding-bottom: 4px; }
    table { width: 100%; border-collapse: collapse; font-size: 11px; }
    th, td { border: 1px solid #ccc; padding: 5px 6px; text-align: left; vertical-align: top; }
    th { background: #f0f0f0; }
    .num { text-align: right; font-variant-numeric: tabular-nums; }
    ul { margin: 0; padding-left: 18px; font-size: 12px; }
    .actions { margin: 12px 0; }
    button { padding: 8px 14px; cursor: pointer; }
    @media print { .actions { display: none; } body { background: #fff; } }
  </style>
</head>
<body>
  <div class="page">
    <div class="brand">MajstorPlan 3D — plan projekta sa dimenzijama</div>
    <h1>${esc(plan.projectName)}</h1>
    <div class="meta">${esc(moduleLabel(project.moduleId))} · ${esc(date)}</div>
    <div class="actions"><button onclick="window.print()">Štampaj / sačuvaj PDF</button></div>
    <div class="drawing">${svg}</div>
    <h2>Sažetak</h2>
    <ul>${summary}</ul>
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
    <p style="margin-top:16px;font-size:10px;color:#777">${esc(plan.scaleNote)} Proračun je deterministički.</p>
  </div>
</body>
</html>`)
  w.document.close()
}

function esc(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

export { renderPlanSvg, renderPlanSvgClean }
