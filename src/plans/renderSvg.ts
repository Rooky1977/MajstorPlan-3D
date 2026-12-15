import type { PlanDimension, PlanShape, PlanView, ProjectPlan } from './types'

function esc(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function formatCm(v: number): string {
  const r = Math.round(v * 10) / 10
  return Number.isInteger(r) ? `${r}` : r.toFixed(1)
}

/** Skala: cm → px (prilagodi da stane u viewport). */
export function viewScale(view: PlanView, maxW: number, maxH: number): number {
  const pad = 90
  const sx = (maxW - pad * 2) / Math.max(1, view.contentWidthCm)
  const sy = (maxH - pad * 2) / Math.max(1, view.contentHeightCm)
  return Math.min(sx, sy, 4)
}

function renderShape(s: PlanShape): string {
  if (s.kind === 'rect') {
    const stroke = s.stroke === 'none' ? 'none' : s.stroke
    return `<rect id="${esc(s.id)}" x="${s.x}" y="${s.y}" width="${s.w}" height="${s.h}" fill="${s.fill}" stroke="${stroke}" stroke-width="${s.strokeWidth ?? 1}"/>`
  }
  if (s.kind === 'line') {
    return `<line id="${esc(s.id)}" x1="${s.x1}" y1="${s.y1}" x2="${s.x2}" y2="${s.y2}" stroke="${s.stroke}" stroke-width="${s.strokeWidth ?? 1.5}" ${s.dash ? `stroke-dasharray="${s.dash}"` : ''}/>`
  }
  const pts = s.points.map((p) => `${p.x},${p.y}`).join(' ')
  return `<polygon id="${esc(s.id)}" points="${pts}" fill="${s.fill}" stroke="${s.stroke}" stroke-width="${s.strokeWidth ?? 1}"/>`
}

function renderDimension(d: PlanDimension): string {
  const ext = 6
  const label = d.label ? `${esc(d.label)} ${formatCm(d.valueCm)}` : formatCm(d.valueCm)
  if (d.orientation === 'h') {
    const y = d.y1 + d.offset
    const midX = (d.x1 + d.x2) / 2
    return `
      <g class="dim" id="${esc(d.id)}">
        <line x1="${d.x1}" y1="${d.y1}" x2="${d.x1}" y2="${y}" stroke="#2a4a55" stroke-width="0.6"/>
        <line x1="${d.x2}" y1="${d.y2}" x2="${d.x2}" y2="${y}" stroke="#2a4a55" stroke-width="0.6"/>
        <line x1="${d.x1}" y1="${y}" x2="${d.x2}" y2="${y}" stroke="#1b2a33" stroke-width="1"/>
        <line x1="${d.x1}" y1="${y - ext / 2}" x2="${d.x1}" y2="${y + ext / 2}" stroke="#1b2a33" stroke-width="1"/>
        <line x1="${d.x2}" y1="${y - ext / 2}" x2="${d.x2}" y2="${y + ext / 2}" stroke="#1b2a33" stroke-width="1"/>
        <text x="${midX}" y="${y - 3}" text-anchor="middle" font-size="9" font-family="DM Sans, Segoe UI, sans-serif" fill="#1b2a33">${label}</text>
      </g>`
  }
  const x = d.x1 + d.offset
  const midY = (d.y1 + d.y2) / 2
  // Tekst ostaje horizontalan (ne rotira se preko kotne linije)
  const labelX = x + (d.offset >= 0 ? 10 : -10)
  return `
    <g class="dim" id="${esc(d.id)}">
      <line x1="${d.x1}" y1="${d.y1}" x2="${x}" y2="${d.y1}" stroke="#2a4a55" stroke-width="0.6"/>
      <line x1="${d.x2}" y1="${d.y2}" x2="${x}" y2="${d.y2}" stroke="#2a4a55" stroke-width="0.6"/>
      <line x1="${x}" y1="${d.y1}" x2="${x}" y2="${d.y2}" stroke="#1b2a33" stroke-width="1"/>
      <line x1="${x - ext / 2}" y1="${d.y1}" x2="${x + ext / 2}" y2="${d.y1}" stroke="#1b2a33" stroke-width="1"/>
      <line x1="${x - ext / 2}" y1="${d.y2}" x2="${x + ext / 2}" y2="${d.y2}" stroke="#1b2a33" stroke-width="1"/>
      <text x="${labelX}" y="${midY + 3}" text-anchor="${d.offset >= 0 ? 'start' : 'end'}" font-size="9" font-family="Segoe UI, sans-serif" fill="#1b2a33">${label}</text>
    </g>`
}

function renderView(view: PlanView, originX: number, originY: number, scale: number): string {
  const pad = 70
  const gw = view.contentWidthCm * scale + pad * 2
  const gh = view.contentHeightCm * scale + pad * 2
  // Y je naviše u građevinskim nacrtima: invertujemo — y=0 na dnu sadržaja
  const tx = originX + pad
  const ty = originY + pad + view.contentHeightCm * scale

  const shapes = view.shapes
    .map((s) => {
      if (s.kind === 'rect') {
        return renderShape({
          ...s,
          x: s.x * scale,
          y: -(s.y + s.h) * scale,
          w: s.w * scale,
          h: s.h * scale,
        })
      }
      if (s.kind === 'line') {
        return renderShape({
          ...s,
          x1: s.x1 * scale,
          y1: -s.y1 * scale,
          x2: s.x2 * scale,
          y2: -s.y2 * scale,
        })
      }
      return renderShape({
        ...s,
        points: s.points.map((p) => ({ x: p.x * scale, y: -p.y * scale })),
      })
    })
    .join('\n')

  const dims = view.dimensions
    .map((d) =>
      renderDimension({
        ...d,
        x1: d.x1 * scale,
        y1: -d.y1 * scale,
        x2: d.x2 * scale,
        y2: -d.y2 * scale,
        // offset iz buildPlan je u cm-prostoru nacrta
        offset: -d.offset * scale,
      }),
    )
    .join('\n')

  return `
  <g transform="translate(${originX}, ${originY})">
    <rect x="0" y="0" width="${gw}" height="${gh}" fill="#f7f5f0" stroke="#c9d2d7" rx="8"/>
    <text x="16" y="22" font-size="13" font-weight="600" font-family="Space Grotesk, DM Sans, sans-serif" fill="#1b2a33">${esc(view.title)}</text>
    <g transform="translate(${tx - originX}, ${ty - originY})">
      ${shapes}
      ${dims}
    </g>
  </g>`
}

export function renderPlanSvg(plan: ProjectPlan, options?: { width?: number; height?: number }): string {
  const pageW = options?.width ?? 1400
  const pageH = options?.height ?? 1000
  const headerH = 88
  const gap = 24
  const cols = plan.views.length > 1 ? 2 : 1
  const cellW = (pageW - gap * (cols + 1)) / cols
  const rows = Math.ceil(plan.views.length / cols)
  const cellH = (pageH - headerH - gap * (rows + 1) - 120) / Math.max(1, rows)

  const viewsMarkup = plan.views
    .map((view, i) => {
      const col = i % cols
      const row = Math.floor(i / cols)
      const x = gap + col * (cellW + gap)
      const y = headerH + gap + row * (cellH + gap)
      const scale = viewScale(view, cellW, cellH)
      return renderView(view, x, y, scale)
    })
    .join('\n')

  const summary = plan.summary.map((s) => `<li>${esc(s)}</li>`).join('')
  const matPreview = plan.materials
    .slice(0, 6)
    .map(
      (m) =>
        `<tr><td>${esc(m.name)}</td><td>${m.cleanQty}</td><td>${m.wasteQty}</td><td><strong>${m.totalQty}</strong> ${esc(m.unit)}</td></tr>`,
    )
    .join('')

  const date = new Date(plan.generatedAt).toLocaleString('bs-BA')

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${pageW}" height="${pageH}" viewBox="0 0 ${pageW} ${pageH}">
  <defs>
    <style>
      text { font-family: "DM Sans", "Segoe UI", sans-serif; }
    </style>
  </defs>
  <rect width="100%" height="100%" fill="#eef2f4"/>
  <rect x="0" y="0" width="${pageW}" height="${headerH}" fill="#1b2a33"/>
  <text x="28" y="34" fill="#e8a04a" font-size="14" font-family="Space Grotesk, sans-serif" letter-spacing="1">MAJSTORPLAN 3D — PLAN PROJEKTA</text>
  <text x="28" y="58" fill="#e8eef1" font-size="22" font-weight="700" font-family="Space Grotesk, sans-serif">${esc(plan.projectName)}</text>
  <text x="28" y="78" fill="#9ab0ba" font-size="12">${esc(plan.moduleLabel)} · ${esc(date)}</text>
  <text x="${pageW - 28}" y="48" text-anchor="end" fill="#7eb8c9" font-size="11">${esc(plan.scaleNote)}</text>

  ${viewsMarkup}

  <g transform="translate(${gap}, ${pageH - 110})">
    <rect width="${pageW - gap * 2}" height="95" fill="#fff" stroke="#c9d2d7" rx="8"/>
    <text x="16" y="22" font-size="12" font-weight="600" fill="#1b2a33">Sažetak i materijal (čisto / otpad / ukupno)</text>
    <foreignObject x="16" y="30" width="${(pageW - gap * 2) * 0.42}" height="55">
      <div xmlns="http://www.w3.org/1999/xhtml" style="font:11px DM Sans,sans-serif;color:#334">
        <ul style="margin:0;padding-left:16px">${summary}</ul>
      </div>
    </foreignObject>
    <foreignObject x="${(pageW - gap * 2) * 0.45}" y="28" width="${(pageW - gap * 2) * 0.52}" height="60">
      <div xmlns="http://www.w3.org/1999/xhtml">
        <table style="width:100%;border-collapse:collapse;font:10px DM Sans,sans-serif;color:#223">
          <thead><tr><th align="left">Stavka</th><th>Čisto</th><th>Otpad</th><th>Ukupno</th></tr></thead>
          <tbody>${matPreview}</tbody>
        </table>
      </div>
    </foreignObject>
  </g>
</svg>`
}

/** Samo vektorski nacrt (bez HTML foreignObject) — čistiji SVG za CAD/print. */
export function renderPlanSvgClean(plan: ProjectPlan): string {
  const pageW = 1400
  const pageH = 900
  const headerH = 72
  const gap = 24
  const cols = plan.views.length > 1 ? 2 : 1
  const cellW = (pageW - gap * (cols + 1)) / cols
  const rows = Math.ceil(plan.views.length / cols)
  const cellH = (pageH - headerH - gap * (rows + 1)) / Math.max(1, rows)

  const viewsMarkup = plan.views
    .map((view, i) => {
      const col = i % cols
      const row = Math.floor(i / cols)
      const x = gap + col * (cellW + gap)
      const y = headerH + gap + row * (cellH + gap)
      const scale = viewScale(view, cellW, cellH)
      return renderView(view, x, y, scale)
    })
    .join('\n')

  const date = new Date(plan.generatedAt).toLocaleString('bs-BA')

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${pageW}" height="${pageH}" viewBox="0 0 ${pageW} ${pageH}">
  <rect width="100%" height="100%" fill="#f4f6f7"/>
  <rect x="0" y="0" width="${pageW}" height="${headerH}" fill="#1b2a33"/>
  <text x="28" y="30" fill="#e8a04a" font-size="13" font-family="Segoe UI, sans-serif">MAJSTORPLAN 3D — TEHNIČKI NACRT</text>
  <text x="28" y="54" fill="#ffffff" font-size="20" font-weight="700" font-family="Segoe UI, sans-serif">${esc(plan.projectName)}</text>
  <text x="${pageW - 28}" y="42" text-anchor="end" fill="#9ab0ba" font-size="12">${esc(plan.moduleLabel)} · ${esc(date)} · kote u cm</text>
  ${viewsMarkup}
</svg>`
}
