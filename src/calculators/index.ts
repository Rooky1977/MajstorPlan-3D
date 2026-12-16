import type { ModuleId, ModuleResult, ProjectState } from '../types/project'
import {
  applyManualGroupsToShopping,
  applyManualMaterialsToResult,
} from '../services/manualMaterials'
import { bathroomGeometry, calcBathroom } from './bathroom'
import { calcElectrical, electricalGeometry } from './electrical'
import { calcFireplace, fireplaceGeometry } from './fireplace'
import { calcGateFence, gateFenceGeometry } from './gateFence'
import { buildMasterWarnings } from './masterWarnings'
import { calcPainting, paintingGeometry } from './painting'
import { buildShoppingList } from './shoppingList'
import { normalizeModuleResult } from './validateResult'

export {
  applyFireplacePurpose,
  applyLambGrillPreset,
  calcFireplace,
  describeAutoFireplaceParams,
  detectFireplacePurpose,
  fireplaceGeometry,
  fireplacePurposeLabel,
  resolveFireplaceLayout,
} from './fireplace'
export { calcGateFence, gateFenceGeometry } from './gateFence'
export {
  applySideEntranceDefaults,
  DEFAULT_SIDE_ENTRANCE_WIDTH_CM,
  describeSideEntranceParams,
  detectSideEntranceIntent,
  effectiveSideEntranceWidthCm,
  resolveSideEntrance,
} from './sideEntrance'
export { calcPainting, paintingGeometry } from './painting'
export {
  applyBathroomLayoutPreset,
  bathroomGeometry,
  calcBathroom,
  detectBathroomIntent,
  resolveBathroomLayout,
} from './bathroom'
export {
  calcElectrical,
  detectElectricalIntent,
  electricalAreaM2,
  electricalGeometry,
  electricalRouteM,
  resolveElectricalCircuits,
  resolveElectricalFloorLayout,
  STANDARD_CEILING_CM,
  suggestedElectricalRoomDims,
  syncElectricalRoomMetrics,
} from './electrical'
export {
  applyDrywallDefaults,
  calcDrywall,
  detectDrywallIntent,
  drywallBoardAreaM2,
  drywallCdCount,
  drywallOpeningAreaM2,
  UD_PROFILE_LABEL,
  CD_PROFILE_LABEL,
} from './drywall'
export {
  ceilLiters,
  ceilPieces,
  clampPercent,
  exactBars,
  roundPurchase,
  roundTo,
  stockBarsNeeded,
  withPurchase,
  withWaste,
} from './waste'
export {
  appendConcreteBagsNote,
  appendMortarBagsNote,
  BAG_KG,
  concreteBagsNote,
  CONCRETE_BAGS_PER_M3,
  estimateConcreteBags,
  estimateMortarBags,
  FIRE_MORTAR_BAGS_PER_M3,
  mortarBagsNote,
  ORDINARY_MORTAR_BAGS_PER_M3,
} from './concreteBags'
export {
  barsByProfileFromPlans,
  buildStockPackPlans,
  packFirstFitDecreasing,
  USABLE_REMNANT_MIN_CM,
} from './binPack'
export { buildMasterWarnings } from './masterWarnings'
export {
  buildShoppingList,
  groupShoppingItems,
  SHOP_GROUP_LABELS,
} from './shoppingList'
export { brickLabel, pipeLabel, piecesPerStock, slatLabel, stocksForPieces } from './labels'
export {
  applyProfileRecommendation,
  profilesMatchRecommendation,
  recommendGateProfiles,
} from './profileRecommend'
export {
  alignPurchaseNotesWithTotals,
  dedupePurchaseMaterials,
  normalizeMaterialLine,
  normalizeModuleResult,
  purchaseBarsFromCut,
  purchaseProfileBase,
  syncStockMaterialsFromCutList,
  validateMaterialLine,
  validateModuleResult,
  validateNoDuplicatePurchases,
} from './validateResult'

export function computeModuleResult(state: ProjectState): ModuleResult {
  let raw: ModuleResult
  switch (state.moduleId) {
    case 'gateFence':
      raw = calcGateFence(state.gateFence)
      break
    case 'fireplace':
      raw = calcFireplace(state.fireplace)
      break
    case 'painting':
      raw = calcPainting(state.painting)
      break
    case 'bathroom':
      raw = calcBathroom(state.bathroom)
      break
    case 'electrical':
      raw = calcElectrical(state.electrical)
      break
    default: {
      const _exhaustive: never = state.moduleId
      return _exhaustive
    }
  }
  const normalized = normalizeModuleResult(raw)
  // AI / ručne stavke nakon normalize — ne ulaze u packing/dedupe profila
  const withManual = applyManualMaterialsToResult(normalized, state.manualMaterials)
  const warnings = buildMasterWarnings(state)
  const shoppingList = applyManualGroupsToShopping(
    buildShoppingList(state.moduleId, withManual),
    state.manualMaterials,
  )
  return {
    ...withManual,
    warnings,
    shoppingList,
  }
}

export function computeGeometry(state: ProjectState) {
  switch (state.moduleId) {
    case 'gateFence':
      return { moduleId: 'gateFence' as const, ...gateFenceGeometry(state.gateFence) }
    case 'fireplace':
      return { moduleId: 'fireplace' as const, ...fireplaceGeometry(state.fireplace) }
    case 'painting':
      return { moduleId: 'painting' as const, ...paintingGeometry(state.painting) }
    case 'bathroom':
      return { moduleId: 'bathroom' as const, ...bathroomGeometry(state.bathroom) }
    case 'electrical':
      return { moduleId: 'electrical' as const, ...electricalGeometry(state.electrical) }
    default: {
      const _exhaustive: never = state.moduleId
      return _exhaustive
    }
  }
}

export function moduleLabel(id: ModuleId): string {
  switch (id) {
    case 'gateFence':
      return 'Kapija / Ograda'
    case 'fireplace':
      return 'Zidani kamin / Roštilj'
    case 'painting':
      return 'Krečenje / Farbanje'
    case 'bathroom':
      return 'Kupatilo'
    case 'electrical':
      return 'Elektroinstalacije'
    default: {
      const _exhaustive: never = id
      return _exhaustive
    }
  }
}
