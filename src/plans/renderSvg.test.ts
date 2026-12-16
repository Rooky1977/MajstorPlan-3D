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
import {
  fittedBandHeight,
  pickHeroViews,
  renderPlanSvgClean,
  viewPaintSize,
  viewScale,
} from './renderSvg'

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

  it('fits bathroom tlocrt large but inside frame', () => {
    const state = project({ moduleId: 'bathroom' })
    const plan = buildProjectPlan(state, computeModuleResult(state))
    const floor = plan.views.find((v) => v.id === 'bath-plan')!
    const bandW = 1212 * 0.66
    const bandH = fittedBandHeight(floor, bandW, 440, 720)
    expect(bandH).toBeGreaterThan(430)
    expect(bandH).toBeLessThanOrEqual(760)
    const scale = viewScale(floor, bandW, bandH)
    const paint = viewPaintSize(floor)
    const drawnW = paint.w * scale
    // Visoki tlocrt: skala ograničena visinom pojasa — i dalje pregledno, unutar okvira
    expect(drawnW / bandW).toBeGreaterThan(0.5)
    expect(drawnW / bandW).toBeLessThan(0.96)
    expect(scale).toBeGreaterThan(1.1)
  })

  it('keeps hero drawings visible with nested clip (not clipped away)', () => {
    for (const moduleId of ['bathroom', 'electrical', 'gateFence', 'fireplace', 'painting'] as const) {
      const state = project({ moduleId })
      const built = buildProjectPlan(state, computeModuleResult(state))
      const { primary, secondary } = pickHeroViews(built)
      expect(primary).toBeTruthy()
      const bandW = secondary ? 1212 * 0.66 : 1212
      const bandH = fittedBandHeight(primary!, bandW, 440, secondary ? 720 : 760)
      const scale = viewScale(primary!, bandW, bandH)
      const paint = viewPaintSize(primary!)
      expect((paint.w * scale) / bandW).toBeGreaterThan(0.45)
      expect((paint.w * scale) / bandW).toBeLessThan(0.96)
      expect(bandH).toBeLessThanOrEqual(760)

      const svg = renderPlanSvgClean(built)
      expect(svg).toContain('<svg')
      expect(svg).toContain(primary!.title.toUpperCase())
      expect(svg).toContain('clipPath')
      expect(svg).toContain(`clip-${primary!.id}`)
      // Regresija: clip i transform NE smiju biti na istom <g> (prazan nacrt)
      expect(svg).not.toMatch(/clip-path="url\(#clip-[^"]+\)"\s+transform="/)
      expect(svg).toMatch(/clip-path="url\(#clip-[^"]+\)"\s*>\s*<g transform="/)
      // Geometrija mora postojati (ne samo prazan okvir)
      expect(primary!.shapes.length).toBeGreaterThan(2)
      expect(svg).toMatch(/<rect[^>]+stroke="#111"/)
    }
  })
})




