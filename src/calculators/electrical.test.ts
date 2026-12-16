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
  calcElectrical,
  detectElectricalIntent,
  electricalAreaM2,
  resolveElectricalCircuits,
  resolveElectricalFloorLayout,
  STANDARD_CEILING_CM,
  suggestedElectricalRoomDims,
  syncElectricalRoomMetrics,
} from './electrical'
import { computeModuleResult } from './index'
import { buildMasterWarnings } from './masterWarnings'
import { buildShoppingList } from './shoppingList'
import { validateModuleResult, validateNoDuplicatePurchases } from './validateResult'

function project(electrical = DEFAULT_ELECTRICAL): ProjectState {
  return {
    name: 'Elektro test',
    moduleId: 'electrical',
    updatedAt: '2026-03-16T10:00:00.000Z',
    gateFence: { ...DEFAULT_GATE_FENCE },
    fireplace: { ...DEFAULT_FIREPLACE },
    painting: { ...DEFAULT_PAINTING },
    bathroom: { ...DEFAULT_BATHROOM },
    electrical: { ...electrical },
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

describe('electrical', () => {
  it('detects electrical intent', () => {
    expect(detectElectricalIntent('elektroinstalacije FID i utičnice')).toBe(true)
    expect(detectElectricalIntent('kupatilo tuš')).toBe(false)
  })

  it('room dims L×W×H sync area and route; height defaults to standard', () => {
    expect(STANDARD_CEILING_CM).toBe(250)
    expect(electricalAreaM2(1000, 550)).toBe(55)
    const synced = syncElectricalRoomMetrics({
      ...DEFAULT_ELECTRICAL,
      lengthCm: 400,
      widthCm: 350,
      heightCm: 0 as unknown as number,
    })
    expect(synced.heightCm).toBe(250)
    expect(synced.areaM2).toBe(14)
    expect(synced.routeLengthM).toBeGreaterThan(8)
    expect(suggestedElectricalRoomDims('bathroom').heightCm).toBe(250)
    expect(suggestedElectricalRoomDims('room').lengthCm).toBe(400)
  })

  it('CAD apartment layout has rooms, GRO, lights and sockets', () => {
    const layout = resolveElectricalFloorLayout(DEFAULT_ELECTRICAL)
    expect(layout.mode).toBe('apartment')
    expect(layout.rooms.some((r) => /DNEVNI/i.test(r.label))).toBe(true)
    expect(layout.rooms.some((r) => /ULAZ/i.test(r.label))).toBe(true)
    expect(layout.devices.some((d) => d.kind === 'panel')).toBe(true)
    expect(layout.devices.some((d) => d.kind === 'light')).toBe(true)
    expect(layout.devices.some((d) => d.kind === 'socket')).toBe(true)
    expect(layout.devices.some((d) => d.kind === 'switch')).toBe(true)
    expect(layout.devices.every((d) => d.catalogNo > 0)).toBe(true)
  })

  it('resolveElectricalCircuits groups lights/sockets/dedicated', () => {
    const plan = resolveElectricalCircuits({
      ...DEFAULT_ELECTRICAL,
      boiler: true,
      washingMachine: true,
      induction3ph: true,
    })
    expect(plan.circuits.some((c) => c.id === 'circ-light')).toBe(true)
    expect(plan.circuits.some((c) => c.id === 'circ-sockets')).toBe(true)
    expect(plan.circuits.some((c) => c.id === 'circ-boiler' && c.dedicated)).toBe(true)
    expect(plan.circuits.some((c) => c.id === 'circ-induction')).toBe(true)
    expect([12, 18, 24, 36]).toContain(plan.panelModules)
    expect(plan.cable5x4M).toBeGreaterThan(0)
  })

  it('calcElectrical: cables, FID, panel, breakers — no duplicate rows', () => {
    const raw = calcElectrical(DEFAULT_ELECTRICAL)
    expect(raw.materials.find((m) => m.id === 'cable-15')).toBeTruthy()
    expect(raw.materials.find((m) => m.id === 'cable-25')).toBeTruthy()
    expect(raw.materials.find((m) => m.id === 'rcd')?.name).toMatch(/FID|RCD/)
    expect(raw.materials.find((m) => m.id === 'panel')?.totalQty).toBe(1)
    expect(raw.materials.find((m) => m.id === 'breaker-b10')?.totalQty).toBeGreaterThanOrEqual(1)
    expect(raw.materials.find((m) => m.id === 'breaker-b16')?.totalQty).toBeGreaterThanOrEqual(1)

    const ids = raw.materials.map((m) => m.id)
    expect(new Set(ids).size).toBe(ids.length)

    const result = computeModuleResult(project())
    expect(validateModuleResult(result)).toEqual([])
    expect(validateNoDuplicatePurchases(result.materials)).toEqual([])
    // 3×1,5 ne smije nestati nakon dedupe (PP-Y hyphen bug)
    expect(result.materials.find((m) => m.id === 'cable-15')?.totalQty).toBeGreaterThan(0)
    expect(result.materials.find((m) => m.id === 'cable-25')?.totalQty).toBeGreaterThan(0)
    expect(result.shoppingList?.some((s) => s.id === 'mat-cable-15')).toBe(true)

    const shop = buildShoppingList('electrical', result)
    expect(shop.some((s) => s.group === 'electrical')).toBe(true)
  })

  it('bathroom scope warnings mention zones and FID', () => {
    const warnings = buildMasterWarnings(project({ ...DEFAULT_ELECTRICAL, scope: 'bathroom' }))
    expect(warnings.some((w) => /Zone 0\/1\/2|FID/i.test(w.message))).toBe(true)
  })

  it('induction adds 5×4 cable and dedicated circuit', () => {
    const result = computeModuleResult(
      project({ ...DEFAULT_ELECTRICAL, induction3ph: true, oven: true }),
    )
    expect(result.materials.find((m) => m.id === 'cable-5x4')).toBeTruthy()
    expect(result.materials.find((m) => m.id === 'breaker-c16')?.totalQty).toBeGreaterThanOrEqual(1)
  })
})
