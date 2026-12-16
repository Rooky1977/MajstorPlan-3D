import { describe, expect, it } from 'vitest'
import { computeModuleResult } from '../calculators'
import {
  DEFAULT_BATHROOM,
  DEFAULT_ELECTRICAL,
  DEFAULT_FIREPLACE,
  DEFAULT_GATE_FENCE,
  DEFAULT_PAINTING,
  type ProjectState,
} from '../types/project'
import { buildProjectPlan } from './buildPlan'
import { fittedBandHeight, pickHeroViews, renderPlanSvgClean, viewScale } from './renderSvg'

function project(partial: Partial<ProjectState> = {}): ProjectState {
  return {
    name: 'Scale test',
    moduleId: 'bathroom',
    updatedAt: '2026-03-16T12:00:00.000Z',
    gateFence: { ...DEFAULT_GATE_FENCE },
    fireplace: { ...DEFAULT_FIREPLACE },
    painting: { ...DEFAULT_PAINTING },
    bathroom: { ...DEFAULT_BATHROOM },
    electrical: { ...DEFAULT_ELECTRICAL },
    showDimensions: true,
    showLayers: true,
    animationPlaying: false,
    gateOpenPercent: 0,
    layers: {
      gate: true,
      wheelsRail: true,
      postsGuides: true,
      concrete: true,
      dimensions: true,
    },
    gateProfileManual: false,
    ...partial,
  }
}

describe('renderSvg fill-frame scaling', () => {
  it('picks floor-plan as primary for bathroom, electrical and painting', () => {
    const bath = buildProjectPlan(project({ moduleId: 'bathroom' }), computeModuleResult(project({ moduleId: 'bathroom' })))
    expect(pickHeroViews(bath).primary?.id).toBe('bath-plan')
    expect(pickHeroViews(bath).secondary?.id).toBe('bath-elev')

    const elecState = project({ moduleId: 'electrical' })
    const elec = buildProjectPlan(elecState, computeModuleResult(elecState))
    expect(pickHeroViews(elec).primary?.id).toBe('elec-plan')

    const paintState = project({ moduleId: 'painting' })
    const paint = buildProjectPlan(paintState, computeModuleResult(paintState))
    expect(pickHeroViews(paint).primary?.id).toBe('plan')
    expect(pickHeroViews(paint).secondary?.id).toBe('elevation')
  })

  it('fits bathroom tlocrt to use most of the hero band width', () => {
    const state = project({ moduleId: 'bathroom' })
    const plan = buildProjectPlan(state, computeModuleResult(state))
    const floor = plan.views.find((v) => v.id === 'bath-plan')!
    // Realni hero: tlocrt ~66% širine stranice uz hidro panel
    const bandW = 1212 * 0.66
    const bandH = fittedBandHeight(floor, bandW, 520, 1280)
    expect(bandH).toBeGreaterThan(700)
    const scale = viewScale(floor, bandW, bandH)
    const drawnW = floor.contentWidthCm * scale
    // Geometrija zauzima ≥ 85% širine svog okvira (tanak rub)
    expect(drawnW / bandW).toBeGreaterThan(0.85)
    expect(scale).toBeGreaterThan(2)
  })

  it('renders readable hero plans for every module without clipping titles', () => {
    for (const moduleId of ['bathroom', 'electrical', 'gateFence', 'fireplace', 'painting'] as const) {
      const state = project({ moduleId })
      const built = buildProjectPlan(state, computeModuleResult(state))
      const { primary, secondary } = pickHeroViews(built)
      expect(primary).toBeTruthy()
      const bandW = secondary ? 1212 * 0.66 : 1212
      const bandH = fittedBandHeight(primary!, bandW, 520, secondary ? 1280 : 1600)
      const scale = viewScale(primary!, bandW, bandH)
      // Iskoristi širinu okvira (visina pojasa prilagođena)
      expect((primary!.contentWidthCm * scale) / bandW).toBeGreaterThan(0.82)
      expect(bandH).toBeGreaterThanOrEqual(520)

      const svg = renderPlanSvgClean(built)
      expect(svg).toContain('<svg')
      expect(svg).toContain(primary!.title.toUpperCase())
    }
  })
})


