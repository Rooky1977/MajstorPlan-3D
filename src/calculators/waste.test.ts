import { describe, expect, it } from 'vitest'
import {
  ceilLiters,
  ceilPieces,
  clampPercent,
  roundPurchase,
  roundTo,
  stockBarsNeeded,
  withPurchase,
  withWaste,
} from './waste'

describe('waste rules', () => {
  it('clamps percent', () => {
    expect(clampPercent(-5)).toBe(0)
    expect(clampPercent(150)).toBe(100)
    expect(clampPercent(8)).toBe(8)
  })

  it('applies waste deterministically', () => {
    expect(withWaste(100, 10)).toEqual({
      cleanQty: 100,
      wasteQty: 10,
      totalQty: 110,
    })
  })

  it('ceils pieces and liters', () => {
    expect(ceilPieces(2.01)).toBe(3)
    expect(ceilPieces(2)).toBe(2)
    expect(ceilPieces(0)).toBe(0)
    expect(ceilLiters(1.01)).toBe(1.1)
    expect(ceilLiters(1.1)).toBe(1.1)
  })

  it('computes stock bars', () => {
    expect(stockBarsNeeded(1200, 600)).toBe(2)
    expect(stockBarsNeeded(1201, 600)).toBe(3)
    expect(stockBarsNeeded(0, 600)).toBe(0)
  })

  it('rounds display values', () => {
    expect(roundTo(1.2345, 2)).toBe(1.23)
  })

  it('purchase rounds 1.08 rail to 1 piece, not 2', () => {
    const buy = withPurchase(1, 8)
    expect(buy.cleanQty).toBe(1)
    expect(buy.wasteQty).toBeCloseTo(0.08, 2)
    expect(buy.exactTotal).toBeCloseTo(1.08, 2)
    expect(buy.totalQty).toBe(1)
    expect(buy.cleanQty + buy.wasteQty).toBeCloseTo(buy.exactTotal, 2)
  })

  it('purchase rounds bars up only at the end of length/stock', () => {
    expect(roundPurchase(1.08, 1)).toBe(1)
    expect(roundPurchase(1.65, 1.65)).toBe(2)
    expect(roundPurchase(2.04, 2)).toBe(2)
    const bars = withPurchase(1.65, 8)
    expect(bars.cleanQty).toBe(1.65)
    expect(bars.wasteQty).toBeCloseTo(0.13, 2)
    expect(bars.exactTotal).toBeCloseTo(1.78, 2)
    expect(bars.totalQty).toBe(2)
  })
})
