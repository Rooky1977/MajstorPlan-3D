import type { PlanDimension, PlanRect, PlanShape, PlanView, ProjectPlan } from './types'

function esc(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

/** Prikaz cm na nacrtu — decimalni zarez (lokalni BS/HR/SR stil). */
export function formatCm(v: number): string {
  const r = Math.round(v * 10) / 10
  if (!Number.isFinite(r)) return '0'
  return Number.isInteger(r) ? `${r}` : r.toFixed(1).replace('.', ',')
}

/**
 * Fit-to-box: maksimalno popuni okvir uz sigurnosnu marginu (kote/trase unutra).
 * NAPOMENA: clipPath i transform NE smiju biti na istom <g>.
 */
/** Sigurnosna margina 24–32 px oko geometrije + kota. */
const VIEW_FRAME_PAD = 30
const VIEW_TITLE_H = 26
const VIEW_SCALE_CAP = 10
/** Sigurnosna margina — max okvir bez izlaska (kote + tekst + legenda). */
const VIEW_FIT = 0.94

function expandBoundsFromShape(
  s: PlanShape,
  box: { minX: number; minY: number; maxX: number; maxY: number },
): void {
  if (s.kind === 'rect') {
    box.minX = Math.min(box.minX, s.x)
    box.minY = Math.min(box.minY, s.y)
    box.maxX = Math.max(box.maxX, s.x + s.w)
    box.maxY = Math.max(box.maxY, s.y + s.h)
  } else if (s.kind === 'line') {
    box.minX = Math.min(box.minX, s.x1, s.x2)
    box.minY = Math.min(box.minY, s.y1, s.y2)
    box.maxX = Math.max(box.maxX, s.x1, s.x2)
    box.maxY = Math.max(box.maxY, s.y1, s.y2)
  } else if (s.kind === 'circle') {
    box.minX = Math.min(box.minX, s.cx - s.r)
    box.minY = Math.min(box.minY, s.cy - s.r)
    box.maxX = Math.max(box.maxX, s.cx + s.r)
    box.maxY = Math.max(box.maxY, s.cy + s.r)
  } else if (s.kind === 'text') {
    const lines = (s.text ?? '').split('\n')
    const longest = lines.reduce((a, b) => (b.length > a.length ? b : a), '')
    const tw = Math.min(160, Math.max(24, longest.length * 5.5))
    const ax = s.anchor === 'middle' ? tw / 2 : s.anchor === 'end' ? tw : 0
    const lineH = (s.size ?? 11) * 1.25
    box.minX = Math.min(box.minX, s.x - ax)
    box.minY = Math.min(box.minY, s.y - 12)
    box.maxX = Math.max(box.maxX, s.x + (s.anchor === 'end' ? 0 : s.anchor === 'middle' ? tw / 2 : tw))
    box.maxY = Math.max(box.maxY, s.y + Math.max(4, (lines.length - 1) * lineH + 4))
  } else if (s.kind === 'poly' || s.kind === 'polyline') {
    for (const p of s.points) {
      box.minX = Math.min(box.minX, p.x)
      box.minY = Math.min(box.minY, p.y)
      box.maxX = Math.max(box.maxX, p.x)
      box.maxY = Math.max(box.maxY, p.y)
    }
  }
}

/**
 * Proširene granice (cm) — geometrija + kote + tekst.
 * Nakon sanitize/fitViewContentBox content box već pokriva bbox; ovdje
 * osiguravamo da skala nikad ne podreže ostatak (bez umjetnog CAP bleed-a).
 */
export function viewPaintSize(view: PlanView): { w: number; h: number } {
  const box = {
    minX: 0,
    minY: 0,
    maxX: Math.max(1, view.contentWidthCm),
    maxY: Math.max(1, view.contentHeightCm),
  }
  for (const s of view.shapes) expandBoundsFromShape(s, box)
  for (const d of view.dimensions) {
    if (d.orientation === 'h') {
      box.minX = Math.min(box.minX, d.x1, d.x2)
      box.maxX = Math.max(box.maxX, d.x1, d.x2)
      const yLine = d.y1 + d.offset
      box.minY = Math.min(box.minY, d.y1, d.y2, yLine - 16)
      box.maxY = Math.max(box.maxY, d.y1, d.y2, yLine + 10)
    } else {
      box.minY = Math.min(box.minY, d.y1, d.y2)
      box.maxY = Math.max(box.maxY, d.y1, d.y2)
      const xLine = d.x1 + d.offset
      box.minX = Math.min(box.minX, d.x1, d.x2, xLine - 8)
      box.maxX = Math.max(box.maxX, d.x1, d.x2, xLine + 72)
    }
  }
  return {
    w: Math.max(view.contentWidthCm, box.maxX - Math.min(0, box.minX) + 4),
    h: Math.max(view.contentHeightCm, box.maxY - Math.min(0, box.minY) + 4),
  }
}

/** Fit-to-box skala: cm → px (sigurnosna margina, bez izlaska). */
export function viewScale(view: PlanView, maxW: number, maxH: number): number {
  const paint = viewPaintSize(view)
  const sx = (maxW - VIEW_FRAME_PAD * 2) / Math.max(1, paint.w)
  const sy = (maxH - VIEW_TITLE_H - VIEW_FRAME_PAD * 2) / Math.max(1, paint.h)
  return Math.min(sx, sy, VIEW_SCALE_CAP) * VIEW_FIT
}

/** Visina pojasa da nacrt iskoristi širinu okvira (fit-to-box). */
export function fittedBandHeight(
  view: PlanView,
  boxW: number,
  minH = 480,
  maxH = 880,
): number {
  const paint = viewPaintSize(view)
  const usableW = Math.max(80, boxW - VIEW_FRAME_PAD * 2)
  const scaleByW = (usableW / Math.max(1, paint.w)) * VIEW_FIT
  const needed = paint.h * scaleByW + VIEW_TITLE_H + VIEW_FRAME_PAD * 2.2
  return Math.round(Math.min(maxH, Math.max(minH, needed)))
}

/** Primarni = tlocrt/prednji; sekundarni = presjek/hidro/visine — svi moduli. */
export function pickHeroViews(plan: ProjectPlan): {
  primary: PlanView | undefined
  secondary: PlanView | undefined
} {
  const byId = (id: string) => plan.views.find((v) => v.id === id)
  const primary =
    byId('bath-plan') ??
    byId('elec-plan') ??
    byId('plan') ??
    byId('front') ??
    byId('top') ??
    byId('elevation') ??
    plan.views[0]

  const secondaryPool = [
    byId('bath-elev'),
    byId('elec-elev'),
    byId('foundation'),
    byId('side'),
    byId('elevation'),
    byId('top'),
    byId('drywall'),
    byId('bath-mep'),
    byId('elec-circuits'),
  ].filter((v): v is PlanView => v != null && v.id !== primary?.id)

  return { primary, secondary: secondaryPool[0] }
}

function hatchAttr(s: PlanRect): string {
  if (s.hatch === 'concrete') return 'fill="url(#hatch-concrete)"'
  if (s.hatch === 'steel') return 'fill="url(#hatch-steel)"'
  if (s.hatch === 'soil') return 'fill="url(#hatch-soil)"'
  if (s.fill === 'none' || s.stroke === 'none') {
    return s.fill === 'none' ? 'fill="none"' : `fill="${s.fill}"`
  }
  return `fill="${s.fill}"`
}

function renderShape(s: PlanShape): string {
  if (s.kind === 'rect') {
    const stroke = s.stroke === 'none' ? 'none' : s.stroke
    const rect = `<rect id="${esc(s.id)}" x="${s.x}" y="${s.y}" width="${s.w}" height="${s.h}" ${hatchAttr(s)} stroke="${stroke}" stroke-width="${s.strokeWidth ?? 1.2}"/>`
    const rawLabel = (s.label ?? '')
      .replace(/\(\s*\?\s*\)/g, '')
      .replace(/\s+/g, ' ')
      .trim()
    if (!rawLabel || rawLabel === '?') return rect
    const maxChars = Math.max(6, Math.floor(s.w / 5.5))
    const lines = wrapCardText(rawLabel, maxChars, 3)
    if (lines.length === 0) return rect
    const fs = Math.max(7, Math.min(11, s.h / (lines.length + 1)))
    const startY = s.y + s.h / 2 - ((lines.length - 1) * fs * 1.15) / 2 + fs * 0.35
    const tspans = lines
      .map((line, i) =>
        i === 0
          ? `<tspan x="${s.x + s.w / 2}" y="${startY}">${esc(line)}</tspan>`
          : `<tspan x="${s.x + s.w / 2}" dy="${(fs * 1.15).toFixed(1)}">${esc(line)}</tspan>`,
      )
      .join('')
    return `${rect}
      <text id="${esc(s.id)}-lbl" text-anchor="middle" font-size="${fs}" font-family="IBM Plex Sans, Segoe UI, sans-serif" fill="#111">${tspans}</text>`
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
    const size = s.size ?? 11
    const lines = s.text.split('\n')
    if (lines.length <= 1) {
      return `<text id="${esc(s.id)}" x="${s.x}" y="${s.y}" text-anchor="${anchor}" font-size="${size}" font-family="IBM Plex Sans, Segoe UI, sans-serif" fill="#111">${esc(s.text)}</text>`
    }
    const tspans = lines
      .map((line, i) =>
        i === 0
          ? `<tspan x="${s.x}" y="${s.y}">${esc(line)}</tspan>`
          : `<tspan x="${s.x}" dy="${(size * 1.25).toFixed(1)}">${esc(line)}</tspan>`,
      )
      .join('')
    return `<text id="${esc(s.id)}" text-anchor="${anchor}" font-size="${size}" font-family="IBM Plex Sans, Segoe UI, sans-serif" fill="#111">${tspans}</text>`
  }
  if (s.kind === 'polyline') {
    const pts = s.points.map((p) => `${p.x},${p.y}`).join(' ')
    const marker = s.arrow ? ' marker-end="url(#arrow-end)"' : ''
    return `<polyline id="${esc(s.id)}" points="${pts}" fill="none" stroke="${s.stroke}" stroke-width="${s.strokeWidth ?? 1.3}"${marker} ${s.dash ? `stroke-dasharray="${s.dash}"` : ''}/>`
  }
  const pts = s.points.map((p) => `${p.x},${p.y}`).join(' ')
  return `<polygon id="${esc(s.id)}" points="${pts}" fill="${s.fill}" stroke="${s.stroke}" stroke-width="${s.strokeWidth ?? 1}"/>`
}

/** Očisti nejasne oznake; uvijek jedinica cm — puna čitljiva oznaka. */
function dimensionLabelText(d: PlanDimension): string {
  const raw = (d.label ?? '')
    .replace(/\(\s*\?\s*\)/g, '')
    .replace(/\?\s*$/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  const name = raw && raw !== '?' ? raw : ''
  const value = `${formatCm(d.valueCm)} cm`
  return name ? `${esc(name)} ${value}` : value
}

/** Kota sa strelicama + arhitektonskim kosim crticama — PRO katalog stil. */
function renderDimension(d: PlanDimension): string {
  const tick = 5
  const slash = 4.2
  const label = dimensionLabelText(d)
  const plainLen = label.replace(/&[^;]+;/g, ' ').length
  const labelW = Math.max(44, Math.min(280, plainLen * 5.8))
  if (d.orientation === 'h') {
    const y = d.y1 + d.offset
    const left = Math.min(d.x1, d.x2)
    const right = Math.max(d.x1, d.x2)
    const mid = (left + right) / 2
    // Usko: tekst centriran iznad/ispod linije (ne gura van okvira lijevo)
    const textX = mid
    const anchor = 'middle'
    const plateX = mid - labelW / 2
    const labelAbove = d.offset <= 0
    const plateY = labelAbove ? y - 16 : y + 4
    const textY = labelAbove ? y - 5 : y + 14
    return `
      <g class="dim" id="${esc(d.id)}">
        <line x1="${d.x1}" y1="${d.y1}" x2="${d.x1}" y2="${y}" stroke="#111" stroke-width="0.45"/>
        <line x1="${d.x2}" y1="${d.y2}" x2="${d.x2}" y2="${y}" stroke="#111" stroke-width="0.45"/>
        <line x1="${left}" y1="${y}" x2="${right}" y2="${y}" stroke="#111" stroke-width="0.95" marker-start="url(#arrow-start)" marker-end="url(#arrow-end)"/>
        <line x1="${left}" y1="${y - tick}" x2="${left}" y2="${y + tick}" stroke="#111" stroke-width="0.95"/>
        <line x1="${right}" y1="${y - tick}" x2="${right}" y2="${y + tick}" stroke="#111" stroke-width="0.95"/>
        <line x1="${left - slash}" y1="${y + slash}" x2="${left + slash}" y2="${y - slash}" stroke="#111" stroke-width="0.85"/>
        <line x1="${right - slash}" y1="${y + slash}" x2="${right + slash}" y2="${y - slash}" stroke="#111" stroke-width="0.85"/>
        <rect x="${plateX}" y="${plateY}" width="${labelW}" height="13" fill="#fff"/>
        <text x="${textX}" y="${textY}" text-anchor="${anchor}" font-size="10.5" font-family="IBM Plex Sans, Segoe UI, sans-serif" fill="#111">${label}</text>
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
      <line x1="${d.x1}" y1="${d.y1}" x2="${x}" y2="${d.y1}" stroke="#111" stroke-width="0.45"/>
      <line x1="${d.x2}" y1="${d.y2}" x2="${x}" y2="${d.y2}" stroke="#111" stroke-width="0.45"/>
      <line x1="${x}" y1="${top}" x2="${x}" y2="${bottom}" stroke="#111" stroke-width="0.95" marker-start="url(#arrow-start)" marker-end="url(#arrow-end)"/>
      <line x1="${x - tick}" y1="${top}" x2="${x + tick}" y2="${top}" stroke="#111" stroke-width="0.95"/>
      <line x1="${x - tick}" y1="${bottom}" x2="${x + tick}" y2="${bottom}" stroke="#111" stroke-width="0.95"/>
      <line x1="${x - slash}" y1="${top + slash}" x2="${x + slash}" y2="${top - slash}" stroke="#111" stroke-width="0.85"/>
      <line x1="${x - slash}" y1="${bottom + slash}" x2="${x + slash}" y2="${bottom - slash}" stroke="#111" stroke-width="0.85"/>
      <rect x="${plateX}" y="${midY - 8}" width="${labelW}" height="13" fill="#fff"/>
      <text x="${labelX}" y="${midY + 3}" text-anchor="${anchor}" font-size="11" font-family="IBM Plex Sans, Segoe UI, sans-serif" fill="#111">${label}</text>
    </g>`
}

/** Nacrt u fiksnom okviru — clip na omotu, transform na unutrašnjem g (odvojeno!). */
function renderView(
  view: PlanView,
  originX: number,
  originY: number,
  scale: number,
  boxW?: number,
  boxH?: number,
): string {
  const pad = VIEW_FRAME_PAD
  const paint = viewPaintSize(view)
  const contentW = paint.w * scale
  const contentH = paint.h * scale
  const gw = boxW ?? contentW + pad * 2
  const gh = boxH ?? contentH + pad * 2 + VIEW_TITLE_H
  const titleH = VIEW_TITLE_H
  const innerW = gw - pad * 2
  const innerH = gh - titleH - pad * 1.5
  // Fit-to-box: centriraj stvarni paint bbox unutar kartice
  const fitScale = Math.min(
    1,
    innerW / Math.max(1, contentW),
    innerH / Math.max(1, contentH),
  )
  const drawW = contentW * fitScale
  const drawH = contentH * fitScale
  const drawScale = scale * fitScale
  const ox = pad + Math.max(0, (innerW - drawW) / 2)
  const oy = titleH + pad * 0.65 + Math.max(0, (innerH - drawH) / 2) + drawH
  const clipId = `clip-${view.id.replace(/[^a-zA-Z0-9_-]/g, '')}-${Math.round(originX)}-${Math.round(originY)}`

  const shapes = view.shapes
    .map((s) => {
      if (s.kind === 'rect') {
        return renderShape({
          ...s,
          x: s.x * drawScale,
          y: -(s.y + s.h) * drawScale,
          w: s.w * drawScale,
          h: s.h * drawScale,
        })
      }
      if (s.kind === 'line') {
        return renderShape({
          ...s,
          x1: s.x1 * drawScale,
          y1: -s.y1 * drawScale,
          x2: s.x2 * drawScale,
          y2: -s.y2 * drawScale,
        })
      }
      if (s.kind === 'circle') {
        return renderShape({
          ...s,
          cx: s.cx * drawScale,
          cy: -s.cy * drawScale,
          r: s.r * drawScale,
        })
      }
      if (s.kind === 'text') {
        return renderShape({
          ...s,
          x: s.x * drawScale,
          y: -s.y * drawScale,
          size: Math.max(8, (s.size ?? 11) * Math.min(1.15, fitScale + 0.15)),
        })
      }
      return renderShape({
        ...s,
        points: s.points.map((p) => ({ x: p.x * drawScale, y: -p.y * drawScale })),
      })
    })
    .join('\n')

  const dims = view.dimensions
    .map((d) =>
      renderDimension({
        ...d,
        x1: d.x1 * drawScale,
        y1: -d.y1 * drawScale,
        x2: d.x2 * drawScale,
        y2: -d.y2 * drawScale,
        offset: (d.orientation === 'h' ? -d.offset : d.offset) * drawScale,
      }),
    )
    .join('\n')

  // clipPath u koordinatama okvira; transform SAMO na unutrašnjem <g>
  return `
  <g transform="translate(${originX}, ${originY})">
    <defs>
      <clipPath id="${clipId}">
        <rect x="1" y="${titleH + 1}" width="${Math.max(0, gw - 2)}" height="${Math.max(0, gh - titleH - 2)}"/>
      </clipPath>
    </defs>
    <rect x="0" y="0" width="${gw}" height="${gh}" fill="#ffffff" stroke="#111" stroke-width="1.25"/>
    <line x1="0" y1="${titleH}" x2="${gw}" y2="${titleH}" stroke="#111" stroke-width="0.7"/>
    <text x="12" y="18" font-size="11" font-weight="700" font-family="IBM Plex Sans, Segoe UI, sans-serif" fill="#111" letter-spacing="0.04em">${esc(view.title.toUpperCase())}</text>
    <g clip-path="url(#${clipId})">
      <g transform="translate(${ox}, ${oy})">
        ${shapes}
        ${dims}
      </g>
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
    <pattern id="hatch-soil" patternUnits="userSpaceOnUse" width="10" height="10">
      <rect width="10" height="10" fill="#fafaf9"/>
      <path d="M1,9 Q3,6 5,9 Q7,6 9,9" fill="none" stroke="#78716c" stroke-width="0.7"/>
      <circle cx="2.5" cy="3" r="0.55" fill="#a8a29e"/>
      <circle cx="7" cy="4.5" r="0.45" fill="#a8a29e"/>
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
  <text x="${pageW - 24}" y="56" text-anchor="end" fill="#444" font-size="10">List 1 · katalog-list (nacrt · tabela · detalji)</text>`
}

function catalogTableSvg(
  plan: ProjectPlan,
  x: number,
  y: number,
  w: number,
  h: number,
): string {
  const headers = plan.catalogHeaders ?? ['KIT', 'Parametar', 'Vrijednost']
  const rows = plan.catalogRows ?? []
  const cols = Math.max(1, headers.length)
  const titleH = 22
  const headH = 20
  const rowH = Math.min(22, (h - titleH - headH - 8) / Math.max(1, rows.length))
  const colW = (w - 4) / cols
  let head = ''
  headers.forEach((hdr, i) => {
    const cx = x + 2 + i * colW
    head += `<text x="${cx + 6}" y="${y + titleH + 14}" font-size="9.5" font-weight="700" fill="#111">${esc(hdr)}</text>`
  })
  let body = ''
  rows.forEach((row, ri) => {
    const yy = y + titleH + headH + ri * rowH
    const bg = row.some((c) => c.includes('★')) ? '#fee2e2' : ri % 2 === 0 ? '#f5f5f4' : '#ffffff'
    body += `<rect x="${x + 1}" y="${yy}" width="${w - 2}" height="${rowH}" fill="${bg}" stroke="#d6d3d1" stroke-width="0.4"/>`
    row.forEach((cell, ci) => {
      const cx = x + 2 + ci * colW
      const maxChars = Math.max(8, Math.floor((colW - 10) / 5.5))
      const line = wrapCardText(String(cell ?? ''), maxChars, 1)[0] ?? ''
      body += `<text x="${cx + 6}" y="${yy + rowH * 0.68}" font-size="10" fill="#111" font-weight="${ci === 0 ? 700 : 400}">${esc(line)}</text>`
    })
  })
  return `
  <g>
    <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#fff" stroke="#111" stroke-width="1.3"/>
    <text x="${x + 10}" y="${y + 16}" font-size="12" font-weight="700" fill="#111">Katalog — KIT / dimenzije / temelj (aktivni projekat ★)</text>
    <rect x="${x + 1}" y="${y + titleH}" width="${w - 2}" height="${headH}" fill="#e7e5e4" stroke="#111" stroke-width="0.5"/>
    ${head}
    ${body}
  </g>`
}

function isHardwareMaterial(name: string, id: string): boolean {
  const t = `${name} ${id}`.toLowerCase()
  return /šark|sark|hinge|točk|tock|vijak|vijci|anker|nosač|nosac|rešet|reset|okov|brava|zasun|graničnik|granicnik|kvak|malter|mrež|mrez|šamot|samot|boja|primer|traka|ventil|sifon|osigura|fid|rcd/i.test(
    t,
  )
}

/** Kartice okova — nikad ne ponavlja prednji/tlocrt/temelj iz gornjeg pojasa. */
function hardwareStripSvg(
  plan: ProjectPlan,
  x: number,
  y: number,
  w: number,
  h: number,
  usedViewIds: Set<string>,
): string {
  const gap = 10
  const detailViews = plan.views
    .filter(
      (v) =>
        (v.id === 'detail' || v.id === 'side' || v.id === 'top' || v.id === 'foundation') &&
        !usedViewIds.has(v.id),
    )
    .slice(0, 3)

  let markup = `
    <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#fff" stroke="#111" stroke-width="1.3"/>
    <text x="${x + 10}" y="${y + 16}" font-size="12" font-weight="700" fill="#111">Detalji okova / hardver (katalog)</text>`

  const matCards = plan.materials
    .filter((m) => isHardwareMaterial(m.name, m.id))
    .slice(0, 4)
  const fallbackMats =
    matCards.length > 0
      ? matCards
      : plan.materials.filter((m) => !/šipka|cijev|cigla|beton ploč/i.test(m.name)).slice(0, 4)

  const slots = detailViews.length + Math.min(4, Math.max(1, fallbackMats.length))
  const cardW = (w - gap * (Math.min(slots, 4) + 1)) / Math.min(slots, 4)
  let col = 0

  detailViews.forEach((view) => {
    if (col >= 4) return
    const cx = x + gap + col * (cardW + gap)
    const cy = y + 28
    const ch = h - 42
    const scale = viewScale(view, cardW - 8, ch - 8)
    markup += renderView(view, cx, cy, scale, cardW, ch)
    col += 1
  })

  fallbackMats.forEach((m, i) => {
    if (col >= 4) return
    const cx = x + gap + col * (cardW + gap)
    const cy = y + 28
    const ch = h - 42
    const code = (m.id || `H${i + 1}`).toUpperCase().slice(0, 12)
    const charsPerLine = Math.max(18, Math.floor((cardW - 20) / 6.2))
    const nameLines = wrapCardText(m.name, charsPerLine, 3)
    const noteLines = m.note ? wrapCardText(m.note, charsPerLine, 2) : []
    const nameSvg = nameLines
      .map(
        (line, li) =>
          `<text x="${cx + 10}" y="${cy + 48 + li * 13}" font-size="10" fill="#333">${esc(line)}</text>`,
      )
      .join('')
    const noteY0 = cy + 48 + nameLines.length * 13 + 22
    const noteSvg = noteLines
      .map(
        (line, li) =>
          `<text x="${cx + 10}" y="${noteY0 + li * 12}" font-size="9" fill="#57534e">${esc(line)}</text>`,
      )
      .join('')
    markup += `
      <rect x="${cx}" y="${cy}" width="${cardW}" height="${ch}" fill="#fafaf9" stroke="#111" stroke-width="1.1"/>
      <rect x="${cx}" y="${cy}" width="${cardW}" height="28" fill="#e7e5e4" stroke="#111" stroke-width="0.6"/>
      <text x="${cx + 10}" y="${cy + 18}" font-size="11" font-weight="700" fill="#111">${esc(code)}</text>
      ${nameSvg}
      <text x="${cx + 10}" y="${cy + 48 + nameLines.length * 13 + 6}" font-size="13" font-weight="700" fill="#111">${fmtQty(m.totalQty)} ${esc(m.unit)}</text>
      ${noteSvg}
      <rect x="${cx + cardW * 0.2}" y="${cy + ch - 40}" width="${cardW * 0.6}" height="24" fill="#fff" stroke="#111" stroke-width="1" rx="2"/>
      <text x="${cx + cardW / 2}" y="${cy + ch - 24}" text-anchor="middle" font-size="9" fill="#444">okov / stavka</text>`
    col += 1
  })

  return `<g>${markup}</g>`
}

function fmtQty(n: number): string {
  const r = Math.round(n * 100) / 100
  if (!Number.isFinite(r)) return '0'
  return Number.isInteger(r) ? String(r) : r.toFixed(2).replace('.', ',')
}

/** Čitljiv prelom teksta u karticama (bez nečitkih fragmenata). */
function wrapCardText(text: string, maxChars: number, maxLines: number): string[] {
  const clean = text.replace(/\(\s*\?\s*\)/g, '').replace(/\s+/g, ' ').trim()
  if (!clean) return []
  if (clean.length <= maxChars) return [clean]
  const words = clean.split(' ')
  const lines: string[] = []
  let cur = ''
  for (const w of words) {
    if (lines.length >= maxLines) break
    const next = cur ? `${cur} ${w}` : w
    if (next.length <= maxChars) {
      cur = next
    } else {
      if (cur) lines.push(cur)
      cur = w.length > maxChars ? `${w.slice(0, maxChars - 1)}…` : w
    }
  }
  if (cur && lines.length < maxLines) lines.push(cur)
  if (lines.join(' ').length < clean.length && lines.length > 0) {
    const last = lines[lines.length - 1]
    lines[lines.length - 1] = last.endsWith('…') ? last : `${last}…`
  }
  return lines.slice(0, maxLines)
}

function specBlockHeight(plan: ProjectPlan): number {
  const mats = Math.min(7, plan.materials.length)
  const cuts = Math.min(6, plan.cutList.length)
  const titleH = 22
  const headH = 18
  const rowH = 16
  const specPart = titleH + headH + mats * rowH + 8
  const cutPart = titleH + headH + cuts * rowH + 12
  return specPart + 6 + cutPart + 10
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
    const nameChars = Math.max(18, Math.floor((w * 0.48) / 5.6))
    const nameLine = wrapCardText(m.name, nameChars, 1)[0] ?? m.name
    body += `<rect x="${x + 1}" y="${yy}" width="${w - 2}" height="${rowH}" fill="${bg}"/>
      <text x="${x + 10}" y="${yy + 12}" font-size="9.5" fill="#111">${esc(nameLine)}</text>
      <text x="${colClean}" y="${yy + 12}" font-size="9.5" fill="#111" text-anchor="end">${fmtQty(m.cleanQty)} ${esc(m.unit)}</text>
      <text x="${colWaste}" y="${yy + 12}" font-size="9.5" fill="#111" text-anchor="end">${fmtQty(m.wasteQty)} ${esc(m.unit)}</text>
      <text x="${colTotal}" y="${yy + 12}" font-size="9.5" font-weight="700" fill="#111" text-anchor="end">${fmtQty(m.totalQty)} ${esc(m.unit)}</text>`
  })

  const cutY = y + specH + 6
  const cutLen = x + w * 0.72
  const cutCount = x + w - 10
  let cutBody = ''
  cuts.forEach((c, i) => {
    const yy = cutY + titleH + headH + i * rowH
    const bg = i % 2 === 0 ? '#f7f7f7' : '#ffffff'
    const nameChars = Math.max(18, Math.floor((w * 0.55) / 5.6))
    const nameLine = wrapCardText(c.label, nameChars, 1)[0] ?? c.label
    const lenUnit = /m²|m2/i.test(c.note ?? '') ? 'm²' : 'cm'
    cutBody += `<rect x="${x + 1}" y="${yy}" width="${w - 2}" height="${rowH}" fill="${bg}"/>
      <text x="${x + 10}" y="${yy + 12}" font-size="9.5" fill="#111">${esc(nameLine)}</text>
      <text x="${cutLen}" y="${yy + 12}" font-size="9.5" fill="#111" text-anchor="end">${fmtQty(c.lengthCm)} ${lenUnit}</text>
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
  return renderCatalogSvg(plan, options?.width ?? 1240, options?.height ?? 1860, true)
}

/** Samo vektorski nacrt — čistiji SVG za CAD/print/PNG (FAAC katalog-list). */
export function renderPlanSvgClean(plan: ProjectPlan): string {
  return renderCatalogSvg(plan, 1240, 1860, true)
}

/**
 * Vertikalni katalog-list kao tehnički datasheet:
 * header → elevacija + presjek/tlocrt → KIT tabela → specifikacija → detalji okova.
 */
function renderCatalogSvg(
  plan: ProjectPlan,
  pageW: number,
  pageH: number,
  withSpec: boolean,
): string {
  const gap = 14
  const headerH = 78
  const tableH = Math.max(88, 48 + (plan.catalogRows?.length ?? 1) * 22)
  const specH = withSpec ? specBlockHeight(plan) : 0

  const contentW = pageW - gap * 2
  let y = headerH + gap

  const { primary: elevView, secondary: sectionView } = pickHeroViews(plan)

  const usedViewIds = new Set<string>()
  if (elevView) usedViewIds.add(elevView.id)
  if (sectionView) usedViewIds.add(sectionView.id)

  const elevW = sectionView ? contentW * 0.66 - gap / 2 : contentW
  const secW = contentW - elevW - gap
  // Visina pojasa: iskoristi širinu okvira (tlocrt/prednji), bez izlaska iz okvira
  const elevH = elevView
    ? Math.max(
        fittedBandHeight(elevView, elevW, 480, sectionView ? 820 : 880),
        sectionView ? fittedBandHeight(sectionView, secW, 420, 740) : 0,
      )
    : 520

  let elevMarkup = ''
  if (elevView) {
    const scale = viewScale(elevView, elevW, elevH)
    elevMarkup = renderView(elevView, gap, y, scale, elevW, elevH)
  }
  let secMarkup = ''
  if (sectionView) {
    const scale = viewScale(sectionView, secW, elevH)
    secMarkup = renderView(sectionView, gap + elevW + gap, y, scale, secW, elevH)
  }
  y += elevH + gap

  const table = catalogTableSvg(plan, gap, y, contentW, tableH)
  y += tableH + gap

  const spec = withSpec ? specTableSvg(plan, gap, y, contentW, specH) : ''
  if (withSpec) y += specH + gap

  // Detalji/presjeci: veća kartica da kote i tekst stanu (fit-to-box unutra)
  const detailH = Math.max(
    240,
    Math.min(
      360,
      Math.round(
        Math.max(
          240,
          ...plan.views
            .filter(
              (v) =>
                (v.id === 'detail' || v.id === 'side' || v.id === 'top' || v.id === 'foundation') &&
                !usedViewIds.has(v.id),
            )
            .slice(0, 3)
            .map((v) => fittedBandHeight(v, contentW / 3.2, 220, 340)),
        ),
      ),
    ),
  )
  const details = hardwareStripSvg(plan, gap, y, contentW, detailH, usedViewIds)

  const usedH = y + detailH + gap
  const finalH = Math.max(pageH, usedH)

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${pageW}" height="${finalH}" viewBox="0 0 ${pageW} ${finalH}">
  ${defsBlock()}
  <rect width="100%" height="100%" fill="#e7e5e4"/>
  ${titleBlock(plan, pageW, headerH)}
  ${elevMarkup}
  ${secMarkup}
  ${table}
  ${spec}
  ${details}
</svg>`
}
