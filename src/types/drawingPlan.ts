/**
 * AI drawingPlan — glavni tehnički nacrt (projektant/crtač).
 * Matematika/cijene ostaju u computeModuleResult.
 */
import type { PlanRouteKind } from './project'

export type DrawingViewMode =
  | 'tlocrt'
  | 'izgled'
  | 'presjek'
  | 'sema'
  | 'detalj'
  | 'other'

export type DrawingElementKind =
  | 'wall'
  | 'post'
  | 'leaf'
  | 'opening'
  | 'hardware'
  | 'fixture'
  | 'foundation'
  | 'slab'
  | 'profile'
  | 'node'
  | 'other'

export interface DrawingElement {
  id: string
  kind: DrawingElementKind
  x: number
  y: number
  /** Širina (cm); za krugove koristi r. */
  w?: number
  h?: number
  /** Poluprečnik (cm) — stub okrugli / dozna. */
  r?: number
  rotationDeg?: number
  label?: string
  hatch?: 'concrete' | 'steel' | 'soil' | 'none'
  strokeWidth?: number
}

export interface DrawingRoute {
  id: string
  kind: PlanRouteKind
  points: Array<{ x: number; y: number }>
  label?: string
  fallPercent?: number
  /** Ciljni view id unutar drawingPlan.views. */
  viewId?: string
}

export interface DrawingDimension {
  id: string
  orientation: 'h' | 'v'
  x1: number
  y1: number
  x2: number
  y2: number
  offset: number
  valueCm: number
  label?: string
}

export interface DrawingAnnotation {
  id: string
  x: number
  y: number
  text: string
  kind?: 'note' | 'legend' | 'warning' | 'section'
}

export interface DrawingView {
  id: string
  title: string
  viewMode: DrawingViewMode
  elements: DrawingElement[]
  routes: DrawingRoute[]
  dimensions: DrawingDimension[]
  annotations: DrawingAnnotation[]
}

/** Glavni AI nacrt — aktivan nakon Primijeni odabrano. */
export interface DrawingPlan {
  version: 1
  title: string
  views: DrawingView[]
  legend?: string[]
  notes?: string[]
}

export const EMPTY_DRAWING_PLAN: DrawingPlan = {
  version: 1,
  title: '',
  views: [],
}
