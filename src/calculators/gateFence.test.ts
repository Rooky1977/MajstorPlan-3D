import { describe, expect, it } from 'vitest'
import { DEFAULT_GATE_FENCE } from '../types/project'
import { calcGateFence, gateFenceGeometry } from './gateFence'

describe('gateFence calculator', () => {
  it('keeps geometry and materials in sync for double gate', () => {
    const p = { ...DEFAULT_GATE_FENCE, mode: 'double' as const, widthCm: 300, heightCm: 180 }
    const result = calcGateFence(p)
    const geo = gateFenceGeometry(p)

    expect(geo.leaves).toBe(2)
    expect(geo.slatsPerLeaf).toBeGreaterThan(0)
    expect(result.extras.slatsPerLeaf).toBe(geo.slatsPerLeaf)
    expect(result.extras.leafWidthCm).toBe(geo.leafWidthCm)

    const hinges = result.materials.find((m) => m.id === 'hinges')
    expect(hinges?.totalQty).toBe(p.hingeCountPerLeaf * 2)

    const paint = result.materials.find((m) => m.id === 'paint-area')
    expect(paint?.totalQty).toBeGreaterThan(paint?.cleanQty ?? 0)
  })

  it('fence mode has no hinges', () => {
    const result = calcGateFence({ ...DEFAULT_GATE_FENCE, mode: 'fence' })
    expect(result.materials.find((m) => m.id === 'hinges')).toBeUndefined()
    expect(result.extras.hinges).toBe(0)
  })

  it('cut list horizontal frame uses leaf width', () => {
    const p = { ...DEFAULT_GATE_FENCE, mode: 'single' as const }
    const result = calcGateFence(p)
    const geo = gateFenceGeometry(p)
    const horiz = result.cutList.find((c) => c.id === 'cut-frame-h')
    expect(horiz?.lengthCm).toBe(geo.leafWidthCm)
    expect(horiz?.count).toBe(2)
  })
})
