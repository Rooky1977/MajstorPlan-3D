import { describe, expect, it } from 'vitest'
import { computeModuleResult } from './index'
import {
  dedupePurchaseMaterials,
  normalizeMaterialLine,
  normalizeModuleResult,
  purchaseBarsFromCut,
  purchaseProfileBase,
  validateMaterialLine,
  validateModuleResult,
  validateNoDuplicatePurchases,
} from './validateResult'
import { stocksForPieces } from './labels'
import {
  DEFAULT_FIREPLACE,
  DEFAULT_GATE_FENCE,
  DEFAULT_BATHROOM, DEFAULT_ELECTRICAL, DEFAULT_PAINTING,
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

describe('purchaseProfileBase', () => {
  it('keeps PP-Y / cable cross-sections distinct (no ASCII hyphen strip)', () => {
    const a = purchaseProfileBase('Kabel PP-Y / NYM-J 3×1,5 mm² (rasvjeta)')
    const b = purchaseProfileBase('Kabel PP-Y / NYM-J 3×2,5 mm² (utičnice / monofazni)')
    expect(a).toContain('1,5')
    expect(b).toContain('2,5')
    expect(a).not.toBe(b)
    expect(
      purchaseProfileBase('Cijev 80×80×2.0 mm — šipke 600 cm'),
    ).toBe('cijev 80×80×2.0 mm')
  })
})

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

describe('purchase packing and dedupe', () => {
  it('2×170 cm from 600 cm stock needs 1 bar', () => {
    expect(stocksForPieces(2, 170, 600)).toBe(1)
    expect(
      purchaseBarsFromCut({
        id: 'cut-posts',
        label: 'Stub',
        lengthCm: 170,
        count: 2,
        fromStockCm: 600,
      }),
    ).toBe(1)
  })

  it('removes duplicate kom row when šipka exists for same profile', () => {
    const deduped = dedupePurchaseMaterials([
      {
        id: 'posts',
        name: 'Cijev 80×80×2.0 mm',
        unit: 'kom',
        cleanQty: 2,
        wasteQty: 0,
        totalQty: 2,
      },
      {
        id: 'post-stock',
        name: 'Cijev 80×80×2.0 mm — šipke 600 cm',
        unit: 'šipka',
        cleanQty: 1,
        wasteQty: 0.08,
        totalQty: 1,
        wastePercent: 8,
      },
    ])
    expect(deduped).toHaveLength(1)
    expect(deduped[0].id).toBe('post-stock')
    expect(deduped[0].unit).toBe('šipka')
    expect(validateNoDuplicatePurchases(deduped)).toEqual([])
  })

  it('normalizeModuleResult drops duplicate purchase rows', () => {
    const n = normalizeModuleResult({
      materials: [
        {
          id: 'posts',
          name: 'Cijev 80×80×2.0 mm',
          unit: 'kom',
          cleanQty: 2,
          wasteQty: 0,
          totalQty: 2,
        },
        {
          id: 'post-stock',
          name: 'Cijev 80×80×2.0 mm — šipke 600 cm',
          unit: 'šipka',
          cleanQty: 1,
          wasteQty: 0.08,
          totalQty: 1,
          wastePercent: 8,
        },
      ],
      cutList: [
        {
          id: 'cut-posts',
          label: 'Cijev 80×80×2.0 mm — stub',
          lengthCm: 170,
          count: 2,
          fromStockCm: 600,
        },
      ],
      summary: [],
      extras: {},
    })
    expect(n.materials.filter((m) => /80×80/.test(m.name))).toHaveLength(1)
    expect(n.materials[0].totalQty).toBe(1)
    expect(n.materials[0].wasteQty).toBe(0)
    expect(n.materials[0].cleanQty + n.materials[0].wasteQty).toBe(n.materials[0].totalQty)
  })

  it('aligns napomena nabavka with Ukupno after cut-list sync for fill šipke', () => {
    const n = normalizeModuleResult({
      materials: [
        {
          id: 'slats',
          name: 'Cijev 20×20×1.5 mm — šipke 600 cm',
          unit: 'šipka',
          cleanQty: 8,
          wasteQty: 0.64,
          totalQty: 9,
          wastePercent: 8,
          note: '35 ispuna (vertikalno) · nabavka 8',
        },
      ],
      cutList: [
        {
          id: 'cut-slats',
          label: 'Cijev 20×20×1.5 mm — ispuna',
          lengthCm: 138,
          count: 35,
          fromStockCm: 600,
        },
      ],
      summary: [],
      extras: {},
    })
    // Sync iz kroja: 35×138 → 9 šipki; packing ostatak = rezerva (ne kupuj 10.)
    expect(n.materials[0].cleanQty).toBe(9)
    expect(n.materials[0].totalQty).toBe(9)
    expect(n.materials[0].note).toContain('nabavka 9')
    expect(n.materials[0].note).toContain('35× L=138 cm')
    expect(n.materials[0].note).toContain('9 šipki × 600 cm')
  })
})

describe('computeModuleResult validation for all modules', () => {
  it('gateFence materials have finite non-negative totals and consistent purchase', () => {
    const result = computeModuleResult(
      baseProject({
        gateFence: {
          ...DEFAULT_GATE_FENCE,
          mode: 'sliding',
          widthCm: 400,
          heightCm: 150,
          railLengthCm: 700,
        },
      }),
    )
    expect(result.materials.length).toBeGreaterThan(0)
    expect(result.materials.find((m) => m.id === 'posts')).toBeUndefined()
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
    const postStock = result.materials.find((m) => m.id === 'post-stock')!
    expect(postStock.totalQty).toBe(1)
    expect(validateModuleResult(result)).toEqual([])
    expect(validateNoDuplicatePurchases(result.materials)).toEqual([])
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
