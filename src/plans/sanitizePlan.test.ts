import { describe, expect, it } from 'vitest'
import { computeModuleResult } from '../calculators'
import {
  DEFAULT_FIREPLACE,
  DEFAULT_GATE_FENCE,
  DEFAULT_BATHROOM, DEFAULT_ELECTRICAL, DEFAULT_PAINTING,
  type ProjectState,
} from '../types/project'
import { buildProjectPlan } from './buildPlan'
import {
  clampLeftVerticalDims,
  dropEmptyDimensions,
  sanitizeDimensionLabel,
  sanitizePlanView,
  sanitizeProjectPlan,
  staggerDimensionOffsets,
} from './sanitizePlan'
import type { PlanDimension, PlanView } from './types'

function baseProject(partial: Partial<ProjectState> = {}): ProjectState {
  return {
    name: 'Plan validacija',
    moduleId: 'gateFence',
    updatedAt: '2026-03-15T10:00:00.000Z',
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

describe('sanitizeDimensionLabel', () => {
  it('keeps Ø only for round elements', () => {
    expect(sanitizeDimensionLabel('Točkić Ø')).toBe('Točkić Ø')
    expect(sanitizeDimensionLabel('Šina Ø')).toBe('Šina')
    expect(sanitizeDimensionLabel('Šina / beton')).toBe('Šina / beton')
  })
})

describe('dropEmptyDimensions / stagger', () => {
  it('drops zero or non-finite values', () => {
    const dims: PlanDimension[] = [
      {
        id: 'ok',
        orientation: 'h',
        x1: 0,
        y1: 0,
        x2: 100,
        y2: 0,
        offset: -30,
        valueCm: 100,
      },
      {
        id: 'empty',
        orientation: 'h',
        x1: 0,
        y1: 0,
        x2: 10,
        y2: 0,
        offset: -30,
        valueCm: 0,
      },
      {
        id: 'nan',
        orientation: 'v',
        x1: 0,
        y1: 0,
        x2: 0,
        y2: 50,
        offset: -30,
        valueCm: Number.NaN,
      },
    ]
    expect(dropEmptyDimensions(dims).map((d) => d.id)).toEqual(['ok'])
  })

  it('staggers overlapping parallel offsets', () => {
    const dims: PlanDimension[] = [
      {
        id: 'a',
        orientation: 'h',
        x1: 0,
        y1: 0,
        x2: 80,
        y2: 0,
        offset: -28,
        valueCm: 80,
      },
      {
        id: 'b',
        orientation: 'h',
        x1: 0,
        y1: 0,
        x2: 40,
        y2: 0,
        offset: -28,
        valueCm: 40,
      },
    ]
    const next = staggerDimensionOffsets(dims)
    expect(Math.abs(next[0].offset - next[1].offset)).toBeGreaterThanOrEqual(18)
  })
})

describe('clampLeftVerticalDims', () => {
  it('pulls left V-dim inward when still left of anchor with min outside offset', () => {
    const dims: PlanDimension[] = [
      {
        id: 'h-body',
        orientation: 'v',
        x1: 100,
        y1: 0,
        x2: 100,
        y2: 160,
        offset: -90,
        valueCm: 160,
        label: 'Visina tijela',
      },
    ]
    const next = clampLeftVerticalDims(dims)
    expect(next[0].x1 + next[0].offset).toBe(24)
    expect(next[0].offset).toBeLessThanOrEqual(-28)
  })

  it('does not flip gate-style dims (x1 near 0) to the right', () => {
    const dims: PlanDimension[] = [
      {
        id: 'h-total',
        orientation: 'v',
        x1: 0,
        y1: 0,
        x2: 0,
        y2: 180,
        offset: -88,
        valueCm: 180,
        label: 'Visina',
      },
    ]
    expect(clampLeftVerticalDims(dims)[0].offset).toBe(-88)
  })
})

describe('sanitizePlanView', () => {
  it('pushes small offsets outside and dedupes ids', () => {
    const view: PlanView = {
      id: 't',
      title: 'Test',
      contentWidthCm: 100,
      contentHeightCm: 50,
      shapes: [{ kind: 'rect', id: 'body', x: 0, y: 0, w: 100, h: 50, fill: '#fff', stroke: '#000' }],
      dimensions: [
        {
          id: 'w',
          orientation: 'h',
          x1: 0,
          y1: 0,
          x2: 100,
          y2: 0,
          offset: -8,
          valueCm: 100,
          label: 'Šina Ø',
        },
        {
          id: 'w',
          orientation: 'h',
          x1: 0,
          y1: 0,
          x2: 100,
          y2: 0,
          offset: -8,
          valueCm: 100,
          label: 'duplikat',
        },
        {
          id: 'wheel',
          orientation: 'h',
          x1: 10,
          y1: 20,
          x2: 20,
          y2: 20,
          offset: 40,
          valueCm: 10,
          label: 'Točkić Ø',
        },
      ],
    }
    const s = sanitizePlanView(view)
    expect(s.dimensions).toHaveLength(2)
    expect(Math.abs(s.dimensions[0].offset)).toBeGreaterThanOrEqual(28)
    expect(s.dimensions[0].label).toBe('Šina')
    expect(s.dimensions.find((d) => d.id === 'wheel')!.label).toBe('Točkić Ø')
  })
})

describe('buildProjectPlan sanitization across modules', () => {
  it('sliding plan never labels rail with Ø and keeps wheel Ø', () => {
    const project = baseProject({
      gateFence: {
        ...DEFAULT_GATE_FENCE,
        mode: 'sliding',
        widthCm: 400,
        heightCm: 150,
        railLengthCm: 800,
        wheelCount: 2,
      },
    })
    const plan = buildProjectPlan(project, computeModuleResult(project))
    const labels = plan.views.flatMap((v) => v.dimensions.map((d) => d.label ?? ''))
    expect(labels.some((l) => /šina/i.test(l) && l.includes('Ø'))).toBe(false)
    expect(labels.some((l) => /točkić/i.test(l) && l.includes('Ø'))).toBe(true)
    for (const v of plan.views) {
      const ids = v.dimensions.map((d) => d.id)
      expect(new Set(ids).size).toBe(ids.length)
      for (const d of v.dimensions) {
        expect(Math.abs(d.offset)).toBeGreaterThanOrEqual(28)
        expect(Number.isFinite(d.valueCm)).toBe(true)
      }
    }
  })

  it('fireplace and painting plans sanitize to outside offsets', () => {
    const fire = sanitizeProjectPlan(
      buildProjectPlan(baseProject({ moduleId: 'fireplace' }), computeModuleResult(baseProject({ moduleId: 'fireplace' }))),
    )
    const paint = buildProjectPlan(
      baseProject({ moduleId: 'painting' }),
      computeModuleResult(baseProject({ moduleId: 'painting' })),
    )
    for (const plan of [fire, paint]) {
      for (const v of plan.views) {
        for (const d of v.dimensions) {
          expect(Math.abs(d.offset)).toBeGreaterThanOrEqual(28)
        }
      }
    }
  })
})
