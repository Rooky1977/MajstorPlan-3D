import { describe, expect, it } from 'vitest'
import { computeModuleResult } from './index'
import {
  DEFAULT_FIREPLACE,
  DEFAULT_GATE_FENCE,
  DEFAULT_BATHROOM, DEFAULT_ELECTRICAL, DEFAULT_PAINTING,
  LAMB_GRILL_PRESET,
  type ProjectState,
} from '../types/project'
import {
  applyFireplacePurpose,
  applyLambGrillPreset,
  calcFireplace,
  describeAutoFireplaceParams,
  detectFireplacePurpose,
  fireplaceGeometry,
  resolveFireplaceLayout,
} from './fireplace'
import { validateModuleResult, validateNoDuplicatePurchases } from './validateResult'

function baseProject(fireplace = DEFAULT_FIREPLACE): ProjectState {
  return {
    name: 'Kamin test',
    moduleId: 'fireplace',
    updatedAt: '2026-03-15T10:00:00.000Z',
    gateFence: { ...DEFAULT_GATE_FENCE },
    fireplace: { ...fireplace },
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
  }
}

describe('fireplace calculator', () => {
  it('returns brick and mortar totals with waste', () => {
    const result = calcFireplace(DEFAULT_FIREPLACE)
    const bricks = result.materials.find((m) => m.id === 'bricks')!
    expect(bricks.totalQty).toBeGreaterThanOrEqual(bricks.cleanQty)
    expect(bricks.wasteQty).toBeGreaterThan(0)

    const mortar = result.materials.find((m) => m.id === 'mortar')!
    expect(mortar.unit).toBe('m³')
    expect(mortar.totalQty).toBeGreaterThanOrEqual(0.05)
    // Bez mikroskopske 0,01 greške
    expect(mortar.totalQty).toBeGreaterThan(0.05)

    const geo = fireplaceGeometry(DEFAULT_FIREPLACE)
    expect(geo.widthCm).toBe(DEFAULT_FIREPLACE.widthCm)
    expect(geo.includeHood).toBe(true)
  })

  it('reduces bricks when hood disabled', () => {
    const withHood = calcFireplace({ ...DEFAULT_FIREPLACE, includeHood: true })
    const noHood = calcFireplace({ ...DEFAULT_FIREPLACE, includeHood: false })
    expect(Number(withHood.extras.hoodBricks)).toBeGreaterThan(0)
    expect(Number(noHood.extras.hoodBricks)).toBe(0)
    const a = withHood.materials.find((m) => m.id === 'bricks')!.cleanQty
    const b = noHood.materials.find((m) => m.id === 'bricks')!.cleanQty
    expect(a).toBeGreaterThanOrEqual(b)
  })

  it('does not duplicate chamotte as separate plate purchase row', () => {
    const result = calcFireplace(DEFAULT_FIREPLACE)
    expect(result.materials.filter((m) => m.id === 'chamotte-bricks')).toHaveLength(1)
    expect(result.materials.find((m) => m.id === 'chamotte-plates')).toBeUndefined()
  })

  it('pečenjara adds lift doors, damper, hearth, ash drawer once each', () => {
    const result = calcFireplace(DEFAULT_FIREPLACE)
    expect(DEFAULT_FIREPLACE.pecenjara).toBe(true)
    expect(result.materials.find((m) => m.id === 'lift-doors')?.totalQty).toBe(1)
    expect(result.materials.find((m) => m.id === 'damper')?.totalQty).toBe(1)
    expect(result.materials.find((m) => m.id === 'hearth-plate')?.totalQty).toBe(1)
    expect(result.materials.find((m) => m.id === 'ash-drawer')?.totalQty).toBe(1)
    const ids = result.materials.map((m) => m.id)
    expect(new Set(ids).size).toBe(ids.length)
  })
})

describe('lamb spit + side table + slab', () => {
  it('applyLambGrillPreset widens firebox and enables table/slab', () => {
    const next = applyLambGrillPreset(DEFAULT_FIREPLACE, { lambSpit: true })
    expect(next.lambSpit).toBe(true)
    expect(next.sideTable).toBe(true)
    expect(next.includeSlab).toBe(true)
    expect(next.fireboxWidthCm).toBeGreaterThanOrEqual(120)
    expect(next.fireboxDepthCm).toBeGreaterThanOrEqual(55)
    expect(next.sideTableWidthCm).toBeGreaterThanOrEqual(90)
    expect(next.widthCm).toBeGreaterThanOrEqual(LAMB_GRILL_PRESET.widthCm!)
  })

  it('resolveFireplaceLayout auto slab covers body + table', () => {
    const p = applyLambGrillPreset(DEFAULT_FIREPLACE, { lambSpit: true })
    const layout = resolveFireplaceLayout(p)
    expect(layout.sideTable).toBe(true)
    expect(layout.includeSlab).toBe(true)
    expect(layout.overallWidthCm).toBe(layout.bodyWidthCm + layout.sideTableWidthCm)
    expect(layout.slabLengthCm).toBeGreaterThanOrEqual(layout.overallWidthCm)
    expect(layout.slabThicknessCm).toBe(15)
  })

  it('spec has slab m³, mesh, bricks, chamotte, mortars, spit steel — one row each', () => {
    const p = applyLambGrillPreset(DEFAULT_FIREPLACE, { lambSpit: true })
    const result = computeModuleResult(baseProject(p))
    const ids = result.materials.map((m) => m.id)
    expect(ids).toContain('slab-concrete')
    expect(ids).toContain('slab-mesh')
    expect(ids).toContain('bricks')
    expect(ids).toContain('chamotte-bricks')
    expect(ids).toContain('mortar')
    expect(ids).toContain('fire-mortar')
    expect(ids).toContain('lintel')
    expect(ids).toContain('chimney-cap')
    expect(ids).toContain('spit-supports')
    expect(ids).toContain('grill-grate')
    expect(ids).toContain('table-top')

    const slab = result.materials.find((m) => m.id === 'slab-concrete')!
    expect(slab.unit).toBe('m³')
    expect(slab.cleanQty).toBeGreaterThan(0.1)
    expect(slab.totalQty).toBeGreaterThanOrEqual(slab.cleanQty)
    expect(slab.note).toMatch(/\d+×\d+×\d+ cm/)
    expect(slab.note).toMatch(/gotove vreće betona od 25 kg|vreća cementa \(25 kg\)/)

    const mortar = result.materials.find((m) => m.id === 'mortar')!
    expect(mortar.totalQty).toBeGreaterThan(0.05)
    expect(mortar.note).toMatch(/vreća \(25 kg\)/)

    const lintel = result.materials.find((m) => m.id === 'lintel')!
    expect(lintel.name).toMatch(/Nadvratnik.*\d+ cm/)
    expect(lintel.note).toMatch(/oslonac/)
    expect(result.materials.find((m) => m.id === 'chimney-cap')!.name).toMatch(/\d+×\d+ cm/)
    expect(result.materials.find((m) => m.id === 'grill-grate')!.name).toMatch(/\d+×\d+ cm/)
    expect(result.cutList.some((c) => c.id === 'cut-chimney-cap')).toBe(true)
    expect(result.cutList.some((c) => c.id === 'cut-grate')).toBe(true)
    expect(result.cutList.some((c) => c.id === 'cut-spit')).toBe(true)

    // Jedinstveni id-jevi / bez duplog reda iste nabavke
    expect(new Set(ids).size).toBe(ids.length)
    expect(validateNoDuplicatePurchases(result.materials)).toEqual([])
    expect(validateModuleResult(result)).toEqual([])
  })

  it('geometry exposes connected slab/table/spit flags for 3D', () => {
    const p = applyLambGrillPreset(DEFAULT_FIREPLACE, { lambSpit: true })
    const geo = fireplaceGeometry(p)
    expect(geo.lambSpit).toBe(true)
    expect(geo.sideTable).toBe(true)
    expect(geo.includeSlab).toBe(true)
    expect(geo.overallWidthCm).toBeGreaterThan(geo.widthCm)
    expect(geo.slabLengthCm).toBeGreaterThan(0)
  })

  it('detectFireplacePurpose from “kamin za janje i bočni stolić”', () => {
    expect(detectFireplacePurpose('kamin za janje i bočni stolić')).toBe('lambSpit')
    expect(detectFireplacePurpose('vanjski roštilj')).toBe('outdoorGrill')
    expect(detectFireplacePurpose('kamin sa stolićem za pripremu')).toBe('sideTable')
  })

  it('applyFireplacePurpose fills all dims without manual entry', () => {
    const p = applyFireplacePurpose(DEFAULT_FIREPLACE, 'lambSpit')
    expect(p.fireboxWidthCm).toBeGreaterThanOrEqual(120)
    expect(p.fireboxDepthCm).toBeGreaterThanOrEqual(55)
    expect(p.sideTable).toBe(true)
    expect(p.includeSlab).toBe(true)
    expect(p.sideTableWidthCm).toBeGreaterThanOrEqual(90)
    const lines = describeAutoFireplaceParams(p)
    expect(lines.some((l) => /Automatski parametri/i.test(l))).toBe(true)
    const result = computeModuleResult(baseProject(p))
    expect(result.summary.some((s) => /Automatski parametri/i.test(s))).toBe(true)
    expect(result.materials.find((m) => m.id === 'slab-concrete')).toBeTruthy()
    expect(result.materials.find((m) => m.id === 'spit-supports')).toBeTruthy()
  })
})
