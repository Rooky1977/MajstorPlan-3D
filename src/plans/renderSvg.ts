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
  const pad = 88
  const sx = (maxW - pad * 2) / Math.max(1, view.contentWidthCm)
  const sy = (maxH - pad * 2 - 28) / Math.max(1, view.contentHeightCm)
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

/** Nacrt u fiksnom okviru (bez praznog prostora ispod geometrije). */
function renderView(
  view: PlanView,
  originX: number,
  originY: number,
  scale: number,
  boxW?: number,
  boxH?: number,
): string {
  const pad = 72
  const contentW = view.contentWidthCm * scale
  const contentH = view.contentHeightCm * scale
  const gw = boxW ?? contentW + pad * 2
  const gh = boxH ?? contentH + pad * 2 + 28
  const titleH = 26
  const innerW = gw - pad * 2
  const innerH = gh - titleH - pad
  const ox = pad + Math.max(0, (innerW - contentW) / 2)
  const oy = titleH + pad * 0.55 + Math.max(0, (innerH - contentH) / 2) + contentH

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
        offset: (d.orientation === 'h' ? -d.offset : d.offset) * scale,
      }),
    )
    .join('\n')

  return `
  <g transform="translate(${originX}, ${originY})">
    <rect x="0" y="0" width="${gw}" height="${gh}" fill="#ffffff" stroke="#111" stroke-width="1.25"/>
    <line x1="0" y1="${titleH}" x2="${gw}" y2="${titleH}" stroke="#111" stroke-width="0.7"/>
    <text x="12" y="18" font-size="11" font-weight="700" font-family="IBM Plex Sans, Segoe UI, sans-serif" fill="#111" letter-spacing="0.04em">${esc(view.title.toUpperCase())}</text>
    <g transform="translate(${ox}, ${oy})">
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
  <text x="${pageW - 24}" y="56" text-anchor="end" fill="#444" font-size="10">List 1 · katalog-list (3D · nacrt · tabela · detalji)</text>`
}

function moduleAccent(moduleId: ProjectPlan['moduleId']): string {
  if (moduleId === 'gateFence') return '#b91c1c'
  if (moduleId === 'fireplace') return '#9a3412'
  return '#1e3a5f'
}

/** Hero 3D traka — čista izometrija (stubovi + ramovi, bez sitne ispune). */
function renderHeroBand(
  plan: ProjectPlan,
  x: number,
  y: number,
  w: number,
  h: number,
): string {
  const accent = moduleAccent(plan.moduleId)
  const sideDark = plan.moduleId === 'fireplace' ? '#7c2d12' : plan.moduleId === 'painting' ? '#0f172a' : '#7f1d1d'
  const topDark = plan.moduleId === 'fireplace' ? '#431407' : plan.moduleId === 'painting' ? '#020617' : '#450a0a'
  const main =
    plan.views.find((v) => v.id === 'front') ??
    plan.views.find((v) => v.id === 'elevation') ??
    plan.views[0]
  const caption = plan.heroCaption ?? '3D PREGLED — shema proizvoda (katalog)'
  let iso = ''
  if (main) {
    const rects = main.shapes.filter((s) => {
      if (s.kind !== 'rect') return false
      const id = s.id.toLowerCase()
      if (id.includes('slat') || id.includes('inner')) return false
      return (
        id.includes('post') ||
        id.includes('frame') ||
        id.includes('body') ||
        id.includes('slab') ||
        id.includes('wall') ||
        id.includes('table') ||
        id.includes('chim') ||
        id.includes('fire') ||
        id.includes('lintel') ||
        id.includes('floor')
      )
    })
    const use = (rects.length >= 2 ? rects : main.shapes.filter((s) => s.kind === 'rect')).slice(0, 8)
    const maxX = Math.max(1, ...use.map((s) => (s.kind === 'rect' ? s.x + s.w : 0)))
    const maxY = Math.max(1, ...use.map((s) => (s.kind === 'rect' ? s.y + s.h : 0)))
    const sc = Math.min((w * 0.62) / maxX, (h * 0.58) / maxY, 1.8)
    const ox = x + w * 0.22
    const oy = y + h * 0.78
    const depth = Math.max(10, Math.min(28, maxY * 0.12))
    const project = (px: number, py: number, pz: number) => ({
      x: ox + (px - pz) * 0.86 * sc,
      y: oy - py * sc - (px + pz) * 0.22 * sc,
    })
    use.forEach((s) => {
      if (s.kind !== 'rect') return
      const isPost = s.id.includes('post')
      const fill = s.hatch === 'concrete' ? '#d6d3d1' : isPost ? '#f5f5f4' : accent
      const a = project(s.x, s.y + s.h, 0)
      const b = project(s.x + s.w, s.y + s.h, 0)
      const c = project(s.x + s.w, s.y, 0)
      const d = project(s.x, s.y, 0)
      const a2 = project(s.x, s.y + s.h, depth)
      const b2 = project(s.x + s.w, s.y + s.h, depth)
      const c2 = project(s.x + s.w, s.y, depth)
      iso += `<polygon points="${b.x},${b.y} ${b2.x},${b2.y} ${c2.x},${c2.y} ${c.x},${c.y}" fill="${sideDark}" stroke="#111" stroke-width="0.85"/>`
      iso += `<polygon points="${a.x},${a.y} ${a2.x},${a2.y} ${b2.x},${b2.y} ${b.x},${b.y}" fill="${topDark}" stroke="#111" stroke-width="0.75"/>`
      iso += `<polygon points="${a.x},${a.y} ${b.x},${b.y} ${c.x},${c.y} ${d.x},${d.y}" fill="${fill}" stroke="#111" stroke-width="1.05"/>`
    })
  }
  return `
  <g>
    <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#1c1917" stroke="#111" stroke-width="1.4"/>
    <text x="${x + 14}" y="${y + 20}" fill="#fafaf9" font-size="11" font-weight="700" letter-spacing="0.08em">${esc(caption.toUpperCase())}</text>
    ${iso}
    <text x="${x + w - 14}" y="${y + h - 12}" text-anchor="end" fill="#a8a29e" font-size="10">${esc(plan.moduleLabel)}</text>
  </g>`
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
      body += `<text x="${cx + 6}" y="${yy + rowH * 0.68}" font-size="10" fill="#111" font-weight="${ci === 0 ? 700 : 400}">${esc(cell)}</text>`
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
  return /šark|sark|hinge|točk|tock|vijak|vijci|anker|nosač|nosac|rešet|reset|okov|malter|mrež|mrez|šamot|samot|boja|primer|traka/i.test(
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
    .filter((v) => (v.id === 'detail' || v.id === 'side') && !usedViewIds.has(v.id))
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
    markup += `
      <rect x="${cx}" y="${cy}" width="${cardW}" height="${ch}" fill="#fafaf9" stroke="#111" stroke-width="1.1"/>
      <rect x="${cx}" y="${cy}" width="${cardW}" height="28" fill="#e7e5e4" stroke="#111" stroke-width="0.6"/>
      <text x="${cx + 10}" y="${cy + 18}" font-size="11" font-weight="700" fill="#111">${esc(code)}</text>
      <text x="${cx + 10}" y="${cy + 52}" font-size="10" fill="#333">${esc(m.name.slice(0, 34))}</text>
      <text x="${cx + 10}" y="${cy + 72}" font-size="13" font-weight="700" fill="#111">${fmtQty(m.totalQty)} ${esc(m.unit)}</text>
      <text x="${cx + 10}" y="${cy + 92}" font-size="9" fill="#57534e">${esc((m.note ?? '').slice(0, 42))}</text>
      <rect x="${cx + cardW * 0.2}" y="${cy + ch - 48}" width="${cardW * 0.6}" height="28" fill="#fff" stroke="#111" stroke-width="1" rx="2"/>
      <text x="${cx + cardW / 2}" y="${cy + ch - 28}" text-anchor="middle" font-size="9" fill="#444">okov / stavka</text>`
    col += 1
  })

  return `<g>${markup}</g>`
}

function fmtQty(n: number): string {
  const r = Math.round(n * 100) / 100
  return Number.isInteger(r) ? String(r) : r.toFixed(2)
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
  return renderCatalogSvg(plan, options?.width ?? 1240, options?.height ?? 1860, true)
}

/** Samo vektorski nacrt — čistiji SVG za CAD/print/PNG (FAAC katalog-list). */
export function renderPlanSvgClean(plan: ProjectPlan): string {
  return renderCatalogSvg(plan, 1240, 1860, true)
}

/**
 * Vertikalni katalog-list kao tehnički datasheet:
 * header → 3D hero → elevacija + presjek/tlocrt → KIT tabela → specifikacija → detalji okova.
 */
function renderCatalogSvg(
  plan: ProjectPlan,
  pageW: number,
  pageH: number,
  withSpec: boolean,
): string {
  const gap = 14
  const headerH = 78
  const heroH = 220
  const elevH = 420
  const tableH = Math.max(88, 48 + (plan.catalogRows?.length ?? 1) * 22)
  const detailH = 200
  const specH = withSpec ? specBlockHeight(plan) : 0

  const contentW = pageW - gap * 2
  let y = headerH + gap

  const hero = renderHeroBand(plan, gap, y, contentW, heroH)
  y += heroH + gap

  const elevView =
    plan.views.find((v) => v.id === 'front') ??
    plan.views.find((v) => v.id === 'elevation') ??
    plan.views.find((v) => v.id === 'plan') ??
    plan.views[0]
  const sectionView =
    plan.views.find((v) => v.id === 'foundation') ??
    plan.views.find((v) => v.id === 'side') ??
    plan.views.find((v) => v.id === 'top')

  const usedViewIds = new Set<string>()
  if (elevView) usedViewIds.add(elevView.id)
  if (sectionView) usedViewIds.add(sectionView.id)

  const elevW = sectionView ? contentW * 0.64 - gap / 2 : contentW
  const secW = contentW - elevW - gap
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

  const details = hardwareStripSvg(plan, gap, y, contentW, detailH, usedViewIds)

  const usedH = y + detailH + gap
  const finalH = Math.max(pageH, usedH)

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${pageW}" height="${finalH}" viewBox="0 0 ${pageW} ${finalH}">
  ${defsBlock()}
  <rect width="100%" height="100%" fill="#e7e5e4"/>
  ${titleBlock(plan, pageW, headerH)}
  ${hero}
  ${elevMarkup}
  ${secMarkup}
  ${table}
  ${spec}
  ${details}
</svg>`
}
