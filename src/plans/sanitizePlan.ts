import type { PlanDimension, PlanShape, PlanView, ProjectPlan } from './types'

const MIN_OUTSIDE_OFFSET = 28

/** Ø je dozvoljen samo za okrugle / cilindrične elemente. */
const ROUND_LABEL_RE =
  /točkić|tockic|točkic|wheel|hub|cilindar|cylinder|okrugl|round|prečnik|precnik/i

function isRoundElementLabel(label: string | undefined): boolean {
  if (!label) return false
  return ROUND_LABEL_RE.test(label.normalize('NFC'))
}

/** Ukloni Ø iz oznaka koje nisu za okrugle elemente; ukloni nejasne „(?)”. */
export function sanitizeDimensionLabel(label: string | undefined): string | undefined {
  if (!label) return label
  let trimmed = label
    .normalize('NFC')
    .replace(/\(\s*\?\s*\)/g, '')
    .replace(/\?\s*$/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  if (!trimmed || trimmed === '?' || trimmed === '—') return undefined
  const hasDia = /[Øø]|diameter/i.test(trimmed)
  if (!hasDia) return trimmed.slice(0, 42)
  if (isRoundElementLabel(trimmed)) {
    return trimmed.replace(/ø/g, 'Ø').slice(0, 42)
  }
  return trimmed
    .replace(/\s*[Øø]\s*/g, ' ')
    .replace(/diameter/gi, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 42) || undefined
}

function finiteNonNeg(n: number): number {
  if (!Number.isFinite(n) || n < 0) return 0
  return n
}

/**
 * Gura kote izvan geometrije: |offset| mora biti dovoljno velik
 * da produžne/kotne linije ne siječu ispunu/cigle/oznake.
 */
export function ensureOutsideOffset(dim: PlanDimension): PlanDimension {
  const sign = dim.offset === 0 ? (dim.orientation === 'h' ? -1 : -1) : Math.sign(dim.offset) || -1
  const mag = Math.abs(dim.offset)
  const next = mag < MIN_OUTSIDE_OFFSET ? sign * MIN_OUTSIDE_OFFSET : dim.offset
  return { ...dim, offset: next, valueCm: finiteNonNeg(dim.valueCm) }
}

export function sanitizeDimension(dim: PlanDimension): PlanDimension {
  const withOffset = ensureOutsideOffset(dim)
  return {
    ...withOffset,
    id: dim.id || 'dim',
    label: sanitizeDimensionLabel(dim.label),
    x1: Number.isFinite(dim.x1) ? dim.x1 : 0,
    y1: Number.isFinite(dim.y1) ? dim.y1 : 0,
    x2: Number.isFinite(dim.x2) ? dim.x2 : 0,
    y2: Number.isFinite(dim.y2) ? dim.y2 : 0,
  }
}

/** Jedan aktivan set kota po id — bez duplikata koji se sijeku. */
export function dedupeDimensions(dims: PlanDimension[]): PlanDimension[] {
  const seen = new Set<string>()
  const out: PlanDimension[] = []
  for (const d of dims) {
    if (seen.has(d.id)) continue
    seen.add(d.id)
    out.push(d)
  }
  return out
}

/**
 * Ukloni prazne / nevalidne kote — svaka linija mora imati SSOT broj > 0.
 * Nikad ne ostavljaj kotnu liniju bez dimenzije.
 */
export function dropEmptyDimensions(dims: PlanDimension[]): PlanDimension[] {
  return dims.filter(
    (d) =>
      Boolean(d.id) &&
      Number.isFinite(d.valueCm) &&
      d.valueCm > 0 &&
      Number.isFinite(d.x1) &&
      Number.isFinite(d.y1) &&
      Number.isFinite(d.x2) &&
      Number.isFinite(d.y2),
  )
}

const STAGGER_GAP = 18

/**
 * Razmakni paralelne kote na istoj strani da se tekstovi/ploče ne preklapaju.
 * Grupa = orijentacija + znak offseta; |offset| raste za STAGGER_GAP.
 */
export function staggerDimensionOffsets(dims: PlanDimension[]): PlanDimension[] {
  const groups = new Map<string, PlanDimension[]>()
  for (const d of dims) {
    const side = d.offset === 0 ? -1 : Math.sign(d.offset)
    const key = `${d.orientation}:${side}`
    const list = groups.get(key) ?? []
    list.push(d)
    groups.set(key, list)
  }
  const next = new Map<string, PlanDimension>()
  for (const [, list] of groups) {
    const sorted = [...list].sort((a, b) => Math.abs(a.offset) - Math.abs(b.offset))
    let prevMag = 0
    for (let i = 0; i < sorted.length; i++) {
      const d = sorted[i]
      const side = d.offset === 0 ? -1 : Math.sign(d.offset) || -1
      let mag = Math.max(Math.abs(d.offset), MIN_OUTSIDE_OFFSET)
      if (i > 0 && mag < prevMag + STAGGER_GAP) mag = prevMag + STAGGER_GAP
      prevMag = mag
      next.set(d.id, { ...d, offset: side * mag })
    }
  }
  return dims.map((d) => next.get(d.id) ?? d)
}

function shapeBounds(shapes: PlanShape[]): {
  minX: number
  minY: number
  maxX: number
  maxY: number
} {
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const s of shapes) {
    if (s.kind === 'rect') {
      minX = Math.min(minX, s.x)
      minY = Math.min(minY, s.y)
      maxX = Math.max(maxX, s.x + s.w)
      maxY = Math.max(maxY, s.y + s.h)
    } else if (s.kind === 'circle') {
      minX = Math.min(minX, s.cx - s.r)
      minY = Math.min(minY, s.cy - s.r)
      maxX = Math.max(maxX, s.cx + s.r)
      maxY = Math.max(maxY, s.cy + s.r)
    } else if (s.kind === 'line') {
      minX = Math.min(minX, s.x1, s.x2)
      minY = Math.min(minY, s.y1, s.y2)
      maxX = Math.max(maxX, s.x1, s.x2)
      maxY = Math.max(maxY, s.y1, s.y2)
    } else if (s.kind === 'poly' || s.kind === 'polyline') {
      for (const p of s.points) {
        minX = Math.min(minX, p.x)
        minY = Math.min(minY, p.y)
        maxX = Math.max(maxX, p.x)
        maxY = Math.max(maxY, p.y)
      }
    } else if (s.kind === 'text') {
      const tw = Math.min(120, Math.max(24, (s.text?.length ?? 0) * 5.5))
      minX = Math.min(minX, s.x - (s.anchor === 'middle' ? tw / 2 : s.anchor === 'end' ? tw : 0))
      minY = Math.min(minY, s.y - 10)
      maxX = Math.max(maxX, s.x + (s.anchor === 'end' ? 0 : s.anchor === 'middle' ? tw / 2 : tw))
      maxY = Math.max(maxY, s.y + 4)
    }
  }
  if (!Number.isFinite(minX)) {
    return { minX: 0, minY: 0, maxX: 0, maxY: 0 }
  }
  return { minX, minY, maxX, maxY }
}

/**
 * Ako je kota unutar bounding box-a objekta (offset vodi liniju kroz tijelo),
 * gurni je van. Radi za H i V kote.
 */
export function pushDimsOutsideGeometry(
  dims: PlanDimension[],
  shapes: PlanShape[],
): PlanDimension[] {
  const b = shapeBounds(shapes)
  return dims.map((d) => {
    if (d.orientation === 'h') {
      const yLine = d.y1 + d.offset
      if (yLine >= b.minY - 2 && yLine <= b.maxY + 2) {
        const mid = (b.minY + b.maxY) / 2
        const above = d.y1 >= mid
        const clear = MIN_OUTSIDE_OFFSET + 40
        const targetY = above ? b.maxY + clear : b.minY - clear
        return { ...d, offset: targetY - d.y1 }
      }
    } else {
      const xLine = d.x1 + d.offset
      if (xLine >= b.minX - 2 && xLine <= b.maxX + 2) {
        const mid = (b.minX + b.maxX) / 2
        const toLeft = d.x1 <= mid
        const clear = MIN_OUTSIDE_OFFSET + 40
        const targetX = toLeft ? b.minX - clear : b.maxX + clear
        return { ...d, offset: targetX - d.x1 }
      }
    }
    return d
  })
}

const MIN_LEFT_DIM_X = 24

/**
 * Lijeve V-kote unutar sadržaja (npr. kamin LEFT_PAD) ne smiju pasti ispod MIN_LEFT_DIM_X.
 * Ne premješta kote desno od sidra (offset ostaje negativan) — kapije s x1≈0 ostaju van geometrije.
 */
export function clampLeftVerticalDims(dims: PlanDimension[]): PlanDimension[] {
  return dims.map((d) => {
    if (d.orientation !== 'v' || !(d.offset < 0)) return d
    const lineX = d.x1 + d.offset
    if (lineX >= MIN_LEFT_DIM_X) return d
    const nextOffset = MIN_LEFT_DIM_X - d.x1
    // Ostani lijevo od sidra i zadrži minimalni vanjski offset
    if (!(nextOffset <= -MIN_OUTSIDE_OFFSET)) return d
    return { ...d, offset: nextOffset }
  })
}

/** Skrati / očisti tekstualne oznake; ukloni prazne i „(?)”. */
export function sanitizePlanTexts(shapes: PlanShape[]): PlanShape[] {
  const out: PlanShape[] = []
  for (const s of shapes) {
    if (s.kind !== 'text') {
      out.push(s)
      continue
    }
    let text = (s.text ?? '')
      .normalize('NFC')
      .replace(/\(\s*\?\s*\)/g, '')
      .replace(/\s+/g, ' ')
      .trim()
    if (!text || text === '?') continue
    if (text.length > 48) text = `${text.slice(0, 45)}…`
    out.push({ ...s, text })
  }
  return out
}

/**
 * Razmakni preklapajuće tekstualne oznake (isti/bliski x,y) — svi moduli.
 */
export function resolveOverlappingTexts(shapes: PlanShape[]): PlanShape[] {
  const texts = shapes
    .map((s, i) => ({ s, i }))
    .filter((x): x is { s: Extract<PlanShape, { kind: 'text' }>; i: number } => x.s.kind === 'text')
  if (texts.length < 2) return shapes
  const next = shapes.map((s) => ({ ...s }))
  const sorted = [...texts].sort((a, b) => a.s.y - b.s.y || a.s.x - b.s.x)
  for (let i = 1; i < sorted.length; i++) {
    const prev = sorted[i - 1]
    const cur = sorted[i]
    const dx = Math.abs(cur.s.x - prev.s.x)
    const dy = Math.abs(cur.s.y - prev.s.y)
    if (dx < 36 && dy < 10) {
      const bumped = { ...cur.s, y: prev.s.y + 11 }
      next[cur.i] = bumped
      sorted[i] = { ...cur, s: bumped }
    }
  }
  return next
}

function dimPaintBounds(dims: PlanDimension[]): {
  minX: number
  minY: number
  maxX: number
  maxY: number
} | null {
  if (dims.length === 0) return null
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const d of dims) {
    if (d.orientation === 'h') {
      minX = Math.min(minX, d.x1, d.x2)
      maxX = Math.max(maxX, d.x1, d.x2)
      const yLine = d.y1 + d.offset
      minY = Math.min(minY, d.y1, d.y2, yLine - 14)
      maxY = Math.max(maxY, d.y1, d.y2, yLine + 8)
      // prostor za tekst kote
      maxX = Math.max(maxX, Math.max(d.x1, d.x2) + 8)
      minX = Math.min(minX, Math.min(d.x1, d.x2) - 8)
    } else {
      minY = Math.min(minY, d.y1, d.y2)
      maxY = Math.max(maxY, d.y1, d.y2)
      const xLine = d.x1 + d.offset
      minX = Math.min(minX, d.x1, d.x2, xLine - 6)
      maxX = Math.max(maxX, d.x1, d.x2, xLine + 64)
    }
  }
  if (!Number.isFinite(minX)) return null
  return { minX, minY, maxX, maxY }
}

function shiftShapes(shapes: PlanShape[], dx: number, dy: number): PlanShape[] {
  return shapes.map((s) => {
    if (s.kind === 'rect') return { ...s, x: s.x - dx, y: s.y - dy }
    if (s.kind === 'line') {
      return { ...s, x1: s.x1 - dx, y1: s.y1 - dy, x2: s.x2 - dx, y2: s.y2 - dy }
    }
    if (s.kind === 'circle') return { ...s, cx: s.cx - dx, cy: s.cy - dy }
    if (s.kind === 'text') return { ...s, x: s.x - dx, y: s.y - dy }
    if (s.kind === 'poly' || s.kind === 'polyline') {
      return { ...s, points: s.points.map((p) => ({ x: p.x - dx, y: p.y - dy })) }
    }
    return s
  })
}

function shiftDims(dims: PlanDimension[], dx: number, dy: number): PlanDimension[] {
  return dims.map((d) => ({
    ...d,
    x1: d.x1 - dx,
    y1: d.y1 - dy,
    x2: d.x2 - dx,
    y2: d.y2 - dy,
  }))
}

/**
 * Fit content box = stvarni bounding box (geometrija + kote + tekst) + margina.
 * Globalno za sve module — sprečava izlazak iz kartice i podrezivanje.
 */
export function fitViewContentBox(view: PlanView): PlanView {
  const MARGIN = 20
  const sb = shapeBounds(view.shapes)
  const db = dimPaintBounds(view.dimensions)
  let minX = sb.minX
  let minY = sb.minY
  let maxX = sb.maxX
  let maxY = sb.maxY
  if (db) {
    minX = Math.min(minX, db.minX)
    minY = Math.min(minY, db.minY)
    maxX = Math.max(maxX, db.maxX)
    maxY = Math.max(maxY, db.maxY)
  }
  // Ako nema geometrije, zadrži deklarisani content box
  if (!Number.isFinite(minX) || (sb.maxX <= sb.minX && !db)) {
    return {
      ...view,
      contentWidthCm: Math.max(1, finiteNonNeg(view.contentWidthCm) || 1),
      contentHeightCm: Math.max(1, finiteNonNeg(view.contentHeightCm) || 1),
    }
  }
  minX -= MARGIN
  minY -= MARGIN
  maxX += MARGIN
  maxY += MARGIN
  const dx = minX
  const dy = minY
  const shapes = dx === 0 && dy === 0 ? view.shapes : shiftShapes(view.shapes, dx, dy)
  const dimensions = dx === 0 && dy === 0 ? view.dimensions : shiftDims(view.dimensions, dx, dy)
  return {
    ...view,
    shapes,
    dimensions,
    contentWidthCm: Math.max(40, maxX - minX),
    contentHeightCm: Math.max(40, maxY - minY),
  }
}

export function sanitizePlanView(view: PlanView): PlanView {
  let shapes = sanitizePlanTexts(view.shapes)
  shapes = resolveOverlappingTexts(shapes)
  let dimensions = dropEmptyDimensions(view.dimensions)
  dimensions = dedupeDimensions(dimensions.map(sanitizeDimension))
  dimensions = pushDimsOutsideGeometry(dimensions, shapes).map(sanitizeDimension)
  dimensions = staggerDimensionOffsets(dimensions)
  dimensions = clampLeftVerticalDims(dimensions)
  dimensions = dropEmptyDimensions(dimensions)
  return fitViewContentBox({
    ...view,
    shapes,
    dimensions,
  })
}

/** Sanitizacija cijelog nacrta — svi moduli. */
export function sanitizeProjectPlan(plan: ProjectPlan): ProjectPlan {
  return {
    ...plan,
    views: plan.views.map(sanitizePlanView),
    materials: plan.materials,
    cutList: plan.cutList,
    summary: plan.summary.filter(Boolean),
    catalogHeaders: plan.catalogHeaders?.filter(Boolean),
    catalogRows: plan.catalogRows
      ?.map((row) => row.map((cell) => String(cell ?? '').trim()))
      .filter((row) => row.some((cell) => cell.length > 0)),
    heroCaption: plan.heroCaption?.trim() || undefined,
  }
}
