import { describe, expect, it } from 'vitest'
import {
  DEFAULT_BATHROOM,
  DEFAULT_ELECTRICAL,
  DEFAULT_FIREPLACE,
  DEFAULT_GATE_FENCE,
  DEFAULT_PAINTING,
  type ProjectState,
} from '../types/project'
import {
  applyBathroomLayoutPreset,
  calcBathroom,
  detectBathroomIntent,
  resolveBathroomLayout,
} from './bathroom'
import { computeModuleResult } from './index'
import { buildShoppingList, SHOP_GROUP_LABELS } from './shoppingList'
import { validateModuleResult, validateNoDuplicatePurchases } from './validateResult'

function project(bathroom = DEFAULT_BATHROOM): ProjectState {
  return {
    name: 'Kupatilo test',
    moduleId: 'bathroom',
    updatedAt: '2026-03-16T10:00:00.000Z',
    gateFence: { ...DEFAULT_GATE_FENCE },
    fireplace: { ...DEFAULT_FIREPLACE },
    painting: { ...DEFAULT_PAINTING },
    bathroom: { ...bathroom },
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
  }
}

describe('bathroom', () => {
  it('detects bathroom intent from text', () => {
    expect(detectBathroomIntent('kupatilo 180x220 tuš i WC')).toBe(true)
    expect(detectBathroomIntent('klizna kapija')).toBe(false)
  })

  it('default CAD layout: tub top, sink right, WC bottom-right, washer left', () => {
    const layout = resolveBathroomLayout(DEFAULT_BATHROOM)
    expect(layout.lengthCm).toBe(140)
    expect(layout.widthCm).toBe(225)
    const wet = layout.fixtures.find((f) => f.id === 'wet')!
    const sink = layout.fixtures.find((f) => f.id === 'sink')!
    const wc = layout.fixtures.find((f) => f.id === 'wc')!
    const washer = layout.fixtures.find((f) => f.id === 'washer')!
    expect(wet.label).toMatch(/Kada/)
    expect(wet.wCm).toBeGreaterThanOrEqual(120)
    expect(wet.yCm).toBeLessThan(20)
    expect(sink.xCm).toBeGreaterThan(layout.lengthCm / 2)
    expect(wc.yCm).toBeGreaterThan(layout.widthCm / 2)
    expect(washer.xCm).toBeLessThan(layout.lengthCm / 2)
    expect(layout.summary[0]).toMatch(/Najbolji prijedlog/i)
    expect(layout.fallCmPerM).toBe(2)
    expect(layout.wetHeightCm).toBe(200)
  })

  it('applyBathroomLayoutPreset fills layout slots', () => {
    const next = applyBathroomLayoutPreset({
      ...DEFAULT_BATHROOM,
      layoutWcXCm: 0,
      layoutWetXCm: 0,
    })
    expect(next.layoutWcXCm).toBeGreaterThan(0)
    expect(next.layoutWetXCm).toBeGreaterThan(0)
  })

  it('calcBathroom: pipes, elbows, tiles, adhesive bags, no duplicate purchase rows', () => {
    const raw = calcBathroom(DEFAULT_BATHROOM)
    expect(raw.materials.find((m) => m.id === 'ppr-20')?.unit).toBe('šipka')
    expect(raw.materials.find((m) => m.id === 'pvc-110')).toBeTruthy()
    expect(raw.materials.find((m) => m.id === 'elbow-90')?.totalQty).toBeGreaterThan(0)
    expect(raw.materials.find((m) => m.id === 'pvc-elbow-87')).toBeTruthy()
    expect(raw.materials.find((m) => m.id === 'tiles-floor')?.unit).toBe('m²')
    expect(raw.materials.find((m) => m.id === 'tile-adhesive')?.note).toMatch(/vreća \(25 kg\)/)
    expect(Number(raw.extras.adhesiveBags25)).toBeGreaterThan(0)

    const ids = raw.materials.map((m) => m.id)
    expect(new Set(ids).size).toBe(ids.length)

    const result = computeModuleResult(project())
    expect(validateModuleResult(result)).toEqual([])
    expect(validateNoDuplicatePurchases(result.materials)).toEqual([])
    expect(result.materials.find((m) => m.id === 'hydro')).toBeTruthy()
    expect(result.summary.some((s) => /pločic|vreća/i.test(s))).toBe(true)
  })

  it('shopping groups plumbing + ceramics without metal false-positives', () => {
    const result = computeModuleResult(project())
    const shop = buildShoppingList('bathroom', result)
    expect(shop.some((s) => s.group === 'plumbing')).toBe(true)
    expect(shop.some((s) => s.group === 'ceramics')).toBe(true)
    expect(SHOP_GROUP_LABELS.plumbing).toMatch(/Vodomaterijal/)
    expect(SHOP_GROUP_LABELS.ceramics).toMatch(/Keramika/)
  })

  it('bathtub wet zone changes fixture label', () => {
    const layout = resolveBathroomLayout({ ...DEFAULT_BATHROOM, wetZone: 'bathtub' })
    expect(layout.fixtures.find((f) => f.id === 'wet')?.label).toMatch(/Kada/)
  })
})
