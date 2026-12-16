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
