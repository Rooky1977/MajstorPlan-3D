/**
 * Sažetak computeModuleResult za AI audit payload —
 * spec, kroj, ekstra, planovi šipki (bez cijena/zbirova).
 */
import type { ModuleResult, ProjectState } from '../types/project'

/** Kompaktan SSOT snapshot za AI (ulaz ↔ izračun ↔ kroj). */
export function buildAuditCalcSnapshot(
  project: ProjectState,
  result: ModuleResult,
): Record<string, unknown> {
  const materials = result.materials.map((m) => ({
    id: m.id,
    name: m.name,
    unit: m.unit,
    clean: m.cleanQty,
    waste: m.wasteQty,
    total: m.totalQty,
    note: m.note,
  }))

  const cutList = result.cutList.map((c) => ({
    id: c.id,
    label: c.label,
    lengthCm: c.lengthCm,
    count: c.count,
    fromStockCm: c.fromStockCm,
    perStock: c.perStock,
    note: c.note,
  }))

  const stockPlans = (result.stockPlans ?? []).map((p) => ({
    key: p.key,
    profile: p.profileLabel,
    stockCm: p.stockCm,
    bars: p.bars.length,
    scrapCm: p.scrapCm,
    usableRemnants: p.usableRemnants.map((r) => ({
      bar: r.barIndex,
      remnantCm: r.remnantCm,
    })),
  }))

  const shopping = (result.shoppingList ?? []).map((s) => ({
    id: s.id,
    name: s.name,
    unit: s.unit,
    qty: s.qty,
    group: s.group,
    recommended: s.recommended,
  }))

  const warnings = (result.warnings ?? []).map((w) => ({
    id: w.id,
    severity: w.severity,
    message: w.message,
  }))

  // Kataloške / izvedene dimenzije iz extras (SSOT kalkulatora)
  const extras: Record<string, number | string> = {}
  for (const [k, v] of Object.entries(result.extras ?? {})) {
    if (typeof v === 'number' || typeof v === 'string') extras[k] = v
  }

  return {
    moduleId: project.moduleId,
    summary: result.summary,
    materials,
    cutList,
    stockPlans,
    shopping,
    warnings,
    extras,
    /** Brza konzistencija: clean+waste ≈ total za kom/šipka (AI samo uočava). */
    materialIntegrity: materials.map((m) => ({
      id: m.id,
      cleanPlusWaste: Math.round((m.clean + m.waste) * 1000) / 1000,
      total: m.total,
      unit: m.unit,
    })),
  }
}

/**
 * Kompaktni sažetak za automatsku AI provjeru (manji payload → manja latencija).
 * Bez shopping/notes/dugih remnant lista; top N materijala + kroj + warnings.
 */
export function buildAuditCalcSnapshotCompact(
  project: ProjectState,
  result: ModuleResult,
): Record<string, unknown> {
  const materials = result.materials.slice(0, 18).map((m) => ({
    id: m.id,
    u: m.unit,
    c: round3(m.cleanQty),
    w: round3(m.wasteQty),
    t: round3(m.totalQty),
  }))
  const cutList = result.cutList.slice(0, 14).map((c) => ({
    id: c.id,
    L: c.lengthCm,
    n: c.count,
    stock: c.fromStockCm,
  }))
  const stockPlans = (result.stockPlans ?? []).slice(0, 8).map((p) => ({
    k: p.key,
    stock: p.stockCm,
    bars: p.bars.length,
  }))
  const warnings = (result.warnings ?? []).slice(0, 8).map((w) => ({
    id: w.id,
    s: w.severity,
    m: w.message.slice(0, 120),
  }))
  const extras: Record<string, number | string> = {}
  let n = 0
  for (const [k, v] of Object.entries(result.extras ?? {})) {
    if (n >= 16) break
    if (typeof v === 'number' || typeof v === 'string') {
      extras[k] = typeof v === 'string' ? v.slice(0, 48) : v
      n += 1
    }
  }
  return {
    moduleId: project.moduleId,
    summary: result.summary.slice(0, 6).map((s) => s.slice(0, 100)),
    materials,
    cutList,
    stockPlans,
    warnings,
    extras,
    matCount: result.materials.length,
    cutCount: result.cutList.length,
  }
}

function round3(n: number): number {
  return Math.round(n * 1000) / 1000
}

/** Whitelist ključevi po modulu — podsjetnik za AI patch. */
export const AUDIT_PATCH_WHITELIST: Record<string, string[]> = {
  gateFence: [
    'mode',
    'widthCm',
    'heightCm',
    'stripWidthCm',
    'stripDepthCm',
    'postEmbedDepthCm',
    'postFootingWidthCm',
    'postFootingLengthCm',
    'sideEntrance',
    'sideEntranceWidthCm',
    'railLengthCm',
    'wheelCount',
  ],
  bathroom: [
    'lengthCm',
    'widthCm',
    'heightCm',
    'doorPosCm',
    'doorWidthCm',
    'wetZone',
    'wcType',
    'drainType',
    'boiler',
    'washingMachine',
    'sinkCabinet',
    'floorHeating',
    'towelRadiator',
  ],
  electrical: [
    'scope',
    'lengthCm',
    'widthCm',
    'heightCm',
    'socketsNormal',
    'socketsIp44',
    'lights',
    'boiler',
    'washingMachine',
    'oven',
    'induction3ph',
    'acUnit',
  ],
  fireplace: [
    'widthCm',
    'depthCm',
    'heightCm',
    'fireboxWidthCm',
    'fireboxHeightCm',
    'fireboxDepthCm',
    'lambSpit',
    'sideTable',
    'includeSlab',
    'pecenjara',
  ],
  painting: [
    'roomLengthM',
    'roomWidthM',
    'roomHeightM',
    'paintCeiling',
    'doorCount',
    'windowCount',
    'drywallEnabled',
    'drywallWidthCm',
    'drywallHeightCm',
    'drywallCdSpacingCm',
  ],
}
