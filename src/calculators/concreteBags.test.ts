import { describe, expect, it } from 'vitest'
import {
  DEFAULT_FIREPLACE,
  DEFAULT_GATE_FENCE,
  DEFAULT_BATHROOM, DEFAULT_ELECTRICAL, DEFAULT_PAINTING,
  DEFAULT_SLIDING_GATE,
} from '../types/project'
import {
  appendConcreteBagsNote,
  appendMortarBagsNote,
  concreteBagsNote,
  CONCRETE_BAGS_PER_M3,
  CONCRETE_HAND_MIX_THRESHOLD_M3,
  estimateConcreteBags,
  estimateMortarBags,
  FIRE_MORTAR_BAGS_PER_M3,
  ORDINARY_MORTAR_BAGS_PER_M3,
} from './concreteBags'
import { applyLambGrillPreset, calcFireplace } from './fireplace'
import { calcGateFence } from './gateFence'
import { computeModuleResult } from './index'

describe('estimateConcreteBags', () => {
  it('uses ~50 bags of 25 kg per 1 m³', () => {
    const e = estimateConcreteBags(1)
    expect(e.readyMixBags25).toBe(CONCRETE_BAGS_PER_M3)
    expect(e.readyMixBags25).toBe(50)
    expect(e.cementBags25).toBe(Math.round(280 / 25))
    expect(e.cementBags50).toBe(Math.round(280 / 50))
    expect(e.preferHandMix).toBe(true)
    expect(e.aggregateT).toBeCloseTo(1.55, 2)
  })

  it('maps 0.55 m³ to hand-mix first (above 0.40 threshold)', () => {
    const e = estimateConcreteBags(0.55)
    expect(e.readyMixBags25).toBe(28)
    expect(e.preferHandMix).toBe(true)
    const note = concreteBagsNote(0.55)
    expect(note).toMatch(/vreća cementa \(25 kg\)/)
    expect(note).toMatch(/agregata/)
    expect(note).toMatch(/ili ≈ 28 gotove vreće betona od 25 kg/)
  })

  it('≤ 0.40 m³ puts ready-mix bags first', () => {
    expect(CONCRETE_HAND_MIX_THRESHOLD_M3).toBe(0.4)
    const e = estimateConcreteBags(0.2)
    expect(e.preferHandMix).toBe(false)
    const note = concreteBagsNote(0.2)
    expect(note).toMatch(/^≈ \d+ gotove vreće betona od 25 kg/)
    expect(note).toMatch(/alternativa:/)
    expect(note).toMatch(/vreća cementa/)
  })

  it('returns zeros for empty volume', () => {
    expect(estimateConcreteBags(0).readyMixBags25).toBe(0)
    expect(estimateConcreteBags(Number.NaN).cementBags25).toBe(0)
  })

  it('appendConcreteBagsNote keeps foundation dims', () => {
    const n = appendConcreteBagsNote('Traka 25×30 cm · stubovi 2× 30×30×50 cm', 0.2)
    expect(n).toContain('Traka 25×30')
    expect(n).toMatch(/gotove vreće betona od 25 kg/)
  })
})

describe('concrete bags on module specs', () => {
  it('gateFence concrete note includes bag estimate from Ukupno m³', () => {
    const result = calcGateFence({
      ...DEFAULT_GATE_FENCE,
      ...DEFAULT_SLIDING_GATE,
      mode: 'sliding',
      railLengthCm: 0,
    })
    const line = result.materials.find((m) => m.id === 'concrete')!
    expect(line.unit).toBe('m³')
    expect(line.note).toMatch(/gotove vreće betona od 25 kg|vreća cementa/)
    const expected = estimateConcreteBags(line.totalQty)
    if (expected.preferHandMix) {
      expect(line.note).toContain(`≈ ${expected.readyMixBags25} gotove vreće betona od 25 kg`)
      expect(line.note).toMatch(/vreća cementa/)
    } else {
      expect(line.note).toContain(`≈ ${expected.readyMixBags25} gotove vreće betona od 25 kg`)
    }
  })

  it('shopping list has exactly one concrete row (no bags duplicate)', () => {
    const result = computeModuleResult({
      name: 'Beton jedan red',
      moduleId: 'gateFence',
      updatedAt: '2026-03-16T12:00:00.000Z',
      gateFence: {
        ...DEFAULT_GATE_FENCE,
        ...DEFAULT_SLIDING_GATE,
        mode: 'sliding',
        railLengthCm: 0,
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
    const matConcrete = result.materials.filter((m) => m.unit === 'm³' && /beton/i.test(m.name))
    expect(matConcrete).toHaveLength(1)
    const shopConcrete = (result.shoppingList ?? []).filter(
      (s) => /beton/i.test(s.name) && (s.unit === 'm³' || s.unit === 'vreća'),
    )
    expect(shopConcrete).toHaveLength(1)
    expect(shopConcrete[0].unit).toBe('m³')
    expect(shopConcrete[0].note).toMatch(/gotove vreće|vreća cementa/)
    expect((result.shoppingList ?? []).some((s) => s.id.startsWith('bags-'))).toBe(false)
  })

  it('fireplace slab concrete note includes bag estimate', () => {
    const p = applyLambGrillPreset(DEFAULT_FIREPLACE, { lambSpit: true })
    const result = calcFireplace(p)
    const line = result.materials.find((m) => m.id === 'slab-concrete')!
    expect(line.note).toMatch(/Ploča \d+×\d+×\d+ cm/)
    expect(line.note).toMatch(/gotove vreće betona od 25 kg|vreća cementa/)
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
