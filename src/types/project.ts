export type ModuleId = 'gateFence' | 'fireplace' | 'painting'

export type GateLeafMode = 'single' | 'double' | 'fence'

export interface GateFenceParams {
  mode: GateLeafMode
  widthCm: number
  heightCm: number
  postSizeCm: number
  postThicknessCm: number
  frameProfileCm: number
  frameThicknessCm: number
  slatWidthCm: number
  slatThicknessCm: number
  slatGapCm: number
  stockLengthCm: number
  hingeCountPerLeaf: number
  wastePercent: number
}

export interface FireplaceParams {
  widthCm: number
  depthCm: number
  heightCm: number
  brickLengthCm: number
  brickWidthCm: number
  brickHeightCm: number
  jointCm: number
  fireboxWidthCm: number
  fireboxHeightCm: number
  fireboxDepthCm: number
  chamotteThicknessCm: number
  chimneyHeightCm: number
  chimneyOuterCm: number
  chimneyInnerCm: number
  includeHood: boolean
  wastePercent: number
}

export interface PaintingParams {
  roomLengthM: number
  roomWidthM: number
  roomHeightM: number
  useDirectArea: boolean
  wallAreaM2: number
  ceilingAreaM2: number
  paintCeiling: boolean
  doorCount: number
  doorWidthM: number
  doorHeightM: number
  windowCount: number
  windowWidthM: number
  windowHeightM: number
  coats: number
  coverageM2PerLiter: number
  primerCoverageM2PerLiter: number
  usePrimer: boolean
  tapeRollsEstimate: number
  wastePercent: number
}

export interface MaterialLine {
  id: string
  name: string
  unit: string
  cleanQty: number
  wasteQty: number
  totalQty: number
  note?: string
}

export interface CutListItem {
  id: string
  label: string
  lengthCm: number
  count: number
  fromStockCm: number
  note?: string
}

export interface ModuleResult {
  materials: MaterialLine[]
  cutList: CutListItem[]
  summary: string[]
  extras: Record<string, number | string>
}

export interface ProjectState {
  name: string
  moduleId: ModuleId
  updatedAt: string
  gateFence: GateFenceParams
  fireplace: FireplaceParams
  painting: PaintingParams
  showDimensions: boolean
  showLayers: boolean
}

export const DEFAULT_GATE_FENCE: GateFenceParams = {
  mode: 'double',
  widthCm: 300,
  heightCm: 180,
  postSizeCm: 8,
  postThicknessCm: 8,
  frameProfileCm: 4,
  frameThicknessCm: 4,
  slatWidthCm: 8,
  slatThicknessCm: 2,
  slatGapCm: 4,
  stockLengthCm: 600,
  hingeCountPerLeaf: 3,
  wastePercent: 8,
}

export const DEFAULT_FIREPLACE: FireplaceParams = {
  widthCm: 140,
  depthCm: 70,
  heightCm: 160,
  brickLengthCm: 25,
  brickWidthCm: 12,
  brickHeightCm: 6.5,
  jointCm: 1,
  fireboxWidthCm: 60,
  fireboxHeightCm: 50,
  fireboxDepthCm: 40,
  chamotteThicknessCm: 4,
  chimneyHeightCm: 250,
  chimneyOuterCm: 40,
  chimneyInnerCm: 20,
  includeHood: true,
  wastePercent: 10,
}

export const DEFAULT_PAINTING: PaintingParams = {
  roomLengthM: 5,
  roomWidthM: 4,
  roomHeightM: 2.7,
  useDirectArea: false,
  wallAreaM2: 0,
  ceilingAreaM2: 0,
  paintCeiling: true,
  doorCount: 1,
  doorWidthM: 0.9,
  doorHeightM: 2.1,
  windowCount: 2,
  windowWidthM: 1.2,
  windowHeightM: 1.4,
  coats: 2,
  coverageM2PerLiter: 10,
  primerCoverageM2PerLiter: 12,
  usePrimer: true,
  tapeRollsEstimate: 2,
  wastePercent: 10,
}
