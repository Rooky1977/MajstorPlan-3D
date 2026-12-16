/**
 * Strukturirani AI audit — samo nalazi / pretpostavke / predloženi patch-evi.
 * Količine, otpad i cijene računa deterministički kod (computeModuleResult).
 */
import type { DrawingPlan } from './drawingPlan'
import type {
  BathroomParams,
  ElectricalParams,
  FireplaceParams,
  GateFenceParams,
  ManualMaterialAdd,
  PaintingParams,
  PlanOverlays,
} from './project'

export type AuditSeverity = 'error' | 'warn' | 'info'

export type AuditCategory =
  | 'plumbing'
  | 'electrical'
  | 'structure'
  | 'fire'
  | 'finish'
  | 'consistency'
  | 'general'

/** Sigurni djelomični patch — samo poznata SSOT polja (whitelist u apply). */
export interface AuditPatches {
  bathroom?: Partial<BathroomParams>
  electrical?: Partial<ElectricalParams>
  fireplace?: Partial<FireplaceParams>
  gateFence?: Partial<GateFenceParams>
  painting?: Partial<PaintingParams>
  /** Trase / oznake na nacrtu (cm) — renderer crta u CAD stilu. */
  planOverlays?: PlanOverlays
  /**
   * Nedostajuće stavke materijala (brava, zasun, ventil, sifon, osigurač…).
   * Primijeni → SSOT manualMaterials → specifikacija + kupovina + cijena KM.
   */
  addMaterials?: ManualMaterialAdd[]
  /** Djelomični / view-level drawingPlan unutar nalaza. */
  drawingPlan?: DrawingPlan
}

export interface AuditFinding {
  id: string
  severity: AuditSeverity
  category: AuditCategory
  title: string
  detail: string
  /** Napomena za sažetak projekta (tekst, ne količina). */
  summaryNote?: string
  patches?: AuditPatches
}

export interface AuditReport {
  version: 1
  provider: 'gemini' | 'groq'
  findings: AuditFinding[]
  assumptions: string[]
  /**
   * Glavni AI nacrt (obavezan dio odgovora).
   * Primijeni → ProjectState.drawingPlan → renderer.
   */
  drawingPlan?: DrawingPlan
}

export interface AiApiKeys {
  geminiKey: string
  groqKey: string
}
