import { describe, expect, it } from 'vitest'
import { DEFAULT_FIREPLACE, DEFAULT_GATE_FENCE, DEFAULT_BATHROOM, DEFAULT_ELECTRICAL, DEFAULT_PAINTING, DEFAULT_SLIDING_GATE } from '../types/project'
import { computeModuleResult } from './index'
import {
  calcGateFence,
  concreteVolumeM3,
  effectiveRailLength,
  gateFenceGeometry,
  jointCount,
  leafWidth,
  openingWidth,
} from './gateFence'
import { pipeLabel, stocksForPieces } from './labels'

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
    const p = {
      ...DEFAULT_GATE_FENCE,
      ...DEFAULT_SLIDING_GATE,
      mode: 'sliding' as const,
      railLengthCm: 0,
    }
    const result = calcGateFence(p)
    const geo = gateFenceGeometry(p)
    expect(geo.mode).toBe('sliding')
    expect(openingWidth(p)).toBe(400)
    expect(effectiveRailLength(p)).toBe(560) // 1.4 × 400
    expect(result.materials.find((m) => m.id === 'rail')).toBeTruthy()
    expect(result.materials.find((m) => m.id === 'wheels')?.totalQty).toBe(2)
    const concrete = result.materials.find((m) => m.id === 'concrete')!
    expect(concrete.unit).toBe('m³')
    expect(concrete.cleanQty).toBeGreaterThan(0)
    expect(concrete.note).toMatch(/Traka 25×30/)
    expect(concrete.note).toMatch(/stubovi 2×/)
    expect(result.materials.some((m) => m.name.includes('Cijev'))).toBe(true)
    expect(result.cutList.find((c) => c.id === 'cut-rail')?.lengthCm).toBe(560)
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

  it('concrete m³: strip + post footings with waste (sliding)', () => {
    const p = {
      ...DEFAULT_GATE_FENCE,
      ...DEFAULT_SLIDING_GATE,
      mode: 'sliding' as const,
      railLengthCm: 560,
      stripWidthCm: 25,
      stripDepthCm: 30,
      postFootingWidthCm: 40,
      postFootingLengthCm: 40,
      postEmbedDepthCm: 60,
      wastePercent: 8,
    }
    const posts = 2
    const stripM3 = (560 / 100) * 0.25 * 0.3
    const postsM3 = posts * 0.4 * 0.4 * 0.6
    expect(concreteVolumeM3(p, posts)).toBeCloseTo(stripM3 + postsM3, 5)
    const result = calcGateFence(p)
    const line = result.materials.find((m) => m.id === 'concrete')!
    expect(line.cleanQty).toBeCloseTo(stripM3 + postsM3, 3)
    expect(line.totalQty).toBeCloseTo((stripM3 + postsM3) * 1.08, 3)
    expect(line.note).toContain('Traka 25×30 cm · L=560 cm')
    expect(line.note).toContain('stubovi 2× 40×40×60 cm')
  })

  it('concrete m³: only post footings for hinged gate', () => {
    const p = { ...DEFAULT_GATE_FENCE, mode: 'single' as const, postFootingWidthCm: 30, postEmbedDepthCm: 50 }
    expect(concreteVolumeM3(p, 2)).toBeCloseTo(2 * 0.3 * 0.3 * 0.5, 5)
    const result = calcGateFence(p)
    const line = result.materials.find((m) => m.id === 'concrete')!
    expect(line.unit).toBe('m³')
    expect(line.note).not.toContain('Traka')
    expect(line.note).toMatch(/stubovi 2× 30×30×50/)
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

  it('sliding + side entrance adds posts/frame/hinges without duplicate purchase rows', () => {
    const p = {
      ...DEFAULT_GATE_FENCE,
      ...DEFAULT_SLIDING_GATE,
      mode: 'sliding' as const,
      sideEntrance: true,
      sideEntranceWidthCm: 95,
      wastePercent: 8,
    }
    const raw = calcGateFence(p)
    const result = computeModuleResult({
      name: 'Klizna + ulaz',
      moduleId: 'gateFence',
      updatedAt: '2026-03-16T10:00:00.000Z',
      gateFence: p,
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
    })
    expect(raw.extras.posts).toBe(4)
    expect(raw.extras.sideEntrance).toBe(1)
    expect(raw.extras.sideEntranceWidthCm).toBe(95)
    expect(raw.cutList.find((c) => c.id === 'cut-side-frame-h')).toBeTruthy()
    expect(raw.cutList.find((c) => c.id === 'cut-side-frame-v')).toBeTruthy()
    expect(raw.materials.find((m) => m.id === 'hinges')?.totalQty).toBeGreaterThanOrEqual(3)
    expect(raw.materials.find((m) => m.id === 'side-lock')).toBeTruthy()
    const concrete = result.materials.find((m) => m.id === 'concrete')!
    expect(concrete.unit).toBe('m³')
    expect(concrete.note).toMatch(/vreća|vreca/i)
    expect(concrete.note).toMatch(/stubovi 4×/)
    const postRows = result.materials.filter((m) => /stub|80×80|80x80/i.test(m.name) && m.unit === 'šipka')
    expect(postRows.length).toBe(1)
    expect(result.summary.some((s) => /poseban|vratanca|pješački/i.test(s))).toBe(true)
  })

  it('Cijev 20×20 ispuna: napomena nabavka = Ukupno (35×138 cm → 9 šipki)', () => {
    const result = computeModuleResult({
      name: 'Fill sync',
      moduleId: 'gateFence',
      updatedAt: '2026-03-15T10:00:00.000Z',
      gateFence: {
        ...DEFAULT_GATE_FENCE,
        ...DEFAULT_SLIDING_GATE,
        mode: 'sliding',
        widthCm: 144,
        heightCm: 146,
        frameProfileCm: 4,
        slatWidthCm: 2,
        slatGapCm: 2,
        fillWallThicknessMm: 1.5,
        stockLengthCm: 600,
        wastePercent: 8,
        railLengthCm: 700,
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
    })
    const cut = result.cutList.find((c) => c.id === 'cut-slats')!
    expect(cut.count).toBe(35)
    expect(cut.lengthCm).toBe(138)
    expect(stocksForPieces(35, 138, 600)).toBe(9)
    const fill = result.materials.find((m) => m.id === 'slats')!
    expect(fill.name).toContain('Cijev 20×20×1.5 mm')
    expect(fill.cleanQty).toBe(9)
    expect(fill.totalQty).toBe(9)
    expect(fill.note).toMatch(/nabavka 9\b/)
    expect(fill.note).toContain('9 šipki × 600 cm')
    expect(fill.note).toContain('35× L=138 cm')
  })
})
