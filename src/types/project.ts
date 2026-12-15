export type ModuleId = 'gateFence' | 'fireplace' | 'painting'

export type GateLeafMode = 'single' | 'double' | 'fence' | 'sliding'
export type SlatOrientation = 'vertical' | 'horizontal'

export interface SceneLayers {
  gate: boolean
  wheelsRail: boolean
  postsGuides: boolean
  concrete: boolean
  dimensions: boolean
}

export interface GateFenceParams {
  mode: GateLeafMode
  /** Širina otvora / ukupna širina (cm). */
  widthCm: number
  heightCm: number
  postSizeCm: number
  postThicknessCm: number
  /** Debljina stijenke rama/stubova (mm). */
  wallThicknessMm: number
  frameProfileCm: number
  frameThicknessCm: number
  slatWidthCm: number
  slatThicknessCm: number
  /** Debljina stijenke ispune (mm), npr. 1.5 za Cijev 20×20×1.5 mm. */
  fillWallThicknessMm: number
  slatGapCm: number
  slatOrientation: SlatOrientation
  stockLengthCm: number
  hingeCountPerLeaf: number
  /** Dužina šine / betonske trake (cm). 0 = automatski 2× širina otvora. */
  railLengthCm: number
  wheelCount: number
  /** Širina betonske trake ispod šine (cm). 0 = default 35. */
  stripWidthCm: number
  /** Dubina betonske trake ispod šine (cm). 0 = default 35. */
  stripDepthCm: number
  /** Poprečni presjek temelja stuba — širina (cm). 0 = max(30, stub+10). */
  postFootingWidthCm: number
  /** Poprečni presjek temelja stuba — dužina (cm). 0 = kvadrat (= širina). */
  postFootingLengthCm: number
  /** Dubina ukopa / temelja stuba (cm). 0 = default 50. */
  postEmbedDepthCm: number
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
  wastePercent?: number
  note?: string
}

export interface CutListItem {
  id: string
  label: string
  lengthCm: number
  count: number
  fromStockCm: number
  perStock?: number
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
  animationPlaying: boolean
  /** 0 = zatvoreno, 100 = potpuno otvoreno. */
  gateOpenPercent: number
  layers: SceneLayers
  /**
   * true = korisnik je ručno mijenjao profile/stijenku/šinu/točkiće;
   * false = auto-preporuka aktivna pri promjeni dimenzija/tipa.
   */
  gateProfileManual: boolean
}

export const DEFAULT_LAYERS: SceneLayers = {
  gate: true,
  wheelsRail: true,
  postsGuides: true,
  concrete: true,
  dimensions: true,
}

export const DEFAULT_GATE_FENCE: GateFenceParams = {
  mode: 'double',
  widthCm: 300,
  heightCm: 180,
  postSizeCm: 8,
  postThicknessCm: 8,
  wallThicknessMm: 2,
  frameProfileCm: 4,
  frameThicknessCm: 4,
  slatWidthCm: 8,
  slatThicknessCm: 2,
  fillWallThicknessMm: 1.5,
  slatGapCm: 4,
  slatOrientation: 'vertical',
  stockLengthCm: 600,
  hingeCountPerLeaf: 3,
  railLengthCm: 0,
  wheelCount: 2,
  stripWidthCm: 0,
  stripDepthCm: 0,
  postFootingWidthCm: 0,
  postFootingLengthCm: 0,
  postEmbedDepthCm: 0,
  wastePercent: 8,
}

/** Preporučeni defaulti za kliznu kapiju (npr. 400×150, ram 60×40, ispuna 20×20). */
export const DEFAULT_SLIDING_GATE: Partial<GateFenceParams> = {
  mode: 'sliding',
  widthCm: 400,
  heightCm: 150,
  postSizeCm: 8,
  postThicknessCm: 8,
  wallThicknessMm: 2,
  frameProfileCm: 6,
  frameThicknessCm: 4,
  slatWidthCm: 2,
  slatThicknessCm: 2,
  fillWallThicknessMm: 1.5,
  slatGapCm: 8,
  slatOrientation: 'vertical',
  stockLengthCm: 600,
  hingeCountPerLeaf: 0,
  railLengthCm: 800,
  wheelCount: 2,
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
