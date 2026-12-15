import type { PlanDimension, PlanRect, PlanShape, PlanView, ProjectPlan } from './types'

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
  const pad = 132
  const sx = (maxW - pad * 2) / Math.max(1, view.contentWidthCm)
  const sy = (maxH - pad * 2) / Math.max(1, view.contentHeightCm)
  return Math.min(sx, sy, 5)
}

function hatchAttr(s: PlanRect): string {
  if (s.hatch === 'concrete') return 'fill="url(#hatch-concrete)"'
  if (s.hatch === 'steel') return 'fill="url(#hatch-steel)"'
  return `fill="${s.fill}"`
}

function renderShape(s: PlanShape): string {
  if (s.kind === 'rect') {
    const stroke = s.stroke === 'none' ? 'none' : s.stroke
    return `<rect id="${esc(s.id)}" x="${s.x}" y="${s.y}" width="${s.w}" height="${s.h}" ${hatchAttr(s)} stroke="${stroke}" stroke-width="${s.strokeWidth ?? 1.2}"/>`
  }
  if (s.kind === 'line') {
    const marker = s.arrow ? ' marker-end="url(#arrow-end)"' : ''
    return `<line id="${esc(s.id)}" x1="${s.x1}" y1="${s.y1}" x2="${s.x2}" y2="${s.y2}" stroke="${s.stroke}" stroke-width="${s.strokeWidth ?? 1.5}"${marker} ${s.dash ? `stroke-dasharray="${s.dash}"` : ''}/>`
  }
  if (s.kind === 'circle') {
    return `<circle id="${esc(s.id)}" cx="${s.cx}" cy="${s.cy}" r="${s.r}" fill="${s.fill}" stroke="${s.stroke}" stroke-width="${s.strokeWidth ?? 1.2}"/>`
  }
  if (s.kind === 'text') {
    const anchor = s.anchor ?? 'start'
    return `<text id="${esc(s.id)}" x="${s.x}" y="${s.y}" text-anchor="${anchor}" font-size="${s.size ?? 11}" font-family="IBM Plex Sans, Segoe UI, sans-serif" fill="#111">${esc(s.text)}</text>`
  }
  const pts = s.points.map((p) => `${p.x},${p.y}`).join(' ')
  return `<polygon id="${esc(s.id)}" points="${pts}" fill="${s.fill}" stroke="${s.stroke}" stroke-width="${s.strokeWidth ?? 1}"/>`
}

/** Kota sa strelicama / graničnicima — katalog stil. */
function renderDimension(d: PlanDimension): string {
  const tick = 5
  const label = d.label ? `${esc(d.label)} ${formatCm(d.valueCm)}` : `${formatCm(d.valueCm)}`
  const labelW = Math.max(36, label.length * 6.6)
  if (d.orientation === 'h') {
    const y = d.y1 + d.offset
    const left = Math.min(d.x1, d.x2)
    const right = Math.max(d.x1, d.x2)
    const span = right - left
    const cramped = span < labelW + 6
    const textX = cramped ? left - 6 : (left + right) / 2
    const anchor = cramped ? 'end' : 'middle'
    const plateX = cramped ? textX - labelW : textX - labelW / 2
    return `
      <g class="dim" id="${esc(d.id)}">
        <line x1="${d.x1}" y1="${d.y1}" x2="${d.x1}" y2="${y}" stroke="#111" stroke-width="0.55"/>
        <line x1="${d.x2}" y1="${d.y2}" x2="${d.x2}" y2="${y}" stroke="#111" stroke-width="0.55"/>
        <line x1="${left}" y1="${y}" x2="${right}" y2="${y}" stroke="#111" stroke-width="1.05" marker-start="url(#arrow-start)" marker-end="url(#arrow-end)"/>
        <line x1="${left}" y1="${y - tick}" x2="${left}" y2="${y + tick}" stroke="#111" stroke-width="1.1"/>
        <line x1="${right}" y1="${y - tick}" x2="${right}" y2="${y + tick}" stroke="#111" stroke-width="1.1"/>
        <rect x="${plateX}" y="${y - 14}" width="${labelW}" height="12" fill="#fff"/>
        <text x="${textX}" y="${y - 4}" text-anchor="${anchor}" font-size="11" font-family="IBM Plex Sans, Segoe UI, sans-serif" fill="#111">${label}</text>
      </g>`
  }
  const x = d.x1 + d.offset
  const midY = (d.y1 + d.y2) / 2
  const top = Math.min(d.y1, d.y2)
  const bottom = Math.max(d.y1, d.y2)
  // Lijeve V-kote: tekst prema geometriji (unutra), da se ne siječe na rubu okvira
  const labelTowardBody = d.offset < 0
  const labelX = x + (labelTowardBody ? 10 : 12)
  const anchor = labelTowardBody || d.offset >= 0 ? 'start' : 'end'
  const plateX = anchor === 'start' ? labelX - 2 : labelX - labelW + 2
  return `
    <g class="dim" id="${esc(d.id)}">
      <line x1="${d.x1}" y1="${d.y1}" x2="${x}" y2="${d.y1}" stroke="#111" stroke-width="0.55"/>
      <line x1="${d.x2}" y1="${d.y2}" x2="${x}" y2="${d.y2}" stroke="#111" stroke-width="0.55"/>
      <line x1="${x}" y1="${top}" x2="${x}" y2="${bottom}" stroke="#111" stroke-width="1.05" marker-start="url(#arrow-start)" marker-end="url(#arrow-end)"/>
      <line x1="${x - tick}" y1="${top}" x2="${x + tick}" y2="${top}" stroke="#111" stroke-width="1.1"/>
      <line x1="${x - tick}" y1="${bottom}" x2="${x + tick}" y2="${bottom}" stroke="#111" stroke-width="1.1"/>
      <rect x="${plateX}" y="${midY - 8}" width="${labelW}" height="13" fill="#fff"/>
      <text x="${labelX}" y="${midY + 3}" text-anchor="${anchor}" font-size="11" font-family="IBM Plex Sans, Segoe UI, sans-serif" fill="#111">${label}</text>
    </g>`
}

function renderView(view: PlanView, originX: number, originY: number, scale: number): string {
  const pad = 124
  const gw = view.contentWidthCm * scale + pad * 2
  const gh = view.contentHeightCm * scale + pad * 2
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
      if (s.kind === 'circle') {
        return renderShape({
          ...s,
          cx: s.cx * scale,
          cy: -s.cy * scale,
          r: s.r * scale,
        })
      }
      if (s.kind === 'text') {
        return renderShape({
          ...s,
          x: s.x * scale,
          y: -s.y * scale,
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
        // Y ide naopako u SVG-u → okreni samo vertikalni offset (H kote).
        // X ostaje isti → V kote zadržavaju znak offseta (lijevo/desno).
        offset: (d.orientation === 'h' ? -d.offset : d.offset) * scale,
      }),
    )
    .join('\n')

  return `
  <g transform="translate(${originX}, ${originY})">
    <rect x="0" y="0" width="${gw}" height="${gh}" fill="#ffffff" stroke="#111" stroke-width="1.25"/>
    <line x1="0" y1="26" x2="${gw}" y2="26" stroke="#111" stroke-width="0.7"/>
    <text x="12" y="18" font-size="11" font-weight="700" font-family="IBM Plex Sans, Segoe UI, sans-serif" fill="#111" letter-spacing="0.04em">${esc(view.title.toUpperCase())}</text>
    <g transform="translate(${tx - originX}, ${ty - originY})">
      ${shapes}
      ${dims}
    </g>
  </g>`
}

function defsBlock(): string {
  return `
  <defs>
    <marker id="arrow-end" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
      <path d="M0,0 L7,3.5 L0,7 Z" fill="#111"/>
    </marker>
    <marker id="arrow-start" markerWidth="7" markerHeight="7" refX="1" refY="3.5" orient="auto">
      <path d="M7,0 L0,3.5 L7,7 Z" fill="#111"/>
    </marker>
    <pattern id="hatch-concrete" patternUnits="userSpaceOnUse" width="8" height="8" patternTransform="rotate(45)">
      <rect width="8" height="8" fill="#fff"/>
      <line x1="0" y1="0" x2="0" y2="8" stroke="#111" stroke-width="1"/>
    </pattern>
    <pattern id="hatch-steel" patternUnits="userSpaceOnUse" width="6" height="6" patternTransform="rotate(-45)">
      <rect width="6" height="6" fill="#fff"/>
      <line x1="0" y1="0" x2="0" y2="6" stroke="#333" stroke-width="0.7"/>
    </pattern>
    <style>
      text { font-family: "IBM Plex Sans", "Segoe UI", sans-serif; }
    </style>
  </defs>`
}

function titleBlock(plan: ProjectPlan, pageW: number, headerH: number): string {
  const date = new Date(plan.generatedAt).toLocaleString('bs-BA')
  return `
  <rect x="0" y="0" width="${pageW}" height="${headerH}" fill="#ffffff" stroke="#111" stroke-width="1.5"/>
  <line x1="0" y1="${headerH}" x2="${pageW}" y2="${headerH}" stroke="#111" stroke-width="2"/>
  <text x="24" y="22" fill="#111" font-size="11" font-weight="700" letter-spacing="0.12em">MAJSTORPLAN 3D — TEHNIČKI KATALOG / NACRT</text>
  <text x="24" y="48" fill="#111" font-size="22" font-weight="700">${esc(plan.projectName)}</text>
  <text x="24" y="68" fill="#333" font-size="12">${esc(plan.moduleLabel)} · ${esc(date)}</text>
  <text x="${pageW - 24}" y="36" text-anchor="end" fill="#111" font-size="11" font-weight="600">${esc(plan.scaleNote)}</text>
  <text x="${pageW - 24}" y="56" text-anchor="end" fill="#444" font-size="10">List 1 · crno-bijeli tehnički izlaz</text>`
}

function fmtQty(n: number): string {
  const r = Math.round(n * 100) / 100
  return Number.isInteger(r) ? String(r) : r.toFixed(2)
}

function specTableSvg(
  plan: ProjectPlan,
  x: number,
  y: number,
  w: number,
  h: number,
): string {
  const mats = plan.materials.slice(0, 7)
  const cuts = plan.cutList.slice(0, 6)
  const titleH = 22
  const headH = 18
  const rowH = 16
  const specH = titleH + headH + mats.length * rowH + 8
  const colClean = x + w * 0.62
  const colWaste = x + w * 0.76
  const colTotal = x + w - 10
  let body = ''
  mats.forEach((m, i) => {
    const yy = y + titleH + headH + i * rowH
    const bg = i % 2 === 0 ? '#f7f7f7' : '#ffffff'
    body += `<rect x="${x + 1}" y="${yy}" width="${w - 2}" height="${rowH}" fill="${bg}"/>
      <text x="${x + 10}" y="${yy + 12}" font-size="9.5" fill="#111">${esc(m.name.slice(0, 52))}</text>
      <text x="${colClean}" y="${yy + 12}" font-size="9.5" fill="#111" text-anchor="end">${fmtQty(m.cleanQty)}</text>
      <text x="${colWaste}" y="${yy + 12}" font-size="9.5" fill="#111" text-anchor="end">${fmtQty(m.wasteQty)}</text>
      <text x="${colTotal}" y="${yy + 12}" font-size="9.5" font-weight="700" fill="#111" text-anchor="end">${fmtQty(m.totalQty)} ${esc(m.unit)}</text>`
  })

  const cutY = y + specH + 6
  const cutLen = x + w * 0.72
  const cutCount = x + w - 10
  let cutBody = ''
  cuts.forEach((c, i) => {
    const yy = cutY + titleH + headH + i * rowH
    const bg = i % 2 === 0 ? '#f7f7f7' : '#ffffff'
    cutBody += `<rect x="${x + 1}" y="${yy}" width="${w - 2}" height="${rowH}" fill="${bg}"/>
      <text x="${x + 10}" y="${yy + 12}" font-size="9.5" fill="#111">${esc(c.label.slice(0, 52))}</text>
      <text x="${cutLen}" y="${yy + 12}" font-size="9.5" fill="#111" text-anchor="end">${fmtQty(c.lengthCm)} cm</text>
      <text x="${cutCount}" y="${yy + 12}" font-size="9.5" font-weight="700" fill="#111" text-anchor="end">${c.count} kom</text>`
  })

  return `
  <g>
    <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#fff" stroke="#111" stroke-width="1.2"/>
    <text x="${x + 10}" y="${y + 16}" font-size="12" font-weight="700" fill="#111">Specifikacija — čisto, otpad i nabavka (ukupno zaokruženo na komad)</text>
    <rect x="${x + 1}" y="${y + titleH}" width="${w - 2}" height="${headH}" fill="#eee" stroke="#111" stroke-width="0.6"/>
    <text x="${x + 10}" y="${y + titleH + 13}" font-size="10" font-weight="700" fill="#111">Profil / stavka</text>
    <text x="${colClean}" y="${y + titleH + 13}" font-size="10" font-weight="700" fill="#111" text-anchor="end">Čisto</text>
    <text x="${colWaste}" y="${y + titleH + 13}" font-size="10" font-weight="700" fill="#111" text-anchor="end">Otpad</text>
    <text x="${colTotal}" y="${y + titleH + 13}" font-size="10" font-weight="700" fill="#111" text-anchor="end">Ukupno</text>
    ${body}
    <text x="${x + 10}" y="${cutY + 16}" font-size="12" font-weight="700" fill="#111">Krojna lista</text>
    <rect x="${x + 1}" y="${cutY + titleH}" width="${w - 2}" height="${headH}" fill="#eee" stroke="#111" stroke-width="0.6"/>
    <text x="${x + 10}" y="${cutY + titleH + 13}" font-size="10" font-weight="700" fill="#111">Stavka / profil</text>
    <text x="${cutLen}" y="${cutY + titleH + 13}" font-size="10" font-weight="700" fill="#111" text-anchor="end">Dužina</text>
    <text x="${cutCount}" y="${cutY + titleH + 13}" font-size="10" font-weight="700" fill="#111" text-anchor="end">Kom.</text>
    ${cutBody}
  </g>`
}

export function renderPlanSvg(plan: ProjectPlan, options?: { width?: number; height?: number }): string {
  return renderCatalogSvg(plan, options?.width ?? 1600, options?.height ?? 1200, true)
}

/** Samo vektorski nacrt — čistiji SVG za CAD/print/PNG. */
export function renderPlanSvgClean(plan: ProjectPlan): string {
  return renderCatalogSvg(plan, 1600, 1240, true)
}

function renderCatalogSvg(
  plan: ProjectPlan,
  pageW: number,
  pageH: number,
  withSpec: boolean,
): string {
  const headerH = 80
  const gap = 18
  const footerH = withSpec ? 320 : 24
  const cols = plan.views.length >= 3 ? 2 : plan.views.length > 1 ? 2 : 1
  const cellW = (pageW - gap * (cols + 1)) / cols
  const rows = Math.ceil(plan.views.length / cols)
  const cellH = (pageH - headerH - footerH - gap * (rows + 1)) / Math.max(1, rows)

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

  const spec = withSpec
    ? specTableSvg(plan, gap, pageH - footerH + 8, pageW - gap * 2, footerH - 20)
    : ''

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${pageW}" height="${pageH}" viewBox="0 0 ${pageW} ${pageH}">
  ${defsBlock()}
  <rect width="100%" height="100%" fill="#f5f5f5"/>
  ${titleBlock(plan, pageW, headerH)}
  ${viewsMarkup}
  ${spec}
</svg>`
}
