import { describe, expect, it } from 'vitest'
import { computeModuleResult } from './index'
import {
  normalizeMaterialLine,
  normalizeModuleResult,
  validateMaterialLine,
  validateModuleResult,
} from './validateResult'
import {
  DEFAULT_FIREPLACE,
  DEFAULT_GATE_FENCE,
  DEFAULT_PAINTING,
  type MaterialLine,
  type ModuleResult,
  type ProjectState,
} from '../types/project'

function baseProject(partial: Partial<ProjectState> = {}): ProjectState {
  return {
    name: 'Validacija',
    moduleId: 'gateFence',
    updatedAt: '2026-03-15T10:00:00.000Z',
    gateFence: { ...DEFAULT_GATE_FENCE },
    fireplace: { ...DEFAULT_FIREPLACE },
    painting: { ...DEFAULT_PAINTING },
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

describe('normalizeMaterialLine', () => {
  it('fixes NaN/Infinity/negatives', () => {
    const bad: MaterialLine = {
      id: 'x',
      name: 'Test',
      unit: 'kom',
      cleanQty: Number.NaN,
      wasteQty: -3,
      totalQty: Number.POSITIVE_INFINITY,
    }
    const n = normalizeMaterialLine(bad)
    expect(n.cleanQty).toBe(0)
    expect(n.wasteQty).toBe(0)
    expect(Number.isFinite(n.totalQty)).toBe(true)
    expect(n.totalQty).toBeGreaterThanOrEqual(0)
  })

  it('keeps 1 + 0.08 waste as 1 purchase piece', () => {
    const n = normalizeMaterialLine({
      id: 'rail',
      name: 'Šina',
      unit: 'kom',
      cleanQty: 1,
      wasteQty: 0.08,
      totalQty: 2, // greška koju normalizacija mora popraviti
      wastePercent: 8,
    })
    expect(n.cleanQty).toBe(1)
    expect(n.wasteQty).toBeCloseTo(0.08, 2)
    expect(n.totalQty).toBe(1)
    expect(validateMaterialLine(n)).toEqual([])
  })

  it('does not force piece rounding on meters', () => {
    const n = normalizeMaterialLine({
      id: 'concrete',
      name: 'Beton',
      unit: 'm',
      cleanQty: 6,
      wasteQty: 0.48,
      totalQty: 6.48,
      wastePercent: 8,
    })
    expect(n.totalQty).toBeCloseTo(6.48, 2)
  })
})

describe('normalizeModuleResult', () => {
  it('strips non-finite extras and keeps summary strings', () => {
    const raw: ModuleResult = {
      materials: [
        {
          id: 'a',
          name: 'A',
          unit: 'kom',
          cleanQty: 1,
          wasteQty: 0.08,
          totalQty: 2,
          wastePercent: 8,
        },
      ],
      cutList: [{ id: 'a', label: 'Rez A', lengthCm: 100, count: 1, fromStockCm: 600 }],
      summary: ['ok', ''],
      extras: { bad: Number.NaN, good: 12 },
    }
    const n = normalizeModuleResult(raw)
    expect(n.materials[0].totalQty).toBe(1)
    expect(n.extras.bad).toBe(0)
    expect(n.extras.good).toBe(12)
    expect(n.summary).toEqual(['ok'])
    expect(validateModuleResult(n).every((i) => i.code !== 'waste_inflated_pieces')).toBe(true)
  })
})

describe('computeModuleResult validation for all modules', () => {
  it('gateFence materials have finite non-negative totals and consistent purchase', () => {
    const result = computeModuleResult(
      baseProject({
        gateFence: { ...DEFAULT_GATE_FENCE, mode: 'sliding', widthCm: 400, heightCm: 150 },
      }),
    )
    expect(result.materials.length).toBeGreaterThan(0)
    for (const m of result.materials) {
      expect(Number.isFinite(m.cleanQty)).toBe(true)
      expect(Number.isFinite(m.wasteQty)).toBe(true)
      expect(Number.isFinite(m.totalQty)).toBe(true)
      expect(m.cleanQty).toBeGreaterThanOrEqual(0)
      expect(m.wasteQty).toBeGreaterThanOrEqual(0)
      expect(m.totalQty).toBeGreaterThanOrEqual(0)
    }
    const rail = result.materials.find((m) => m.id === 'rail')
    expect(rail).toBeTruthy()
    expect(rail!.cleanQty).toBe(1)
    expect(rail!.totalQty).toBe(1)
    expect(validateModuleResult(result)).toEqual([])
  })

  it('fireplace and painting results validate cleanly', () => {
    const fire = computeModuleResult(baseProject({ moduleId: 'fireplace' }))
    const paint = computeModuleResult(baseProject({ moduleId: 'painting' }))
    expect(validateModuleResult(fire)).toEqual([])
    expect(validateModuleResult(paint)).toEqual([])
    expect(fire.cutList.every((c) => Number.isFinite(c.lengthCm) && c.lengthCm >= 0)).toBe(true)
    expect(paint.materials.every((m) => Number.isFinite(m.totalQty))).toBe(true)
  })
})
