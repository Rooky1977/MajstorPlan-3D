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
    expect(result.materials.find((m) => m.id === 'post-stock')?.name).toContain(pipeLabel(6, 6, 2))
  })

  it('buys one stock bar for 2 posts of 170 cm from 600 cm (no duplicate kom row)', () => {
    const p = {
      ...DEFAULT_GATE_FENCE,
      mode: 'sliding' as const,
      heightCm: 150,
      stockLengthCm: 600,
      wastePercent: 8,
    }
    const result = calcGateFence(p)
    const postCut = result.cutList.find((c) => c.id === 'cut-posts')!
    expect(postCut.count).toBe(2)
    expect(postCut.lengthCm).toBe(170) // 150 + 20 sliding
    expect(result.materials.find((m) => m.id === 'posts')).toBeUndefined()
    const postStock = result.materials.find((m) => m.id === 'post-stock')!
    expect(postStock.unit).toBe('šipka')
    expect(postStock.cleanQty).toBe(1)
    expect(postStock.totalQty).toBe(1)
  })

  it('rail 700 cm is a single purchase piece', () => {
    const p = {
      ...DEFAULT_GATE_FENCE,
      mode: 'sliding' as const,
      widthCm: 350,
      railLengthCm: 700,
      wastePercent: 8,
    }
    const result = calcGateFence(p)
    const rail = result.materials.find((m) => m.id === 'rail')!
    expect(rail.cleanQty).toBe(1)
    expect(rail.wasteQty).toBeCloseTo(0.08, 2)
    expect(rail.totalQty).toBe(1)
    expect(result.cutList.find((c) => c.id === 'cut-rail')?.lengthCm).toBe(700)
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
