import { describe, expect, it } from 'vitest'
import { parseProjectHintLocally } from '../services/optionalTextParser'
import {
  DEFAULT_FIREPLACE,
  DEFAULT_GATE_FENCE,
  DEFAULT_BATHROOM, DEFAULT_ELECTRICAL, DEFAULT_PAINTING,
  DRYWALL_OPENING_PRESET,
  type ProjectState,
} from '../types/project'
import {
  applyDrywallDefaults,
  calcDrywall,
  detectDrywallIntent,
  drywallBoardAreaM2,
  drywallCdCount,
} from './drywall'
import { computeModuleResult } from './index'
import { buildMasterWarnings } from './masterWarnings'
import { validateModuleResult, validateNoDuplicatePurchases } from './validateResult'

function project(painting: Partial<ProjectState['painting']> = {}): ProjectState {
  return {
    name: 'Rigips test',
    moduleId: 'painting',
    updatedAt: '2026-03-15T10:00:00.000Z',
    gateFence: { ...DEFAULT_GATE_FENCE },
    fireplace: { ...DEFAULT_FIREPLACE },
    painting: { ...DEFAULT_PAINTING, ...DRYWALL_OPENING_PRESET, ...painting },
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

describe('detectDrywallIntent', () => {
  it('detects rigips / zatvaranje otvora / pregradni zid', () => {
    expect(detectDrywallIntent('zatvori otvor u zidu rigipsom')).toBe(true)
    expect(detectDrywallIntent('gips ploče 90x210')).toBe(true)
    expect(detectDrywallIntent('pregradni zid GKP')).toBe(true)
    expect(detectDrywallIntent('obično krečenje sobe')).toBe(false)
  })
})

describe('calcDrywall', () => {
  it('default 90×210 single-sided: boards, UD/CD, tapes, compound, fasteners — one row each', () => {
    const p = applyDrywallDefaults(DEFAULT_PAINTING)
    expect(drywallBoardAreaM2(p)).toBe(2.4)
    expect(drywallCdCount(90, 40)).toBe(3)
    const dw = calcDrywall(p)
    const ids = dw.materials.map((m) => m.id)
    expect(ids).toEqual([
      'gkp-boards',
      'ud-profiles',
      'cd-profiles',
      'ud-seal-tape',
      'joint-tape',
      'joint-compound',
      'drywall-dowels',
      'drywall-screws',
    ])
    expect(new Set(ids).size).toBe(ids.length)
    expect(dw.materials.find((m) => m.id === 'gkp-boards')!.totalQty).toBeGreaterThanOrEqual(1)
    expect(dw.materials.find((m) => m.id === 'ud-profiles')!.unit).toBe('šipka')
    expect(dw.materials.find((m) => m.id === 'joint-compound')!.note).toMatch(/vreća \(25 kg\)/)
    expect(dw.cutList.some((c) => /UD/.test(c.label))).toBe(true)
    expect(dw.cutList.some((c) => /CD/.test(c.label))).toBe(true)
  })

  it('double-sided doubles board cover', () => {
    const one = calcDrywall(applyDrywallDefaults(DEFAULT_PAINTING, { drywallSides: 1 }))
    const two = calcDrywall(applyDrywallDefaults(DEFAULT_PAINTING, { drywallSides: 2 }))
    expect(Number(two.extras.drywallCoverM2)).toBeCloseTo(
      Number(one.extras.drywallCoverM2) * 2,
      5,
    )
    expect(Number(two.extras.drywallBoards)).toBeGreaterThanOrEqual(
      Number(one.extras.drywallBoards),
    )
  })
})

describe('painting module + drywall SSOT', () => {
  it('computeModuleResult merges drywall without duplicate purchases', () => {
    const result = computeModuleResult(project())
    expect(result.materials.some((m) => m.id === 'gkp-boards')).toBe(true)
    expect(result.materials.some((m) => m.id === 'paint')).toBe(true)
    expect(validateNoDuplicatePurchases(result.materials)).toEqual([])
    expect(validateModuleResult(result)).toEqual([])
    expect(result.warnings?.some((w) => w.id === 'drywall-wall-joint')).toBe(true)
    expect(result.shoppingList?.some((s) => /Gips-karton|UD |CD /.test(s.name))).toBe(true)
  })
})

describe('optional text → drywall', () => {
  it('parses “zatvori otvor 90x210 rigipsom”', () => {
    const r = parseProjectHintLocally('zatvori otvor 90x210 cm u zidu rigipsom')
    expect(r.moduleHint).toBe('painting')
    expect(r.patches.painting?.drywallEnabled).toBe(true)
    expect(r.patches.painting?.drywallWidthCm).toBe(90)
    expect(r.patches.painting?.drywallHeightCm).toBe(210)
    expect(r.notes.some((n) => /suva gradnja|rigips/i.test(n))).toBe(true)
  })
})

describe('drywall warnings', () => {
  it('warns when CD spacing is not 40 cm', () => {
    const w = buildMasterWarnings(
      project({ drywallEnabled: true, drywallCdSpacingCm: 60 }),
    )
    expect(w.some((x) => x.id === 'drywall-cd-spacing')).toBe(true)
  })
})
