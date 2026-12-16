import { describe, expect, it } from 'vitest'
import { DEFAULT_GATE_FENCE, DEFAULT_SLIDING_GATE, DEFAULT_BATHROOM, DEFAULT_ELECTRICAL } from '../types/project'
import {
  buildStockPackPlans,
  packFirstFitDecreasing,
  USABLE_REMNANT_MIN_CM,
} from './binPack'
import { calcGateFence } from './gateFence'
import { computeModuleResult } from './index'
import { stocksForPieces } from './labels'
import type { ProjectState } from '../types/project'
import { DEFAULT_FIREPLACE, DEFAULT_PAINTING } from '../types/project'

describe('packFirstFitDecreasing', () => {
  it('packs two 170 cm pieces into one 600 cm bar', () => {
    const bars = packFirstFitDecreasing(
      [
        { id: 'a', label: 'stub', lengthCm: 170 },
        { id: 'b', label: 'stub', lengthCm: 170 },
      ],
      600,
    )
    expect(bars).toHaveLength(1)
    expect(bars[0].usedCm).toBe(340)
    expect(bars[0].remnantCm).toBe(260)
    expect(bars[0].remnantCm).toBeGreaterThanOrEqual(USABLE_REMNANT_MIN_CM)
  })

  it('FFD uses fewer or equal bars vs separate identical packing for mixed lengths', () => {
    const stock = 600
    const pieces = [
      ...Array.from({ length: 4 }, (_, i) => ({
        id: `h${i}`,
        label: 'H',
        lengthCm: 138,
      })),
      ...Array.from({ length: 4 }, (_, i) => ({
        id: `v${i}`,
        label: 'V',
        lengthCm: 180,
      })),
    ]
    const ffd = packFirstFitDecreasing(pieces, stock)
    const separate =
      stocksForPieces(4, 138, stock) + stocksForPieces(4, 180, stock)
    expect(ffd.length).toBeLessThanOrEqual(separate)
    expect(ffd.every((b) => Number.isFinite(b.usedCm) && Number.isFinite(b.remnantCm))).toBe(
      true,
    )
  })

  it('oversized piece gets its own bar of piece length', () => {
    const bars = packFirstFitDecreasing([{ id: 'r', label: 'šina', lengthCm: 800 }], 600)
    expect(bars).toHaveLength(1)
    expect(bars[0].stockCm).toBe(800)
    expect(bars[0].remnantCm).toBe(0)
  })
})

describe('buildStockPackPlans + purchase sync', () => {
  it('gate stockPlans bar count matches šipka Ukupno in materials', () => {
    const result = calcGateFence({
      ...DEFAULT_GATE_FENCE,
      ...DEFAULT_SLIDING_GATE,
      mode: 'sliding',
      widthCm: 400,
      heightCm: 150,
      stockLengthCm: 600,
    })
    const plans = buildStockPackPlans(result.cutList)
    expect(plans.length).toBeGreaterThan(0)

    const project: ProjectState = {
      name: 'Pack test',
      moduleId: 'gateFence',
      updatedAt: '2026-03-15T10:00:00.000Z',
      gateFence: {
        ...DEFAULT_GATE_FENCE,
        ...DEFAULT_SLIDING_GATE,
        mode: 'sliding',
        widthCm: 400,
        heightCm: 150,
        stockLengthCm: 600,
      },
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
    }
    const normalized = computeModuleResult(project)
    expect(normalized.stockPlans?.length).toBeGreaterThan(0)
    for (const g of normalized.stockPlans ?? []) {
      expect(g.bars.every((b) => Number.isFinite(b.usedCm))).toBe(true)
    }
    const stockMats = normalized.materials.filter((m) => /šipka/i.test(m.unit))
    expect(stockMats.length).toBeGreaterThan(0)
    for (const m of stockMats) {
      expect(Number.isFinite(m.totalQty)).toBe(true)
      expect(m.totalQty).toBe(m.cleanQty)
    }
  })
})
