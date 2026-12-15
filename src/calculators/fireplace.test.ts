import { describe, expect, it } from 'vitest'
import { DEFAULT_FIREPLACE } from '../types/project'
import { calcFireplace, fireplaceGeometry } from './fireplace'

describe('fireplace calculator', () => {
  it('returns brick and mortar totals with waste', () => {
    const result = calcFireplace(DEFAULT_FIREPLACE)
    const bricks = result.materials.find((m) => m.id === 'bricks')!
    expect(bricks.totalQty).toBeGreaterThanOrEqual(bricks.cleanQty)
    expect(bricks.wasteQty).toBeGreaterThan(0)

    const mortar = result.materials.find((m) => m.id === 'mortar')!
    expect(mortar.totalQty).toBeGreaterThan(0)

    const geo = fireplaceGeometry(DEFAULT_FIREPLACE)
    expect(geo.widthCm).toBe(DEFAULT_FIREPLACE.widthCm)
    expect(geo.includeHood).toBe(true)
  })

  it('reduces bricks when hood disabled', () => {
    const withHood = calcFireplace({ ...DEFAULT_FIREPLACE, includeHood: true })
    const noHood = calcFireplace({ ...DEFAULT_FIREPLACE, includeHood: false })
    expect(Number(withHood.extras.hoodBricks)).toBeGreaterThan(0)
    expect(Number(noHood.extras.hoodBricks)).toBe(0)
    const a = withHood.materials.find((m) => m.id === 'bricks')!.cleanQty
    const b = noHood.materials.find((m) => m.id === 'bricks')!.cleanQty
    expect(a).toBeGreaterThanOrEqual(b)
  })
})
