import { describe, expect, it } from 'vitest'
import { DEFAULT_FIREPLACE, DEFAULT_GATE_FENCE, DEFAULT_SLIDING_GATE } from '../types/project'
import {
  appendConcreteBagsNote,
  appendMortarBagsNote,
  concreteBagsNote,
  CONCRETE_BAGS_PER_M3,
  estimateConcreteBags,
  estimateMortarBags,
  FIRE_MORTAR_BAGS_PER_M3,
  ORDINARY_MORTAR_BAGS_PER_M3,
} from './concreteBags'
import { applyLambGrillPreset, calcFireplace } from './fireplace'
import { calcGateFence } from './gateFence'
describe('estimateConcreteBags', () => {
  it('uses ~50 bags of 25 kg per 1 m³', () => {
    const e = estimateConcreteBags(1)
    expect(e.readyMixBags25).toBe(CONCRETE_BAGS_PER_M3)
    expect(e.readyMixBags25).toBe(50)
    expect(e.cementBags25).toBe(Math.round(280 / 25))
    expect(e.cementBags50).toBe(Math.round(280 / 50))
  })

  it('maps 0.55 m³ to ≈ 28 vreća (25 kg)', () => {
    expect(estimateConcreteBags(0.55).readyMixBags25).toBe(28)
    expect(concreteBagsNote(0.55)).toMatch(/≈ 28 vreća \(25 kg\)/)
  })

  it('returns zeros for empty volume', () => {
    expect(estimateConcreteBags(0).readyMixBags25).toBe(0)
    expect(estimateConcreteBags(Number.NaN).cementBags25).toBe(0)
  })

  it('note states bags + cement for hand mixing', () => {
    const note = concreteBagsNote(0.5)
    expect(note).toMatch(/≈ \d+ vreća \(25 kg\)/)
    expect(note).toMatch(/cement \(ručno miješanje\)/)
    expect(note).toMatch(/25 kg \/ \d+×50 kg/)
  })

  it('appendConcreteBagsNote keeps foundation dims', () => {
    const n = appendConcreteBagsNote('Traka 35×35 cm · stubovi 2× 30×30×50 cm', 0.2)
    expect(n).toContain('Traka 35×35')
    expect(n).toMatch(/≈ \d+ vreća \(25 kg\)/)
  })
})

describe('concrete bags on module specs', () => {
  it('gateFence concrete note includes bag estimate from Ukupno m³', () => {
    const result = calcGateFence({
      ...DEFAULT_GATE_FENCE,
      ...DEFAULT_SLIDING_GATE,
      mode: 'sliding',
    })
    const line = result.materials.find((m) => m.id === 'concrete')!
    expect(line.unit).toBe('m³')
    expect(line.note).toMatch(/vreća \(25 kg\)/)
    expect(line.note).toMatch(/cement \(ručno miješanje\)/)
    const expected = estimateConcreteBags(line.totalQty).readyMixBags25
    expect(line.note).toContain(`≈ ${expected} vreća (25 kg)`)
  })

  it('fireplace slab concrete note includes bag estimate', () => {
    const p = applyLambGrillPreset(DEFAULT_FIREPLACE, { lambSpit: true })
    const result = calcFireplace(p)
    const line = result.materials.find((m) => m.id === 'slab-concrete')!
    expect(line.note).toMatch(/Ploča \d+×\d+×\d+ cm/)
    expect(line.note).toMatch(/vreća \(25 kg\)/)
    expect(line.note).toMatch(/50 kg/)
  })
})

describe('mortar bags', () => {
  it('ordinary ~65 / m³ and refractory ~70 / m³', () => {
    expect(estimateMortarBags(1, 'ordinary').bags25).toBe(ORDINARY_MORTAR_BAGS_PER_M3)
    expect(estimateMortarBags(1, 'refractory').bags25).toBe(FIRE_MORTAR_BAGS_PER_M3)
    expect(estimateMortarBags(0.31, 'ordinary').bags25).toBe(20)
    expect(estimateMortarBags(0.04, 'refractory').bags25).toBe(3)
  })

  it('note format ≈ N vreća (25 kg)', () => {
    expect(appendMortarBagsNote('fuga', 0.31, 'ordinary')).toMatch(/≈ 20 vreća \(25 kg\)/)
    expect(appendMortarBagsNote('šamot', 0.04, 'refractory')).toMatch(/≈ 3 vreća \(25 kg\)/)
  })

  it('fireplace mortar lines include bag notes', () => {
    const p = applyLambGrillPreset(DEFAULT_FIREPLACE, { lambSpit: true })
    const result = calcFireplace(p)
    const mortar = result.materials.find((m) => m.id === 'mortar')!
    const fire = result.materials.find((m) => m.id === 'fire-mortar')!
    expect(mortar.note).toMatch(/vreća \(25 kg\)/)
    expect(mortar.note).toMatch(/obični malter/)
    expect(fire.note).toMatch(/vreća \(25 kg\)/)
    expect(fire.note).toMatch(/vatrostalni malter/)
  })
})
