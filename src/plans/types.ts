import type { CutListItem, MaterialLine, ModuleId } from '../types/project'

export interface PlanPoint {
  x: number
  y: number
}

export interface PlanRect {
  kind: 'rect'
  id: string
  x: number
  y: number
  w: number
  h: number
  fill: string
  stroke: string
  strokeWidth?: number
  /** Šrafura (npr. beton / tlo) — koristi pattern u SVG rendereru. */
  hatch?: 'concrete' | 'steel' | 'soil' | 'none'
  label?: string
}

export interface PlanLine {
  kind: 'line'
  id: string
  x1: number
  y1: number
  x2: number
  y2: number
  stroke: string
  strokeWidth?: number
  dash?: string
  /** Strelica na kraju linije (smjer). */
  arrow?: boolean
}

export interface PlanPoly {
  kind: 'poly'
  id: string
  points: PlanPoint[]
  fill: string
  stroke: string
  strokeWidth?: number
}

/** Otvorena polilinija — trase instalacija (voda/odvod/struja). */
export interface PlanPolyline {
  kind: 'polyline'
  id: string
  points: PlanPoint[]
  stroke: string
  strokeWidth?: number
  dash?: string
  /** Strelica na zadnjem segmentu (npr. pad odvoda). */
  arrow?: boolean
}

export interface PlanCircle {
  kind: 'circle'
  id: string
  cx: number
  cy: number
  r: number
  fill: string
  stroke: string
  strokeWidth?: number
}

export interface PlanText {
  kind: 'text'
  id: string
  x: number
  y: number
  text: string
  size?: number
  anchor?: 'start' | 'middle' | 'end'
}

export type PlanShape = PlanRect | PlanLine | PlanPoly | PlanPolyline | PlanCircle | PlanText

export interface PlanDimension {
  id: string
  /** Horizontal ili vertikalna kota u cm-koordinatama nacrta. */
  orientation: 'h' | 'v'
  x1: number
  y1: number
  x2: number
  y2: number
  /** Offset kote od objekta (px u cm-prostoru). */
  offset: number
  valueCm: number
  label?: string
}

export interface PlanView {
  id: string
  title: string
  /** Lokalni bounding box sadržaja (cm). */
  contentWidthCm: number
  contentHeightCm: number
  shapes: PlanShape[]
  dimensions: PlanDimension[]
}

/** Red u katalog-tabeli (kao KIT / R1 / temelj u tehničkom listu). */
export type CatalogRow = string[]

export interface ProjectPlan {
  projectName: string
  moduleId: ModuleId
  moduleLabel: string
  generatedAt: string
  summary: string[]
  materials: MaterialLine[]
  cutList: CutListItem[]
  views: PlanView[]
  scaleNote: string
  /** Zaglavlja katalog-tabele (FAAC-stil). */
  catalogHeaders?: string[]
  /** Redovi katalog-tabele — aktivni projekat + orijentacione klase. */
  catalogRows?: CatalogRow[]
  /** Potpis ispod hero 3D trake. */
  heroCaption?: string
}
