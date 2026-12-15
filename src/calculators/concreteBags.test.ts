import { describe, expect, it } from 'vitest'
import { DEFAULT_FIREPLACE, DEFAULT_GATE_FENCE, DEFAULT_SLIDING_GATE } from '../types/project'
import {
  appendConcreteBagsNote,
  appendMortarBagsNote,
  concreteBagsNote,
  estimateConcreteBags,
  estimateMortarBags,
  MORTAR_YIELD_M3_PER_25KG,
  READY_MIX_YIELD_M3_PER_25KG,
} from './concreteBags'
import { applyLambGrillPreset, calcFireplace } from './fireplace'
import { calcGateFence } from './gateFence'
import { ceilPieces } from './waste'

describe('estimateConcreteBags', () => {
  it('maps 1 m³ to ready-mix 25 kg bags and cement 25/50 kg', () => {
    const e = estimateConcreteBags(1)
    expect(e.readyMixBags25).toBe(ceilPieces(1 / READY_MIX_YIELD_M3_PER_25KG))
    expect(e.readyMixBags25).toBe(80)
    expect(e.cementBags25).toBe(ceilPieces(280 / 25))
    expect(e.cementBags50).toBe(ceilPieces(280 / 50))
  })

  it('returns zeros for empty volume', () => {
    expect(estimateConcreteBags(0).readyMixBags25).toBe(0)
    expect(estimateConcreteBags(Number.NaN).cementBags25).toBe(0)
  })

  it('note states approximate bags and field disclaimer', () => {
    const note = concreteBagsNote(0.5)
    expect(note).toMatch(/≈ \d+× vreća gotovog betona 25 kg/)
    expect(note).toMatch(/cement ≈ \d+×25 kg \/ \d+×50 kg/)
    expect(note).toMatch(/okvirno/)
    expect(note).toMatch(/proizvođača/)
    expect(note).toMatch(/iskopa na terenu/)
  })

  it('appendConcreteBagsNote keeps foundation dims', () => {
    const n = appendConcreteBagsNote('Traka 35×35 cm · stubovi 2× 30×30×50 cm', 0.2)
    expect(n).toContain('Traka 35×35')
    expect(n).toContain('vreća gotovog betona')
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
    expect(line.note).toMatch(/vreća gotovog betona 25 kg/)
    expect(line.note).toMatch(/cement ≈/)
    const expected = estimateConcreteBags(line.totalQty).readyMixBags25
    expect(line.note).toContain(`≈ ${expected}× vreća gotovog betona 25 kg`)
  })

  it('fireplace slab concrete note includes bag estimate', () => {
    const p = applyLambGrillPreset(DEFAULT_FIREPLACE, { lambSpit: true })
    const result = calcFireplace(p)
    const line = result.materials.find((m) => m.id === 'slab-concrete')!
    expect(line.note).toMatch(/Ploča \d+×\d+×\d+ cm/)
    expect(line.note).toMatch(/vreća gotovog betona 25 kg/)
    expect(line.note).toMatch(/50 kg/)
  })
})

describe('mortar bags', () => {
  it('estimates ordinary and refractory 25 kg bags from m³', () => {
    const ord = estimateMortarBags(1, 'ordinary')
    expect(ord.bags25).toBe(ceilPieces(1 / MORTAR_YIELD_M3_PER_25KG))
    const fire = estimateMortarBags(0.5, 'refractory')
    expect(fire.bags25).toBeGreaterThan(0)
    expect(appendMortarBagsNote('fuga', 0.2, 'ordinary')).toMatch(/vreća maltera 25 kg/)
  })

  it('fireplace mortar lines include bag notes', () => {
    const p = applyLambGrillPreset(DEFAULT_FIREPLACE, { lambSpit: true })
    const result = calcFireplace(p)
    const mortar = result.materials.find((m) => m.id === 'mortar')!
    const fire = result.materials.find((m) => m.id === 'fire-mortar')!
    expect(mortar.note).toMatch(/vreća maltera 25 kg/)
    expect(mortar.note).toMatch(/okvirno|deklaracije/)
    expect(fire.note).toMatch(/vatrostalnog maltera 25 kg/)
  })
})
