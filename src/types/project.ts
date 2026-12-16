import type { DrawingPlan } from './drawingPlan'

export type { DrawingPlan, DrawingView, DrawingElement, DrawingRoute } from './drawingPlan'
export { EMPTY_DRAWING_PLAN } from './drawingPlan'

export type ModuleId = 'gateFence' | 'fireplace' | 'painting' | 'bathroom' | 'electrical'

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
  /** Dužina šine / betonske trake (cm). 0 = automatski ≈ 1,4× širina otvora. */
  railLengthCm: number
  wheelCount: number
  /** Širina betonske trake ispod šine (cm). 0 = default 25. */
  stripWidthCm: number
  /** Dubina betonske trake ispod šine (cm). 0 = default 30. */
  stripDepthCm: number
  /** Poprečni presjek temelja stuba — širina (cm). 0 = max(30, stub+10). */
  postFootingWidthCm: number
  /** Poprečni presjek temelja stuba — dužina (cm). 0 = kvadrat (= širina). */
  postFootingLengthCm: number
  /** Dubina ukopa / temelja stuba (cm). 0 = default 50. */
  postEmbedDepthCm: number
  /**
   * Poseban / zaseban pješački ulaz uz glavnu kapiju (npr. klizna + bočni ulaz).
   * Zasebni stubovi, okvir i šarke — u specifikaciji i krojnoj listi bez duplih redova.
   */
  sideEntrance: boolean
  /** Širina posebnog ulaza (cm). 0 = auto 90 cm. */
  sideEntranceWidthCm: number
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
  /** Pečenje janjeta / ražanj — širi ložište + nosači. */
  lambSpit: boolean
  /** Bočni stolić za pripremu hrane. */
  sideTable: boolean
  /** Širina stolića (cm); 0 = auto 100 cm. */
  sideTableWidthCm: number
  /** Visina radne plohe stolića (cm); 0 = auto 90 cm. */
  sideTableHeightCm: number
  /** Donja betonska ploča ispod sklopa. */
  includeSlab: boolean
  /** Dužina ploče (cm); 0 = auto = ukupna širina + prepusti. */
  slabLengthCm: number
  /** Širina/dubina ploče (cm); 0 = auto. */
  slabWidthCm: number
  /** Debljina ploče (cm); 0 = auto 15 cm. */
  slabThicknessCm: number
  /**
   * Pečenjara iz šamotnih opeka (CAD: pepeo, pizza, drva, dvižna vrata, damper, zračnik).
   * Nacrt: prednji · bočni prerez · tlocrt · detalj opeklaganja.
   */
  pecenjara: boolean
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
  /** Suva gradnja — zatvaranje otvora / pregradni zid rigipsom. */
  drywallEnabled: boolean
  /** 1 = jednostrano, 2 = obostrano. */
  drywallSides: 1 | 2
  /** Širina otvora / pregrade (cm). */
  drywallWidthCm: number
  /** Visina otvora / pregrade (cm). */
  drywallHeightCm: number
  /** Standardna GKP ploča — širina cm (npr. 120). */
  drywallBoardWidthCm: number
  /** Standardna GKP ploča — visina cm (npr. 200 → 2,4 m²). */
  drywallBoardHeightCm: number
  /** Razmak CD profila (cm), standard 40. */
  drywallCdSpacingCm: number
  /** Dužina nabavne šipke UD/CD (cm), tipično 300. */
  drywallStockCm: number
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

/** Jedan komad u planu rezanja šipke. */
export interface StockPackPiece {
  id: string
  label: string
  lengthCm: number
}

/** Jedna šipka nakon 1D FFD packinga. */
export interface StockPackedBar {
  barIndex: number
  stockCm: number
  usedCm: number
  remnantCm: number
  pieces: StockPackPiece[]
}

/** Plan rezanja za jedan profil / dužinu šipke. */
export interface StockPackPlan {
  key: string
  profileLabel: string
  stockCm: number
  bars: StockPackedBar[]
  usableRemnants: { barIndex: number; remnantCm: number }[]
  scrapCm: number
}

export interface MasterWarning {
  id: string
  severity: 'warn' | 'info'
  message: string
}

export interface ShoppingLine {
  id: string
  name: string
  unit: string
  qty: number
  note?: string
  group: 'metal' | 'building' | 'fire' | 'consumables' | 'plumbing' | 'ceramics' | 'electrical'
  recommended?: boolean
}

export interface ModuleResult {
  materials: MaterialLine[]
  cutList: CutListItem[]
  summary: string[]
  extras: Record<string, number | string>
  /** 1D FFD plan rezanja po profilima. */
  stockPlans?: StockPackPlan[]
  /** Majstorska upozorenja (provjera realnosti). */
  warnings?: MasterWarning[]
  /** Kupovna lista grupisana po radnjama (+ preporučeni potrošni). */
  shoppingList?: ShoppingLine[]
}

export type BathroomWetZone = 'showerWalkIn' | 'bathtub'
export type BathroomWcType = 'floor' | 'wallHung'
export type BathroomDrainType = 'channel' | 'floorTrap'

/** Izolovani SSOT parametri za modul Kupatilo. */
export interface BathroomParams {
  lengthCm: number
  widthCm: number
  heightCm: number
  /** Centar vrata duž dužine (cm od 0). */
  doorPosCm: number
  doorWidthCm: number
  /** 0 = bez prozora. */
  windowWidthCm: number
  windowPosCm: number
  /** Pozicija glavne vertikale duž dužine (cm). */
  stackPosCm: number
  wetZone: BathroomWetZone
  wcType: BathroomWcType
  sinkCabinet: boolean
  boiler: boolean
  washingMachine: boolean
  drainType: BathroomDrainType
  floorHeating: boolean
  towelRadiator: boolean
  /** Auto-layout koordinate (cm); 0 = resolveBathroomLayout. */
  layoutWcXCm: number
  layoutWcYCm: number
  layoutSinkXCm: number
  layoutSinkYCm: number
  layoutWetXCm: number
  layoutWetYCm: number
  wastePercent: number
}

export type ElectricalScope = 'bathroom' | 'room' | 'garage' | 'byPoints'

/** Izolovani SSOT parametri za modul Elektroinstalacije. */
export interface ElectricalParams {
  scope: ElectricalScope
  /** Dužina prostorije / stana (cm) — korisnik unosi. */
  lengthCm: number
  /** Širina prostorije / stana (cm). */
  widthCm: number
  /** Visina (cm) — predloženo 250 (standard), uredivo. */
  heightCm: number
  /** Izvedeno iz L×W (m²); čuva se radi SSOT/kablova. */
  areaM2: number
  /** Izvedeno iz obima (m); čuva se radi SSOT/kablova. */
  routeLengthM: number
  socketsNormal: number
  socketsMulti: number
  socketsIp44: number
  lights: number
  switchesSimple: number
  switchesSeries: number
  switchesAlternating: number
  boiler: boolean
  washingMachine: boolean
  dryer: boolean
  oven: boolean
  induction3ph: boolean
  acUnit: boolean
  floorHeating: boolean
  wastePercent: number
}

/** Trasa instalacije na 2D nacrtu (cm, SSOT / AI overlay). */
export type PlanRouteKind = 'coldWater' | 'hotWater' | 'drain' | 'electrical' | 'other'

export interface PlanRouteOverlay {
  id: string
  kind: PlanRouteKind
  /** Ciljni view id (bath-plan, elec-plan, …). Prazno = primarni tlocrt. */
  viewId?: string
  points: Array<{ x: number; y: number }>
  label?: string
  /** Za odvod: prikaz pada (npr. 1,5–2). */
  fallPercent?: number
}

/** Tekstualna oznaka / element koji fali. */
export interface PlanMarkOverlay {
  id: string
  viewId?: string
  x: number
  y: number
  text: string
}

export interface PlanOverlays {
  routes: PlanRouteOverlay[]
  marks: PlanMarkOverlay[]
}

export const EMPTY_PLAN_OVERLAYS: PlanOverlays = { routes: [], marks: [] }

/**
 * Ručno / AI dodata stavka materijala (SSOT).
 * Ubaci se u specifikaciju + kupovinu pri computeModuleResult.
 * Jedinična cijena KM: predložena najpovoljnija ili 0 ako nije u katalogu.
 */
export interface ManualMaterialAdd {
  id: string
  name: string
  unit: string
  qty: number
  /** Jedinična cijena KM (0 = nema u katalogu / unos korisnika). */
  unitPriceKm?: number
  note?: string
  group?: ShoppingLine['group']
}

export interface ProjectState {
  name: string
  moduleId: ModuleId
  updatedAt: string
  gateFence: GateFenceParams
  fireplace: FireplaceParams
  painting: PaintingParams
  bathroom: BathroomParams
  electrical: ElectricalParams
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
  /**
   * AI / ručne trase i oznake na nacrtu (cm).
   * Crtanje: buildPlan → renderSvg (isti tehnički stil).
   */
  planOverlays?: PlanOverlays
  /** AI / ručno dodate stavke materijala (whitelist Primijeni). */
  manualMaterials?: ManualMaterialAdd[]
  /**
   * AI glavni tehnički nacrt (drawingPlan).
   * Primijeni odabrano → aktivan nacrt; inače fallback deterministički buildPlan.
   */
  drawingPlan?: DrawingPlan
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
  sideEntrance: false,
  sideEntranceWidthCm: 0,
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
  railLengthCm: 560,
  wheelCount: 2,
  sideEntrance: false,
  sideEntranceWidthCm: 0,
  wastePercent: 8,
}

export const DEFAULT_FIREPLACE: FireplaceParams = {
  /** Default = pečenjara CAD (198×124) kao tehnički list. */
  widthCm: 198,
  depthCm: 124,
  heightCm: 210,
  brickLengthCm: 24,
  brickWidthCm: 12,
  brickHeightCm: 6,
  jointCm: 0.5,
  fireboxWidthCm: 150,
  fireboxHeightCm: 60,
  fireboxDepthCm: 100,
  chamotteThicknessCm: 6,
  chimneyHeightCm: 220,
  chimneyOuterCm: 62,
  chimneyInnerCm: 50,
  includeHood: true,
  lambSpit: false,
  sideTable: false,
  sideTableWidthCm: 0,
  sideTableHeightCm: 0,
  includeSlab: true,
  slabLengthCm: 0,
  slabWidthCm: 0,
  slabThicknessCm: 15,
  pecenjara: true,
  wastePercent: 10,
}

export type FireplacePurpose = 'standard' | 'outdoorGrill' | 'lambSpit' | 'sideTable' | 'pečenjara'

/** Pečenjara iz šamotnih opeka — SSOT kao tehnički nacrt (pepeo / pizza / drva / dvižna / damper). */
export const PECENJARA_PRESET: Partial<FireplaceParams> = {
  pecenjara: true,
  lambSpit: false,
  sideTable: false,
  includeSlab: true,
  includeHood: true,
  widthCm: 198,
  depthCm: 124,
  heightCm: 210,
  fireboxWidthCm: 150,
  fireboxHeightCm: 60,
  fireboxDepthCm: 100,
  chamotteThicknessCm: 6,
  chimneyHeightCm: 220,
  chimneyOuterCm: 62,
  chimneyInnerCm: 50,
  brickLengthCm: 24,
  brickWidthCm: 12,
  brickHeightCm: 6,
  jointCm: 0.5,
  slabThicknessCm: 15,
  slabLengthCm: 0,
  slabWidthCm: 0,
  sideTableWidthCm: 0,
  sideTableHeightCm: 0,
}

/** Preporuka za roštilj / kamin za janje (ražanj) + bočni stolić. */
export const LAMB_GRILL_PRESET: Partial<FireplaceParams> = {
  pecenjara: false,
  lambSpit: true,
  sideTable: true,
  includeSlab: true,
  includeHood: true,
  fireboxWidthCm: 130,
  fireboxDepthCm: 60,
  fireboxHeightCm: 55,
  widthCm: 180,
  depthCm: 90,
  heightCm: 160,
  sideTableWidthCm: 100,
  sideTableHeightCm: 90,
  slabThicknessCm: 15,
  slabLengthCm: 0,
  slabWidthCm: 0,
  chimneyHeightCm: 280,
  chimneyOuterCm: 45,
  chimneyInnerCm: 22,
  chamotteThicknessCm: 5,
}

/** Vanjski / veći roštilj (bez ražnja) + stolić + ploča. */
export const OUTDOOR_GRILL_PRESET: Partial<FireplaceParams> = {
  pecenjara: false,
  lambSpit: false,
  sideTable: true,
  includeSlab: true,
  includeHood: true,
  fireboxWidthCm: 100,
  fireboxDepthCm: 55,
  fireboxHeightCm: 50,
  widthCm: 160,
  depthCm: 85,
  heightCm: 150,
  sideTableWidthCm: 100,
  sideTableHeightCm: 90,
  slabThicknessCm: 15,
  slabLengthCm: 0,
  slabWidthCm: 0,
  chimneyHeightCm: 220,
  chimneyOuterCm: 40,
  chimneyInnerCm: 20,
  chamotteThicknessCm: 5,
}

/** Samo bočni stolić + ploča uz postojeće tijelo. */
export const SIDE_TABLE_PRESET: Partial<FireplaceParams> = {
  pecenjara: false,
  sideTable: true,
  includeSlab: true,
  sideTableWidthCm: 100,
  sideTableHeightCm: 90,
  slabThicknessCm: 15,
  slabLengthCm: 0,
  slabWidthCm: 0,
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
  drywallEnabled: false,
  drywallSides: 1,
  drywallWidthCm: 90,
  drywallHeightCm: 210,
  drywallBoardWidthCm: 120,
  drywallBoardHeightCm: 200,
  drywallCdSpacingCm: 40,
  drywallStockCm: 300,
}

/** Preset: zatvaranje otvora vrata rigipsom (jednostrano). */
export const DRYWALL_OPENING_PRESET: Partial<PaintingParams> = {
  drywallEnabled: true,
  drywallSides: 1,
  drywallWidthCm: 90,
  drywallHeightCm: 210,
  drywallBoardWidthCm: 120,
  drywallBoardHeightCm: 200,
  drywallCdSpacingCm: 40,
  drywallStockCm: 300,
  wastePercent: 10,
}

export const DEFAULT_BATHROOM: BathroomParams = {
  /** Unutrašnja širina (X) — kompaktni CAD tlocrt ~140×225. */
  lengthCm: 140,
  /** Unutrašnja dubina (Y) od ulaza do zadnjeg zida. */
  widthCm: 225,
  heightCm: 250,
  doorPosCm: 5,
  doorWidthCm: 75,
  windowWidthCm: 0,
  windowPosCm: 0,
  stackPosCm: 128,
  wetZone: 'bathtub',
  wcType: 'wallHung',
  sinkCabinet: true,
  boiler: false,
  washingMachine: true,
  drainType: 'floorTrap',
  floorHeating: false,
  towelRadiator: false,
  layoutWcXCm: 0,
  layoutWcYCm: 0,
  layoutSinkXCm: 0,
  layoutSinkYCm: 0,
  layoutWetXCm: 0,
  layoutWetYCm: 0,
  wastePercent: 10,
}

export const DEFAULT_ELECTRICAL: ElectricalParams = {
  /** CAD tlocrt stana (kao tehnički primjer) — tačke + GRO. */
  scope: 'byPoints',
  lengthCm: 1000,
  widthCm: 550,
  heightCm: 250,
  areaM2: 55,
  routeLengthM: 90,
  socketsNormal: 10,
  socketsMulti: 3,
  socketsIp44: 3,
  lights: 5,
  switchesSimple: 4,
  switchesSeries: 2,
  switchesAlternating: 0,
  boiler: true,
  washingMachine: true,
  dryer: false,
  oven: true,
  induction3ph: false,
  acUnit: false,
  floorHeating: false,
  wastePercent: 12,
}
