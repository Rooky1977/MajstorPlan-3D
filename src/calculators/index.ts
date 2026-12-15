import type { ModuleId, ModuleResult, ProjectState } from '../types/project'
import { calcFireplace, fireplaceGeometry } from './fireplace'
import { calcGateFence, gateFenceGeometry } from './gateFence'
import { calcPainting, paintingGeometry } from './painting'

export { calcFireplace, fireplaceGeometry } from './fireplace'
export { calcGateFence, gateFenceGeometry } from './gateFence'
export { calcPainting, paintingGeometry } from './painting'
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
export { brickLabel, pipeLabel, piecesPerStock, slatLabel, stocksForPieces } from './labels'
export {
  applyProfileRecommendation,
  profilesMatchRecommendation,
  recommendGateProfiles,
} from './profileRecommend'

export function computeModuleResult(state: ProjectState): ModuleResult {
  switch (state.moduleId) {
    case 'gateFence':
      return calcGateFence(state.gateFence)
    case 'fireplace':
      return calcFireplace(state.fireplace)
    case 'painting':
      return calcPainting(state.painting)
    default: {
      const _exhaustive: never = state.moduleId
      return _exhaustive
    }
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
    default: {
      const _exhaustive: never = id
      return _exhaustive
    }
  }
}
