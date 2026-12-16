/**
 * AI drawingPlan — sanitize / merge / convert → PlanView (SVG renderer).
 */
import type {
  DrawingAnnotation,
  DrawingDimension,
  DrawingElement,
  DrawingElementKind,
  DrawingPlan,
  DrawingRoute,
  DrawingView,
  DrawingViewMode,
} from '../types/drawingPlan'
import type { PlanOverlays, PlanRouteKind } from '../types/project'
import type { PlanDimension, PlanShape, PlanView } from '../plans/types'

const VIEW_MODES = new Set<DrawingViewMode>([
  'tlocrt',
  'izgled',
  'presjek',
  'sema',
  'detalj',
  'other',
])

const ELEMENT_KINDS = new Set<DrawingElementKind>([
  'wall',
  'post',
  'leaf',
  'opening',
  'hardware',
  'fixture',
  'foundation',
  'slab',
  'profile',
  'node',
  'other',
])

const ROUTE_KINDS = new Set<PlanRouteKind>([
  'coldWater',
  'hotWater',
  'drain',
  'electrical',
  'other',
])

const HATCHES = new Set(['concrete', 'steel', 'soil', 'none'])

const ROUTE_STYLE: Record<
  PlanRouteKind,
  { strokeWidth: number; dash?: string; arrow: boolean }
> = {
  coldWater: { strokeWidth: 1.55, arrow: false },
  hotWater: { strokeWidth: 1.55, dash: '7 3', arrow: false },
  drain: { strokeWidth: 1.75, dash: '9 4', arrow: true },
  electrical: { strokeWidth: 1.35, dash: '2 3', arrow: false },
  other: { strokeWidth: 1.25, dash: '4 3', arrow: false },
}

function finite(n: unknown): number | undefined {
  const v = typeof n === 'number' ? n : Number(n)
  return Number.isFinite(v) ? v : undefined
}

function slug(raw: string, fallback: string): string {
  const s = raw
    .trim()
    .toLowerCase()
    .replace(/[^\w\-čćžšđ]+/gi, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48)
  return s || fallback
}

function sanitizeElement(raw: unknown, index: number): DrawingElement | null {
  if (typeof raw !== 'object' || raw === null) return null
  const o = raw as Record<string, unknown>
  const x = finite(o.x)
  const y = finite(o.y)
  if (x == null || y == null) return null
  const kind = ELEMENT_KINDS.has(o.kind as DrawingElementKind)
    ? (o.kind as DrawingElementKind)
    : 'other'
  const id =
    typeof o.id === 'string' && o.id.trim()
      ? slug(o.id, `el-${index + 1}`)
      : `el-${index + 1}`
  const el: DrawingElement = { id, kind, x, y }
  const w = finite(o.w)
  const h = finite(o.h)
  const r = finite(o.r)
  if (w != null && w > 0) el.w = w
  if (h != null && h > 0) el.h = h
  if (r != null && r > 0) el.r = r
  const rot = finite(o.rotationDeg)
  if (rot != null) el.rotationDeg = rot
  if (typeof o.label === 'string' && o.label.trim()) {
    const label = o.label
      .replace(/\(\s*\?\s*\)/g, '')
      .replace(/\s+/g, ' ')
      .trim()
    if (label && label !== '?') el.label = label
  }
  if (HATCHES.has(o.hatch as string)) {
    el.hatch = o.hatch as DrawingElement['hatch']
  }
  const sw = finite(o.strokeWidth)
  if (sw != null && sw > 0) el.strokeWidth = Math.min(4, sw)
  // Mora imati geometriju
  if (!(el.w || el.h || el.r)) {
    if (kind === 'node' || kind === 'hardware' || kind === 'fixture') {
      el.r = 2.5
    } else {
      return null
    }
  }
  return el
}

function sanitizeRoute(raw: unknown, index: number): DrawingRoute | null {
  if (typeof raw !== 'object' || raw === null) return null
  const o = raw as Record<string, unknown>
  const ptsRaw = Array.isArray(o.points) ? o.points : []
  const points = ptsRaw
    .map((p) => {
      if (typeof p !== 'object' || p === null) return null
      const pp = p as Record<string, unknown>
      const x = finite(pp.x)
      const y = finite(pp.y)
      if (x == null || y == null) return null
      return { x, y }
    })
    .filter((p): p is { x: number; y: number } => p != null)
  if (points.length < 2) return null
  const kind = ROUTE_KINDS.has(o.kind as PlanRouteKind)
    ? (o.kind as PlanRouteKind)
    : 'other'
  const id =
    typeof o.id === 'string' && o.id.trim()
      ? slug(o.id, `route-${index + 1}`)
      : `route-${index + 1}`
  const route: DrawingRoute = { id, kind, points }
  if (typeof o.label === 'string' && o.label.trim()) {
    const label = o.label
      .replace(/\(\s*\?\s*\)/g, '')
      .replace(/\s+/g, ' ')
      .trim()
    if (label && label !== '?') route.label = label
  }
  if (typeof o.viewId === 'string' && o.viewId.trim()) route.viewId = o.viewId.trim()
  const fall = finite(o.fallPercent)
  if (fall != null && fall > 0) route.fallPercent = Math.min(5, fall)
  return route
}

function sanitizeDimension(raw: unknown, index: number): DrawingDimension | null {
  if (typeof raw !== 'object' || raw === null) return null
  const o = raw as Record<string, unknown>
  const x1 = finite(o.x1)
  const y1 = finite(o.y1)
  const x2 = finite(o.x2)
  const y2 = finite(o.y2)
  const valueCm = finite(o.valueCm)
  if (x1 == null || y1 == null || x2 == null || y2 == null || valueCm == null || !(valueCm > 0)) {
    return null
  }
  const orientation = o.orientation === 'v' ? 'v' : 'h'
  const offset = finite(o.offset) ?? (orientation === 'h' ? -28 : -32)
  const id =
    typeof o.id === 'string' && o.id.trim()
      ? slug(o.id, `dim-${index + 1}`)
      : `dim-${index + 1}`
  const dim: DrawingDimension = { id, orientation, x1, y1, x2, y2, offset, valueCm }
  if (typeof o.label === 'string' && o.label.trim()) {
    const label = o.label
      .replace(/\(\s*\?\s*\)/g, '')
      .replace(/\s+/g, ' ')
      .trim()
    if (label && label !== '?') dim.label = label
  }
  return dim
}

function sanitizeAnnotation(raw: unknown, index: number): DrawingAnnotation | null {
  if (typeof raw !== 'object' || raw === null) return null
  const o = raw as Record<string, unknown>
  const x = finite(o.x)
  const y = finite(o.y)
  const text =
    typeof o.text === 'string'
      ? o.text
          .replace(/\(\s*\?\s*\)/g, '')
          .replace(/\s+/g, ' ')
          .trim()
      : ''
  if (x == null || y == null || !text || text === '?') return null
  const id =
    typeof o.id === 'string' && o.id.trim()
      ? slug(o.id, `ann-${index + 1}`)
      : `ann-${index + 1}`
  const ann: DrawingAnnotation = { id, x, y, text }
  if (
    o.kind === 'note' ||
    o.kind === 'legend' ||
    o.kind === 'warning' ||
    o.kind === 'section'
  ) {
    ann.kind = o.kind
  }
  return ann
}

function sanitizeView(raw: unknown, index: number): DrawingView | null {
  if (typeof raw !== 'object' || raw === null) return null
  const o = raw as Record<string, unknown>
  const title =
    typeof o.title === 'string' && o.title.trim()
      ? o.title.trim()
      : `Pogled ${index + 1}`
  const viewMode = VIEW_MODES.has(o.viewMode as DrawingViewMode)
    ? (o.viewMode as DrawingViewMode)
    : 'other'
  const id =
    typeof o.id === 'string' && o.id.trim()
      ? slug(o.id, `view-${index + 1}`)
      : `view-${index + 1}`
  const elements = (Array.isArray(o.elements) ? o.elements : [])
    .map((e, i) => sanitizeElement(e, i))
    .filter((e): e is DrawingElement => e != null)
  const routes = (Array.isArray(o.routes) ? o.routes : [])
    .map((r, i) => sanitizeRoute(r, i))
    .filter((r): r is DrawingRoute => r != null)
  const dimensions = (Array.isArray(o.dimensions) ? o.dimensions : [])
    .map((d, i) => sanitizeDimension(d, i))
    .filter((d): d is DrawingDimension => d != null)
  const annotations = (Array.isArray(o.annotations) ? o.annotations : [])
    .map((a, i) => sanitizeAnnotation(a, i))
    .filter((a): a is DrawingAnnotation => a != null)
  if (!elements.length && !routes.length && !dimensions.length && !annotations.length) {
    return null
  }
  return { id, title, viewMode, elements, routes, dimensions, annotations }
}

/** Whitelist sanitize AI drawingPlan. */
export function sanitizeDrawingPlan(raw: unknown): DrawingPlan | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined
  const o = raw as Record<string, unknown>
  const viewsIn = Array.isArray(o.views) ? o.views : []
  const views = viewsIn
    .map((v, i) => sanitizeView(v, i))
    .filter((v): v is DrawingView => v != null)
  if (!views.length) return undefined
  const title =
    typeof o.title === 'string' && o.title.trim()
      ? o.title.trim()
      : views[0]?.title || 'AI tehnički nacrt'
  const legend = Array.isArray(o.legend)
    ? o.legend.filter((x): x is string => typeof x === 'string' && x.trim().length > 0).map((s) => s.trim())
    : undefined
  const notes = Array.isArray(o.notes)
    ? o.notes.filter((x): x is string => typeof x === 'string' && x.trim().length > 0).map((s) => s.trim())
    : undefined
  const plan: DrawingPlan = { version: 1, title, views }
  if (legend?.length) plan.legend = legend
  if (notes?.length) plan.notes = notes
  return plan
}

/** Zamijeni po view id (novi AI nacrt ima prioritet). */
export function mergeDrawingPlans(
  base: DrawingPlan | undefined,
  patch: DrawingPlan | undefined,
): DrawingPlan | undefined {
  const a = sanitizeDrawingPlan(base)
  const b = sanitizeDrawingPlan(patch)
  if (!a && !b) return undefined
  if (!a) return b
  if (!b) return a
  const map = new Map(a.views.map((v) => [v.id, v]))
  for (const v of b.views) map.set(v.id, v)
  return {
    version: 1,
    title: b.title || a.title,
    views: [...map.values()],
    legend: b.legend?.length ? b.legend : a.legend,
    notes: [...(a.notes ?? []), ...(b.notes ?? [])].slice(0, 24),
  }
}

export function drawingPlanHasContent(plan: DrawingPlan | undefined): boolean {
  return Boolean(plan && plan.views.length > 0)
}

/** Izvuci planOverlays iz drawingPlan (kompatibilnost sa starim rendererom). */
export function drawingPlanToOverlays(plan: DrawingPlan | undefined): PlanOverlays {
  if (!plan) return { routes: [], marks: [] }
  const routes: PlanOverlays['routes'] = []
  const marks: PlanOverlays['marks'] = []
  for (const view of plan.views) {
    for (const r of view.routes) {
      routes.push({
        id: r.id,
        kind: r.kind,
        viewId: r.viewId || view.id,
        points: r.points,
        label: r.label,
        fallPercent: r.fallPercent,
      })
    }
    for (const a of view.annotations) {
      marks.push({
        id: a.id,
        viewId: view.id,
        x: a.x,
        y: a.y,
        text: a.text,
      })
    }
  }
  // Top-level routes might be nested only in views — also collect from first view if shared
  return { routes, marks }
}

function defaultHatch(kind: DrawingElementKind): DrawingElement['hatch'] {
  if (kind === 'foundation' || kind === 'slab') return 'concrete'
  if (kind === 'post' || kind === 'leaf' || kind === 'profile' || kind === 'hardware') {
    return 'steel'
  }
  return 'none'
}

function defaultStroke(kind: DrawingElementKind): number {
  if (kind === 'wall' || kind === 'foundation' || kind === 'slab') return 2.0
  if (kind === 'post' || kind === 'leaf') return 1.55
  return 1.15
}

function rotatedRectPoints(
  x: number,
  y: number,
  w: number,
  h: number,
  deg: number,
): Array<{ x: number; y: number }> {
  const cx = x + w / 2
  const cy = y + h / 2
  const rad = (deg * Math.PI) / 180
  const cos = Math.cos(rad)
  const sin = Math.sin(rad)
  const corners = [
    { x: x, y: y },
    { x: x + w, y: y },
    { x: x + w, y: y + h },
    { x: x, y: y + h },
  ]
  return corners.map((p) => {
    const dx = p.x - cx
    const dy = p.y - cy
    return { x: cx + dx * cos - dy * sin, y: cy + dx * sin + dy * cos }
  })
}

function elementToShapes(el: DrawingElement): PlanShape[] {
  const ink = '#111111'
  const hatch = el.hatch ?? defaultHatch(el.kind)
  const sw = el.strokeWidth ?? defaultStroke(el.kind)
  const out: PlanShape[] = []

  if (el.r && el.r > 0 && !(el.w && el.h)) {
    out.push({
      kind: 'circle',
      id: el.id,
      cx: el.x,
      cy: el.y,
      r: el.r,
      fill: '#fff',
      stroke: ink,
      strokeWidth: sw,
    })
  } else {
    const w = el.w ?? (el.r ? el.r * 2 : 4)
    const h = el.h ?? (el.r ? el.r * 2 : 4)
    const rot = el.rotationDeg ?? 0
    if (Math.abs(rot) > 0.5) {
      out.push({
        kind: 'poly',
        id: el.id,
        points: rotatedRectPoints(el.x, el.y, w, h, rot),
        fill: '#fff',
        stroke: ink,
        strokeWidth: sw,
      })
    } else {
      out.push({
        kind: 'rect',
        id: el.id,
        x: el.x,
        y: el.y,
        w,
        h,
        fill: '#fff',
        stroke: ink,
        strokeWidth: sw,
        hatch: hatch === 'none' ? undefined : hatch,
      })
    }
  }

  if (el.label?.trim()) {
    const lx = el.x + (el.w ?? el.r ?? 2) / 2
    const ly = el.y + (el.h ?? el.r ?? 2) / 2
    out.push({
      kind: 'text',
      id: `${el.id}-lbl`,
      x: lx,
      y: ly,
      text: el.label.trim(),
      size: 9,
      anchor: 'middle',
    })
  }
  return out
}

function routeToShapes(route: DrawingRoute): PlanShape[] {
  const style = ROUTE_STYLE[route.kind] ?? ROUTE_STYLE.other
  const out: PlanShape[] = [
    {
      kind: 'polyline',
      id: `dp-route-${route.id}`,
      points: route.points,
      stroke: '#111',
      strokeWidth: style.strokeWidth,
      dash: style.dash,
      arrow: style.arrow || route.kind === 'drain',
    },
  ]
  const mid = route.points[Math.floor((route.points.length - 1) / 2)]
  const fall =
    route.kind === 'drain' && route.fallPercent
      ? ` pad ${String(route.fallPercent).replace('.', ',')}%`
      : ''
  const label = route.label?.trim() || (route.kind !== 'other' ? `${route.kind}${fall}` : fall.trim())
  if (mid && label) {
    out.push({
      kind: 'text',
      id: `dp-route-lbl-${route.id}`,
      x: mid.x + 4,
      y: mid.y - 4,
      text: label,
      size: 10,
      anchor: 'start',
    })
  }
  return out
}

function expandBox(
  box: { minX: number; minY: number; maxX: number; maxY: number },
  x: number,
  y: number,
  pad = 0,
): void {
  box.minX = Math.min(box.minX, x - pad)
  box.minY = Math.min(box.minY, y - pad)
  box.maxX = Math.max(box.maxX, x + pad)
  box.maxY = Math.max(box.maxY, y + pad)
}

/** Bounding box viewa (cm) uključujući elemente, trase, kote, oznake. */
export function drawingViewBounds(view: DrawingView): {
  minX: number
  minY: number
  maxX: number
  maxY: number
  w: number
  h: number
} {
  const box = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity }
  for (const el of view.elements) {
    if (el.r && !(el.w && el.h)) {
      expandBox(box, el.x, el.y, el.r)
    } else {
      const w = el.w ?? 4
      const h = el.h ?? 4
      expandBox(box, el.x, el.y)
      expandBox(box, el.x + w, el.y + h)
    }
  }
  for (const r of view.routes) {
    for (const p of r.points) expandBox(box, p.x, p.y, 4)
  }
  for (const d of view.dimensions) {
    expandBox(box, d.x1, d.y1)
    expandBox(box, d.x2, d.y2)
    if (d.orientation === 'h') {
      expandBox(box, d.x1, d.y1 + d.offset, 16)
      expandBox(box, d.x2, d.y2 + d.offset, 16)
    } else {
      expandBox(box, d.x1 + d.offset, d.y1, 40)
      expandBox(box, d.x2 + d.offset, d.y2, 40)
    }
  }
  for (const a of view.annotations) {
    expandBox(box, a.x, a.y, 8)
    expandBox(box, a.x + Math.max(40, a.text.length * 5.5), a.y + 6)
  }
  if (!Number.isFinite(box.minX)) {
    return { minX: 0, minY: 0, maxX: 100, maxY: 80, w: 100, h: 80 }
  }
  const margin = 28
  return {
    minX: box.minX - margin,
    minY: box.minY - margin,
    maxX: box.maxX + margin,
    maxY: box.maxY + margin,
    w: box.maxX - box.minX + margin * 2,
    h: box.maxY - box.minY + margin * 2,
  }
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

/** Convert jednog AI viewa u PlanView (cm, origin u donjem-lijevom sadržaju). */
export function drawingViewToPlanView(view: DrawingView, legend?: string[]): PlanView {
  const shapes: PlanShape[] = []
  for (const el of view.elements) shapes.push(...elementToShapes(el))
  for (const r of view.routes) shapes.push(...routeToShapes(r))
  for (const a of view.annotations) {
    shapes.push({
      kind: 'text',
      id: `dp-ann-${a.id}`,
      x: a.x,
      y: a.y,
      text: a.kind === 'warning' ? `Upozorenje: ${a.text}` : a.text,
      size: a.kind === 'legend' ? 9 : 10,
      anchor: 'start',
    })
  }

  const bounds = drawingViewBounds(view)
  // Legenda ispod sadržaja
  if (legend?.length) {
    let ly = bounds.maxY - 8
    shapes.push({
      kind: 'text',
      id: `dp-leg-title-${view.id}`,
      x: bounds.minX + 4,
      y: ly,
      text: 'LEGENDA',
      size: 9,
      anchor: 'start',
    })
    ly += 8
    legend.slice(0, 8).forEach((line, i) => {
      shapes.push({
        kind: 'text',
        id: `dp-leg-${view.id}-${i}`,
        x: bounds.minX + 4,
        y: ly + i * 8,
        text: line,
        size: 9,
        anchor: 'start',
      })
    })
    bounds.maxY = ly + legend.slice(0, 8).length * 8 + 12
    bounds.h = bounds.maxY - bounds.minY
  }

  const dims: PlanDimension[] = view.dimensions.map((d) => ({
    id: d.id,
    orientation: d.orientation,
    x1: d.x1,
    y1: d.y1,
    x2: d.x2,
    y2: d.y2,
    offset: d.offset,
    valueCm: d.valueCm,
    label: d.label,
  }))

  const dx = bounds.minX
  const dy = bounds.minY
  return {
    id: view.id,
    title: view.title || view.viewMode,
    contentWidthCm: Math.max(40, bounds.w),
    contentHeightCm: Math.max(40, bounds.h),
    shapes: shiftShapes(shapes, dx, dy),
    dimensions: shiftDims(dims, dx, dy),
  }
}

/** Convert cijeli drawingPlan → PlanView[]. */
export function drawingPlanToPlanViews(plan: DrawingPlan): PlanView[] {
  return plan.views.map((v, i) =>
    drawingViewToPlanView(v, i === 0 ? plan.legend : undefined),
  )
}
