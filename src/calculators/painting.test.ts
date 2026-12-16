import { describe, expect, it } from 'vitest'
import { DEFAULT_PAINTING } from '../types/project'
import { calcPainting, calcPaintingNetArea } from './painting'

describe('painting calculator', () => {
  it('subtracts openings from wall area', () => {
    const p = { ...DEFAULT_PAINTING, useDirectArea: false }
    const area = calcPaintingNetArea(p)
    const perimeter = 2 * (p.roomLengthM + p.roomWidthM)
    const walls = perimeter * p.roomHeightM
    const openings =
      p.doorCount * p.doorWidthM * p.doorHeightM +
      p.windowCount * p.windowWidthM * p.windowHeightM
    expect(area.wallsM2).toBeCloseTo(walls)
    expect(area.openingsM2).toBeCloseTo(openings)
    expect(area.netM2).toBeCloseTo(walls - openings + p.roomLengthM * p.roomWidthM)
  })

  it('scales paint liters by coats and waste', () => {
    const one = calcPainting({ ...DEFAULT_PAINTING, coats: 1, wastePercent: 0 })
    const two = calcPainting({ ...DEFAULT_PAINTING, coats: 2, wastePercent: 0 })
    const paint1 = one.materials.find((m) => m.id === 'paint')!.cleanQty
    const paint2 = two.materials.find((m) => m.id === 'paint')!.cleanQty
    expect(paint2).toBeGreaterThanOrEqual(paint1 * 2 - 0.2)

    const withWaste = calcPainting({ ...DEFAULT_PAINTING, coats: 2, wastePercent: 10 })
    const line = withWaste.materials.find((m) => m.id === 'paint')!
    expect(line.totalQty).toBeGreaterThanOrEqual(line.cleanQty)
    const exact = line.cleanQty + line.wasteQty
    expect(line.wasteQty).toBeCloseTo(line.cleanQty * 0.1, 1)
    // Ukupno = ceil nabavke ≥ tačan zbir (čisto+otpad)
    expect(line.totalQty + 1e-9).toBeGreaterThanOrEqual(exact - 0.05)
  })

  it('keeps clean+waste consistent for paint/primer/foil', () => {
    const result = calcPainting({ ...DEFAULT_PAINTING, coats: 2, wastePercent: 10, usePrimer: true })
    for (const id of ['paint', 'primer', 'foil'] as const) {
      const line = result.materials.find((m) => m.id === id)!
      const exact = Math.round((line.cleanQty + line.wasteQty) * 100) / 100
      expect(line.cleanQty + line.wasteQty).toBeCloseTo(exact, 2)
      expect(line.totalQty).toBeGreaterThanOrEqual(line.cleanQty)
      if (id === 'foil') {
        expect(line.totalQty).toBeCloseTo(exact, 2)
      } else {
        expect(line.totalQty + 1e-9).toBeGreaterThanOrEqual(exact - 0.05)
      }
    }
  })

  it('omits primer when disabled', () => {
    const result = calcPainting({ ...DEFAULT_PAINTING, usePrimer: false })
    expect(result.materials.find((m) => m.id === 'primer')).toBeUndefined()
  })
})
