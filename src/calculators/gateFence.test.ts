import { describe, expect, it } from 'vitest'
import { DEFAULT_GATE_FENCE, DEFAULT_SLIDING_GATE } from '../types/project'
import {
  calcGateFence,
  effectiveRailLength,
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
    expect(result.extras.leafWidthCm).toBe(geo.leafWidthCm)
    expect(leafWidth(p)).toBe(geo.leafWidthCm)
  })

  it('calculates sliding gate with rail, wheels and PRO labels', () => {
    const p = { ...DEFAULT_GATE_FENCE, ...DEFAULT_SLIDING_GATE, mode: 'sliding' as const }
    const result = calcGateFence(p)
    const geo = gateFenceGeometry(p)
    expect(geo.mode).toBe('sliding')
    expect(openingWidth(p)).toBe(400)
    expect(effectiveRailLength(p)).toBe(800)
    expect(result.materials.find((m) => m.id === 'rail')).toBeTruthy()
    expect(result.materials.find((m) => m.id === 'wheels')?.totalQty).toBe(2)
    expect(result.materials.find((m) => m.id === 'concrete')).toBeTruthy()
    expect(result.materials.some((m) => m.name.includes('Cijev'))).toBe(true)
    expect(result.cutList.find((c) => c.id === 'cut-rail')?.lengthCm).toBe(800)
  })

  it('uses PRO pipe labels with wall thickness', () => {
    const p = { ...DEFAULT_GATE_FENCE, postSizeCm: 6, postThicknessCm: 6, wallThicknessMm: 2 }
    const result = calcGateFence(p)
    expect(result.materials[0].name).toBe(pipeLabel(6, 6, 2))
  })

  it('fence mode has no hinges', () => {
    const p = { ...DEFAULT_GATE_FENCE, mode: 'fence' as const }
    const result = calcGateFence(p)
    expect(result.materials.find((m) => m.id === 'hinges')).toBeUndefined()
    const joints = result.materials.find((m) => m.id === 'joints')!
    expect(joints.cleanQty).toBe(jointCount(p, Number(result.extras.slatsPerLeaf), 0))
  })

  it('accounts for clearance in hinged opening vs leaf', () => {
    const p = { ...DEFAULT_GATE_FENCE, mode: 'single' as const, widthCm: 300, postSizeCm: 8 }
    const open = openingWidth(p)
    const lw = leafWidth(p)
    expect(lw + 1.5 * 2).toBeCloseTo(open, 5)
  })
})
