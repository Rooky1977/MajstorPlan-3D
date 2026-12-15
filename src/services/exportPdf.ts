import { moduleLabel } from '../calculators'
import type { ModuleResult, ProjectState } from '../types/project'

/** Print/PDF layout — koristi window.print (bez vanjskog PDF API-ja). */
export function openPrintLayout(project: ProjectState, result: ModuleResult): void {
  const w = window.open('', '_blank', 'noopener,noreferrer,width=900,height=1000')
  if (!w) return

  const rows = result.materials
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

  const cuts = result.cutList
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

  const summary = result.summary.map((s) => `<li>${esc(s)}</li>`).join('')

  w.document.write(`<!doctype html>
<html lang="bs">
<head>
  <meta charset="utf-8"/>
  <title>${esc(project.name)} — tehnički list</title>
  <style>
    :root { color-scheme: light; }
    body { font-family: "Segoe UI", system-ui, sans-serif; margin: 32px; color: #1a1a1a; }
    h1 { font-size: 22px; margin: 0 0 4px; }
    h2 { font-size: 15px; margin: 28px 0 10px; border-bottom: 1px solid #ccc; padding-bottom: 4px; }
    .meta { color: #555; font-size: 13px; margin-bottom: 20px; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th, td { border: 1px solid #ccc; padding: 6px 8px; text-align: left; vertical-align: top; }
    th { background: #f3f3f3; }
    .num { text-align: right; font-variant-numeric: tabular-nums; }
    ul { margin: 0; padding-left: 18px; font-size: 13px; }
    .brand { font-size: 12px; letter-spacing: 0.04em; text-transform: uppercase; color: #666; margin-bottom: 8px; }
    @media print { body { margin: 12mm; } button { display: none; } }
  </style>
</head>
<body>
  <div class="brand">MajstorPlan 3D — tehnički list</div>
  <h1>${esc(project.name)}</h1>
  <div class="meta">
    Modul: ${esc(moduleLabel(project.moduleId))} · Ažurirano: ${esc(project.updatedAt)}
  </div>
  <h2>Sažetak</h2>
  <ul>${summary}</ul>
  <h2>Specifikacija materijala</h2>
  <table>
    <thead>
      <tr>
        <th>Materijal</th><th>Jed.</th><th>Čisto</th><th>Otpad</th><th>Ukupno</th><th>Napomena</th>
      </tr>
    </thead>
    <tbody>${rows}</tbody>
  </table>
  <h2>Krojna lista / tehnički sažetak</h2>
  <table>
    <thead>
      <tr>
        <th>Stavka</th><th>Dužina / vr.</th><th>Kom.</th><th>Šipka</th><th>Napomena</th>
      </tr>
    </thead>
    <tbody>${cuts}</tbody>
  </table>
  <p style="margin-top:24px;font-size:11px;color:#777">
    Proračun je deterministički (bez AI). Otpad/rezerva uračunati prema unosu korisnika.
  </p>
  <button onclick="window.print()" style="margin-top:16px;padding:8px 14px">Štampaj / PDF</button>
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
