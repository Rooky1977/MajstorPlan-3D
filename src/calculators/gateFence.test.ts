import { describe, expect, it } from 'vitest'
import { DEFAULT_GATE_FENCE } from '../types/project'
import {
  calcGateFence,
  gateFenceGeometry,
  jointCount,
  leafWidth,
  openingWidth,
} from './gateFence'
import { pipeLabel } from './labels'

describe('gateFence PRO calculator', () => {
  it('keeps geometry and materials in sync for double gate', () => {
    const p = { ...DEFAULT_GATE_FENCE, mode: 'double' as const, widthCm: 300, heightCm: 180 }
    const result = calcGateFence(p)
    const geo = gateFenceGeometry(p)

    expect(geo.leaves).toBe(2)
    expect(geo.slatsPerLeaf).toBeGreaterThan(0)
    expect(result.extras.slatsPerLeaf).toBe(geo.slatsPerLeaf)
    expect(result.extras.leafWidthCm).toBe(geo.leafWidthCm)
    expect(leafWidth(p)).toBe(geo.leafWidthCm)

    const hinges = result.materials.find((m) => m.id === 'hinges')
    expect(hinges?.totalQty).toBe(p.hingeCountPerLeaf * 2)

    const paint = result.materials.find((m) => m.id === 'paint-area')
    expect(paint?.totalQty).toBeGreaterThan(paint?.cleanQty ?? 0)
  })

  it('uses PRO pipe labels with wall thickness', () => {
    const p = { ...DEFAULT_GATE_FENCE, postSizeCm: 6, postThicknessCm: 6, wallThicknessMm: 2 }
    const result = calcGateFence(p)
    expect(result.materials[0].name).toBe(pipeLabel(6, 6, 2))
    expect(result.materials[0].name).toContain('Cijev')
    expect(result.materials[0].name).toContain('2.0 mm')
  })

  it('fence mode has no hinges and logical joints', () => {
    const p = { ...DEFAULT_GATE_FENCE, mode: 'fence' as const }
    const result = calcGateFence(p)
    expect(result.materials.find((m) => m.id === 'hinges')).toBeUndefined()
    expect(result.extras.hinges).toBe(0)
    const joints = result.materials.find((m) => m.id === 'joints')!
    expect(joints.cleanQty).toBe(
      jointCount(p, Number(result.extras.slatsPerLeaf), 0),
    )
  })

  it('cut list horizontal frame uses leaf width from SSOT', () => {
    const p = { ...DEFAULT_GATE_FENCE, mode: 'single' as const }
    const result = calcGateFence(p)
    const geo = gateFenceGeometry(p)
    const horiz = result.cutList.find((c) => c.id === 'cut-frame-h')
    expect(horiz?.lengthCm).toBe(geo.leafWidthCm)
    expect(horiz?.count).toBe(2)
    expect(horiz?.perStock).toBeGreaterThan(0)
  })

  it('accounts for clearance in opening vs leaf', () => {
    const p = { ...DEFAULT_GATE_FENCE, mode: 'single' as const, widthCm: 300, postSizeCm: 8 }
    const open = openingWidth(p)
    const lw = leafWidth(p)
    expect(lw).toBeLessThan(open)
    expect(lw + 1.5 * 2).toBeCloseTo(open, 5)
  })
})
