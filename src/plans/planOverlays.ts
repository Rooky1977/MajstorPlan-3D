/**
 * SSOT / AI overlay trase → PlanShape u postojećem CAD stilu (crno-bijelo).
 */
import type { PlanOverlays, PlanRouteKind, PlanRouteOverlay, PlanMarkOverlay } from '../types/project'
import type { PlanShape, PlanView } from './types'

function formatFall(v: number): string {
  const r = Math.round(v * 10) / 10
  return Number.isInteger(r) ? String(r) : r.toFixed(1).replace('.', ',')
}

const INK = '#111'

const ROUTE_STYLE: Record<
  PlanRouteKind,
  { strokeWidth: number; dash?: string; arrow: boolean; labelPrefix: string; legend: string }
> = {
  coldWater: { strokeWidth: 1.55, arrow: false, labelPrefix: 'HV Ø20', legend: 'HV — hladna voda (puna)' },
  hotWater: {
    strokeWidth: 1.55,
    dash: '7 3',
    arrow: false,
    labelPrefix: 'TV Ø20',
    legend: 'TV — topla voda (isprekidana)',
  },
  drain: {
    strokeWidth: 1.75,
    dash: '9 4',
    arrow: true,
    labelPrefix: 'ODVOD Ø110',
    legend: 'Odvod + strelica toka / pad %',
  },
  electrical: {
    strokeWidth: 1.35,
    dash: '2 3',
    arrow: false,
    labelPrefix: 'E PP-Y',
    legend: 'Elektro trasa (kabl)',
  },
  other: { strokeWidth: 1.25, dash: '4 3', arrow: false, labelPrefix: '', legend: 'Ostalo' },
}

function finitePoints(points: PlanRouteOverlay['points']): Array<{ x: number; y: number }> {
  return points.filter(
    (p) =>
      typeof p?.x === 'number' &&
      typeof p?.y === 'number' &&
      Number.isFinite(p.x) &&
      Number.isFinite(p.y),
  )
}

function midPoint(pts: Array<{ x: number; y: number }>): { x: number; y: number } | null {
  if (pts.length < 2) return null
  const mid = Math.floor((pts.length - 1) / 2)
  const a = pts[mid]
  const b = pts[Math.min(mid + 1, pts.length - 1)]
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
}

function routeMatchesView(route: PlanRouteOverlay, view: PlanView, primaryId: string): boolean {
  const target = (route.viewId ?? '').trim()
  if (!target) return view.id === primaryId
  return view.id === target
}

function markMatchesView(mark: PlanMarkOverlay, view: PlanView, primaryId: string): boolean {
  const target = (mark.viewId ?? '').trim()
  if (!target) return view.id === primaryId
  return view.id === target
}

function primaryFloorViewId(views: PlanView[]): string {
  return (
    views.find((v) =>
      /plan|bath-plan|elec-plan|top/i.test(v.id) || /tlocrt/i.test(v.title),
    )?.id ?? views[0]?.id ?? 'plan'
  )
}

/** Pretvori overlay u CAD shapes za jedan view. */
export function shapesFromOverlaysForView(
  overlays: PlanOverlays | undefined,
  view: PlanView,
  primaryId: string,
): PlanShape[] {
  if (!overlays) return []
  const out: PlanShape[] = []
  const ink = INK

  for (const route of overlays.routes ?? []) {
    if (!routeMatchesView(route, view, primaryId)) continue
    const pts = finitePoints(route.points ?? [])
    if (pts.length < 2) continue
    const style = ROUTE_STYLE[route.kind] ?? ROUTE_STYLE.other
    out.push({
      kind: 'polyline',
      id: `ov-route-${route.id}`,
      points: pts,
      stroke: ink,
      strokeWidth: style.strokeWidth,
      dash: style.dash,
      arrow: style.arrow || route.kind === 'drain',
    })
    const mid = midPoint(pts)
    const fall =
      route.kind === 'drain' && typeof route.fallPercent === 'number' && route.fallPercent > 0
        ? ` pad ${formatFall(route.fallPercent)}%`
        : ''
    const label =
      route.label?.trim() ||
      (style.labelPrefix ? `${style.labelPrefix}${fall}` : fall.trim())
    if (mid && label) {
      out.push({
        kind: 'text',
        id: `ov-route-lbl-${route.id}`,
        x: mid.x + 4,
        y: mid.y - 4,
        text: label,
        size: 10,
        anchor: 'start',
      })
    }
  }

  for (const mark of overlays.marks ?? []) {
    if (!markMatchesView(mark, view, primaryId)) continue
    if (!Number.isFinite(mark.x) || !Number.isFinite(mark.y)) continue
    const text = (mark.text ?? '').trim()
    if (!text) continue
    out.push({
      kind: 'circle',
      id: `ov-mark-dot-${mark.id}`,
      cx: mark.x,
      cy: mark.y,
      r: 2.2,
      fill: '#fff',
      stroke: ink,
      strokeWidth: 1.1,
    })
    out.push({
      kind: 'text',
      id: `ov-mark-${mark.id}`,
      x: mark.x + 6,
      y: mark.y + 3,
      text,
      size: 10,
      anchor: 'start',
    })
  }

  return out
}

/** Ubaci overlay shapes u views; proširi content box ako treba + legenda. */
export function applyOverlaysToViews(
  views: PlanView[],
  overlays: PlanOverlays | undefined,
): PlanView[] {
  if (!overlays || ((!overlays.routes || !overlays.routes.length) && (!overlays.marks || !overlays.marks.length))) {
    return views
  }
  const primaryId = primaryFloorViewId(views)
  const kindsPresent = new Set(
    (overlays.routes ?? []).map((r) => r.kind).filter(Boolean) as PlanRouteKind[],
  )
  return views.map((view) => {
    const extra = shapesFromOverlaysForView(overlays, view, primaryId)
    if (!extra.length) return view

    // Diskretna legenda trasa u uglu (samo tlocrt / primarni view)
    if (view.id === primaryId && kindsPresent.size > 0) {
      let ly = view.contentHeightCm + 10
      const lx = 8
      extra.push({
        kind: 'text',
        id: 'ov-legend-title',
        x: lx,
        y: ly,
        text: 'LEGENDA TRASA',
        size: 9,
        anchor: 'start',
      })
      ly += 8
      for (const kind of kindsPresent) {
        const style = ROUTE_STYLE[kind] ?? ROUTE_STYLE.other
        extra.push({
          kind: 'line',
          id: `ov-leg-line-${kind}`,
          x1: lx,
          y1: ly,
          x2: lx + 18,
          y2: ly,
          stroke: INK,
          strokeWidth: style.strokeWidth,
          dash: style.dash,
          arrow: style.arrow,
        })
        extra.push({
          kind: 'text',
          id: `ov-leg-txt-${kind}`,
          x: lx + 22,
          y: ly + 2,
          text: style.legend,
          size: 9,
          anchor: 'start',
        })
        ly += 9
      }
    }

    let maxX = view.contentWidthCm
    let maxY = view.contentHeightCm
    for (const s of extra) {
      if (s.kind === 'polyline' || s.kind === 'poly') {
        for (const p of s.points) {
          maxX = Math.max(maxX, p.x + 24)
          maxY = Math.max(maxY, p.y + 16)
        }
      } else if (s.kind === 'text') {
        maxX = Math.max(maxX, s.x + 100)
        maxY = Math.max(maxY, s.y + 14)
      } else if (s.kind === 'circle') {
        maxX = Math.max(maxX, s.cx + s.r + 8)
        maxY = Math.max(maxY, s.cy + s.r + 8)
      } else if (s.kind === 'line') {
        maxX = Math.max(maxX, s.x1, s.x2)
        maxY = Math.max(maxY, s.y1, s.y2)
      }
    }
    return {
      ...view,
      shapes: [...view.shapes, ...extra],
      contentWidthCm: Math.max(view.contentWidthCm, maxX + 8),
      contentHeightCm: Math.max(view.contentHeightCm, maxY + 12),
    }
  })
}

/** Sanitizacija overlay objekta iz AI / storage. */
export function sanitizePlanOverlays(raw: unknown): PlanOverlays {
  if (typeof raw !== 'object' || raw === null) return { routes: [], marks: [] }
  const o = raw as Record<string, unknown>
  const routesIn = Array.isArray(o.routes) ? o.routes : []
  const marksIn = Array.isArray(o.marks) ? o.marks : []
  const kinds = new Set<PlanRouteKind>(['coldWater', 'hotWater', 'drain', 'electrical', 'other'])

  const routes: PlanRouteOverlay[] = []
  for (let i = 0; i < routesIn.length; i++) {
    const r = routesIn[i]
    if (typeof r !== 'object' || r === null) continue
    const rr = r as Record<string, unknown>
    const ptsRaw = Array.isArray(rr.points) ? rr.points : []
    const points = ptsRaw
      .map((p) => {
        if (typeof p !== 'object' || p === null) return null
        const pp = p as Record<string, unknown>
        const x = typeof pp.x === 'number' ? pp.x : Number(pp.x)
        const y = typeof pp.y === 'number' ? pp.y : Number(pp.y)
        if (!Number.isFinite(x) || !Number.isFinite(y)) return null
        return { x, y }
      })
      .filter((p): p is { x: number; y: number } => p != null)
    if (points.length < 2) continue
    const kind = kinds.has(rr.kind as PlanRouteKind) ? (rr.kind as PlanRouteKind) : 'other'
    const id =
      typeof rr.id === 'string' && rr.id.trim() ? rr.id.trim() : `route-${i + 1}`
    const item: PlanRouteOverlay = { id, kind, points }
    if (typeof rr.viewId === 'string' && rr.viewId.trim()) item.viewId = rr.viewId.trim()
    if (typeof rr.label === 'string' && rr.label.trim()) item.label = rr.label.trim()
    if (typeof rr.fallPercent === 'number' && Number.isFinite(rr.fallPercent) && rr.fallPercent > 0) {
      item.fallPercent = rr.fallPercent
    }
    routes.push(item)
  }

  const marks: PlanMarkOverlay[] = []
  for (let i = 0; i < marksIn.length; i++) {
    const m = marksIn[i]
    if (typeof m !== 'object' || m === null) continue
    const mm = m as Record<string, unknown>
    const x = typeof mm.x === 'number' ? mm.x : Number(mm.x)
    const y = typeof mm.y === 'number' ? mm.y : Number(mm.y)
    const text = typeof mm.text === 'string' ? mm.text.trim() : ''
    if (!Number.isFinite(x) || !Number.isFinite(y) || !text) continue
    const id = typeof mm.id === 'string' && mm.id.trim() ? mm.id.trim() : `mark-${i + 1}`
    const item: PlanMarkOverlay = { id, x, y, text }
    if (typeof mm.viewId === 'string' && mm.viewId.trim()) item.viewId = mm.viewId.trim()
    marks.push(item)
  }

  return { routes, marks }
}

/** Spoji overlay patch: novi id zamijeni stari, inače dodaj. */
export function mergePlanOverlays(
  base: PlanOverlays | undefined,
  patch: PlanOverlays | undefined,
): PlanOverlays {
  const a = sanitizePlanOverlays(base ?? { routes: [], marks: [] })
  const b = sanitizePlanOverlays(patch ?? { routes: [], marks: [] })
  const routes = [...a.routes]
  for (const r of b.routes) {
    const i = routes.findIndex((x) => x.id === r.id)
    if (i >= 0) routes[i] = r
    else routes.push(r)
  }
  const marks = [...a.marks]
  for (const m of b.marks) {
    const i = marks.findIndex((x) => x.id === m.id)
    if (i >= 0) marks[i] = m
    else marks.push(m)
  }
  return { routes, marks }
}
