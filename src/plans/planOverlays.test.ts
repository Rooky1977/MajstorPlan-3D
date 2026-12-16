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
  applyOverlaysToViews,
  mergePlanOverlays,
  sanitizePlanOverlays,
  shapesFromOverlaysForView,
} from './planOverlays'
import { viewPaintSize, viewScale } from './renderSvg'

function project(): ProjectState {
  return {
    name: 'Overlay test',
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
    planOverlays: {
      routes: [
        {
          id: 'drain-main',
          kind: 'drain',
          viewId: 'bath-plan',
          points: [
            { x: 60, y: 80 },
            { x: 120, y: 140 },
            { x: 180, y: 160 },
          ],
          fallPercent: 1.5,
          label: 'ODVOD Ø110',
        },
        {
          id: 'hv-1',
          kind: 'coldWater',
          viewId: 'bath-plan',
          points: [
            { x: 50, y: 40 },
            { x: 50, y: 120 },
          ],
        },
      ],
      marks: [
        { id: 'sifon', viewId: 'bath-plan', x: 70, y: 90, text: 'Sifon Ø50' },
      ],
    },
  }
}

describe('planOverlays', () => {
  it('sanitizes and merges routes by id', () => {
    const a = sanitizePlanOverlays({
      routes: [{ id: 'r1', kind: 'drain', points: [{ x: 0, y: 0 }, { x: 10, y: 10 }] }],
      marks: [],
    })
    const b = sanitizePlanOverlays({
      routes: [
        {
          id: 'r1',
          kind: 'drain',
          points: [
            { x: 0, y: 0 },
            { x: 20, y: 20 },
          ],
          fallPercent: 2,
        },
      ],
      marks: [{ id: 'm1', x: 5, y: 5, text: 'Ventil' }],
    })
    const m = mergePlanOverlays(a, b)
    expect(m.routes).toHaveLength(1)
    expect(m.routes[0].points[1].x).toBe(20)
    expect(m.routes[0].fallPercent).toBe(2)
    expect(m.marks).toHaveLength(1)
  })

  it('builds CAD shapes for bathroom floor plan', () => {
    const state = project()
    const plan = buildProjectPlan(state, computeModuleResult(state))
    const floor = plan.views.find((v) => v.id === 'bath-plan')!
    expect(floor.shapes.some((s) => s.id === 'ov-route-drain-main')).toBe(true)
    expect(floor.shapes.some((s) => s.kind === 'polyline')).toBe(true)
    expect(floor.shapes.some((s) => s.id === 'ov-mark-sifon')).toBe(true)
    const svgish = floor.shapes.find((s) => s.kind === 'polyline' && s.arrow)
    expect(svgish).toBeTruthy()
  })

  it('fit-to-box scale keeps overlays inside paint size', () => {
    const views = applyOverlaysToViews(
      [
        {
          id: 'bath-plan',
          title: 'Tlocrt',
          contentWidthCm: 200,
          contentHeightCm: 250,
          shapes: [],
          dimensions: [],
        },
      ],
      project().planOverlays,
    )
    const view = views[0]
    const extra = shapesFromOverlaysForView(project().planOverlays!, view, 'bath-plan')
    expect(extra.length).toBeGreaterThan(2)
    const paint = viewPaintSize(view)
    const scale = viewScale(view, 800, 700)
    expect(paint.w * scale).toBeLessThanOrEqual(800)
    expect(paint.h * scale).toBeLessThanOrEqual(700)
    expect(scale).toBeGreaterThan(1)
  })
})
