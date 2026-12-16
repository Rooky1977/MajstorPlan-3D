import { describe, expect, it } from 'vitest'
import {
  DEFAULT_FIREPLACE,
  DEFAULT_GATE_FENCE,
  DEFAULT_BATHROOM, DEFAULT_ELECTRICAL, DEFAULT_PAINTING,
  DEFAULT_SLIDING_GATE,
} from '../types/project'
import { parseProjectHintLocally } from '../services/optionalTextParser'
import { buildProjectPlan } from '../plans/buildPlan'
import { computeModuleResult } from './index'
import {
  DEFAULT_SIDE_ENTRANCE_WIDTH_CM,
  detectSideEntranceIntent,
  resolveSideEntrance,
} from './sideEntrance'

describe('sideEntrance SSOT', () => {
  it('defaults width to 95 cm', () => {
    expect(DEFAULT_SIDE_ENTRANCE_WIDTH_CM).toBe(95)
    const layout = resolveSideEntrance({
      ...DEFAULT_GATE_FENCE,
      ...DEFAULT_SLIDING_GATE,
      sideEntrance: true,
      sideEntranceWidthCm: 0,
    })
    expect(layout.enabled).toBe(true)
    expect(layout.openingCm).toBe(95)
    expect(layout.posts).toBe(2)
    expect(layout.hinges).toBeGreaterThanOrEqual(3)
    expect(layout.locks).toBe(1)
    expect(layout.handles).toBe(1)
  })

  it('detects poseban neovisan ulaz and vratanca', () => {
    expect(detectSideEntranceIntent('klizna kapija + poseban neovisan ulaz')).toBe(true)
    expect(detectSideEntranceIntent('pješačka vratanca uz kapiju')).toBe(true)
    expect(detectSideEntranceIntent('samo klizna kapija 400x150')).toBe(false)
  })

  it('parser + compute: klizna + poseban neovisan ulaz → vratanca, beton, vreće, kupovina', () => {
    const parsed = parseProjectHintLocally('klizna kapija + poseban neovisan ulaz')
    expect(parsed.moduleHint).toBe('gateFence')
    expect(parsed.patches.gateFence?.mode).toBe('sliding')
    expect(parsed.patches.gateFence?.sideEntrance).toBe(true)
    expect(parsed.patches.gateFence?.sideEntranceWidthCm).toBe(95)
    expect(parsed.notes.some((n) => /vratanca|poseban|pješački/i.test(n))).toBe(true)

    const project = {
      name: 'Klizna + ulaz',
      moduleId: 'gateFence' as const,
      updatedAt: '2026-03-16T10:00:00.000Z',
      gateFence: {
        ...DEFAULT_GATE_FENCE,
        ...DEFAULT_SLIDING_GATE,
        ...parsed.patches.gateFence!,
        mode: 'sliding' as const,
        sideEntrance: true,
        sideEntranceWidthCm: parsed.patches.gateFence!.sideEntranceWidthCm ?? 95,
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
    }

    const result = computeModuleResult(project)
    expect(result.extras.sideEntrance).toBe(1)
    expect(result.extras.posts).toBe(4)
    expect(result.cutList.some((c) => /vratanca|ulaz/i.test(c.label) || c.id.startsWith('cut-side'))).toBe(
      true,
    )
    expect(result.materials.find((m) => m.id === 'side-lock')).toBeTruthy()
    expect(result.materials.find((m) => m.id === 'side-handle')).toBeTruthy()
    expect(result.materials.find((m) => m.id === 'hinges')?.totalQty).toBeGreaterThanOrEqual(3)

    const concrete = result.materials.find((m) => m.id === 'concrete')!
    expect(concrete.unit).toBe('m³')
    expect(concrete.totalQty).toBeGreaterThan(0)
    expect(concrete.note).toMatch(/vreća|vreca/i)
    expect(concrete.note).toMatch(/stubovi 4×/)

    const shopping = result.shoppingList ?? []
    expect(shopping.some((s) => s.group === 'metal' && /brava|šark|sark|kvak|cijev|šina/i.test(s.name))).toBe(
      true,
    )
    expect(shopping.some((s) => s.group === 'building' && /beton/i.test(s.name) && s.unit === 'm³')).toBe(
      true,
    )
    expect(shopping.filter((s) => /beton/i.test(s.name) && (s.unit === 'm³' || s.unit === 'vreća'))).toHaveLength(1)
    expect(shopping.some((s) => s.group === 'consumables')).toBe(true)

    const plan = buildProjectPlan(project, result)
    const front = plan.views.find((v) => v.id === 'front')!
    expect(front.contentWidthCm).toBeGreaterThan(project.gateFence.widthCm)
    expect(front.shapes.some((s) => s.id.startsWith('side-'))).toBe(true)
    expect(front.dimensions.some((d) => /ulaz|vratanca/i.test(d.label ?? ''))).toBe(true)
  })
})
