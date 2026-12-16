import { describe, expect, it } from 'vitest'
import { calcGateFence } from './gateFence'
import { pipeLabel } from './labels'
import {
  applyProfileRecommendation,
  profilesMatchRecommendation,
  recommendGateProfiles,
} from './profileRecommend'
import { DEFAULT_GATE_FENCE, DEFAULT_SLIDING_GATE } from '../types/project'
import { withWaste, ceilPieces } from './waste'

describe('recommendGateProfiles', () => {
  it('preporučuje M klasu za kliznu 400×150 (ram 60×40, ispuna 20×20, šina 560, 2 točkića)', () => {
    const rec = recommendGateProfiles('sliding', 400, 150)
    expect(rec.tier).toBe('M')
    expect(rec.values.frameProfileCm).toBeCloseTo(6, 1)
    expect(rec.values.frameThicknessCm).toBeCloseTo(4, 1)
    expect(rec.values.slatWidthCm).toBeCloseTo(2, 1)
    expect(rec.values.slatThicknessCm).toBeCloseTo(2, 1)
    expect(rec.values.wallThicknessMm).toBe(2)
    expect(rec.values.fillWallThicknessMm).toBe(1.5)
    expect(rec.values.railLengthCm).toBe(560) // 1.4 × 400
    expect(rec.values.wheelCount).toBe(2)
    expect(pipeLabel(rec.values.frameProfileCm, rec.values.frameThicknessCm, rec.values.wallThicknessMm)).toBe(
      'Cijev 60×40×2.0 mm',
    )
    expect(
      pipeLabel(rec.values.slatWidthCm, rec.values.slatThicknessCm, rec.values.fillWallThicknessMm),
    ).toBe('Cijev 20×20×1.5 mm')
  })

  it('jača profil za šire/više kapije (H / XH)', () => {
    const h = recommendGateProfiles('sliding', 500, 180)
    expect(h.tier).toBe('H')
    expect(h.values.wallThicknessMm).toBe(3)
    expect(h.values.wheelCount).toBe(3)
    expect(h.values.railLengthCm).toBe(690) // 1.38 × 500

    const xh = recommendGateProfiles('sliding', 600, 220)
    expect(xh.tier).toBe('XH')
    expect(xh.values.wheelCount).toBe(4)
    expect(xh.values.railLengthCm).toBeCloseTo(600 * 1.4, 0)
    expect(xh.values.wallThicknessMm).toBe(3)
  })

  it('L klasa za manje kapije', () => {
    const rec = recommendGateProfiles('single', 200, 120)
    expect(rec.tier).toBe('L')
    expect(rec.values.wallThicknessMm).toBe(2)
    expect(rec.values.postSizeCm).toBeCloseTo(6, 1)
  })

  it('applyProfileRecommendation zadržava mode/dimenzije/otpad', () => {
    const base = {
      ...DEFAULT_GATE_FENCE,
      mode: 'sliding' as const,
      widthCm: 400,
      heightCm: 150,
      wastePercent: 12,
      slatOrientation: 'horizontal' as const,
    }
    const next = applyProfileRecommendation(base)
    expect(next.mode).toBe('sliding')
    expect(next.widthCm).toBe(400)
    expect(next.heightCm).toBe(150)
    expect(next.wastePercent).toBe(12)
    expect(next.slatOrientation).toBe('horizontal')
    expect(profilesMatchRecommendation(next)).toBe(true)
  })

  it('DEFAULT_SLIDING_GATE odgovara auto-preporuci za 400×150', () => {
    const applied = applyProfileRecommendation({
      ...DEFAULT_GATE_FENCE,
      ...DEFAULT_SLIDING_GATE,
      mode: 'sliding',
      widthCm: 400,
      heightCm: 150,
    } as typeof DEFAULT_GATE_FENCE)
    expect(profilesMatchRecommendation(applied)).toBe(true)
  })
})

describe('calcGateFence + waste sa auto profilima', () => {
  it('materijal i krojna lista koriste tačne nazive profila', () => {
    const p = applyProfileRecommendation({
      ...DEFAULT_GATE_FENCE,
      mode: 'sliding',
      widthCm: 400,
      heightCm: 150,
      wastePercent: 8,
    })
    const result = calcGateFence(p)
    expect(result.materials.some((m) => m.name.includes('Cijev 60×40×2.0 mm'))).toBe(true)
    expect(result.materials.some((m) => m.name.includes('Cijev 20×20×1.5 mm'))).toBe(true)
    expect(result.materials.some((m) => /šina/i.test(m.name))).toBe(true)
    expect(result.materials.some((m) => /točki/i.test(m.name))).toBe(true)
    expect(result.materials.some((m) => /vodilic|prihvat/i.test(m.name))).toBe(true)
    expect(result.cutList.some((c) => /šina/i.test(c.label))).toBe(true)

    const frame = result.materials.find((m) => m.id === 'frame-bars')!
    expect(frame.cleanQty).toBeGreaterThan(0)
    // Ukupno = nabavka (roundPurchase); čisto+otpad može biti 3.24 dok je Ukupno 3
    expect(frame.totalQty).toBeGreaterThanOrEqual(Math.floor(frame.cleanQty))
    expect(frame.cleanQty + frame.wasteQty).toBeCloseTo(frame.cleanQty * 1.08, 2)
    const rail = result.materials.find((m) => m.id === 'rail')!
    expect(rail.cleanQty).toBe(1)
    expect(rail.wasteQty).toBeCloseTo(0.08, 2)
    expect(rail.totalQty).toBe(1)
    expect(rail.wasteQty).not.toBe(0)
  })

  it('withWaste i ceilPieces ostaju konzistentni', () => {
    const w = withWaste(10, 8)
    expect(w.cleanQty).toBe(10)
    expect(w.wasteQty).toBeCloseTo(0.8, 5)
    expect(w.totalQty).toBeCloseTo(10.8, 5)
    expect(ceilPieces(w.totalQty)).toBe(11)
  })
})
