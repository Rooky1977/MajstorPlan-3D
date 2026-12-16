import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computeModuleResult } from '../calculators'
import {
  DEFAULT_BATHROOM,
  DEFAULT_ELECTRICAL,
  DEFAULT_FIREPLACE,
  DEFAULT_GATE_FENCE,
  DEFAULT_PAINTING,
  type ProjectState,
} from '../types/project'
import {
  applyManualMaterialsToResult,
  mergeManualMaterialLists,
  sanitizeManualMaterials,
} from './manualMaterials'
import { loadShopPrices, saveShopPrices } from './shoppingStorage'
import { applyAuditFindings } from './applyAuditFindings'
import type { AuditReport } from '../types/aiAudit'

const mem = new Map<string, string>()

function stubStorage() {
  mem.clear()
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => (mem.has(k) ? mem.get(k)! : null),
    setItem: (k: string, v: string) => {
      mem.set(k, v)
    },
    removeItem: (k: string) => {
      mem.delete(k)
    },
  })
}

function baseProject(partial?: Partial<ProjectState>): ProjectState {
  return {
    name: 'Manual mat test',
    moduleId: 'gateFence',
    updatedAt: '2026-03-16T12:00:00.000Z',
    gateFence: { ...DEFAULT_GATE_FENCE },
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
    ...partial,
  }
}

describe('manualMaterials', () => {
  beforeEach(() => {
    stubStorage()
    saveShopPrices({})
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('sanitizes addMaterials and fills BiH/0 unit price', () => {
    const list = sanitizeManualMaterials([
      { name: 'Vertikalni zasun', unit: 'kom', qty: 1 },
      { name: '', unit: 'kom', qty: 1 },
      { id: 'ai-lock', name: 'Brava', unit: 'kom', qty: 1, unitPriceKm: 28 },
      { name: 'Bad', unit: 'kom', qty: 0 },
    ])
    expect(list).toHaveLength(2)
    expect(list[0].name).toBe('Vertikalni zasun')
    expect(list[0].group).toBe('metal')
    expect(typeof list[0].unitPriceKm).toBe('number')
    expect(list[1].id).toMatch(/ai-lock/)
    expect(list[1].unitPriceKm).toBe(28)
  })

  it('merge replaces by id', () => {
    const merged = mergeManualMaterialLists(
      [{ id: 'ai-a', name: 'A', unit: 'kom', qty: 1 }],
      [{ id: 'ai-a', name: 'A2', unit: 'kom', qty: 2, unitPriceKm: 5 }],
    )
    expect(merged).toHaveLength(1)
    expect(merged[0].name).toBe('A2')
    expect(merged[0].qty).toBe(2)
  })

  it('computeModuleResult inserts AI materials into spec and shopping', () => {
    const state = baseProject({
      manualMaterials: [
        {
          id: 'ai-floor-stop',
          name: 'Podni graničnik',
          unit: 'kom',
          qty: 1,
          unitPriceKm: 12,
          group: 'metal',
        },
        {
          id: 'ai-sifon',
          name: 'Sifon umivaonik Ø40',
          unit: 'kom',
          qty: 1,
          unitPriceKm: 0,
          group: 'plumbing',
        },
      ],
    })
    const result = computeModuleResult(state)
    expect(result.materials.some((m) => m.id === 'ai-floor-stop')).toBe(true)
    expect(result.materials.some((m) => m.name === 'Podni graničnik')).toBe(true)
    const shopStop = result.shoppingList?.find((s) => s.id === 'mat-ai-floor-stop')
    expect(shopStop?.group).toBe('metal')
    expect(shopStop?.qty).toBe(1)
    const shopSifon = result.shoppingList?.find((s) => s.id === 'mat-ai-sifon')
    expect(shopSifon?.group).toBe('plumbing')
  })

  it('does not overwrite existing calculator material ids', () => {
    const raw = computeModuleResult(baseProject())
    const firstId = raw.materials[0]?.id
    expect(firstId).toBeTruthy()
    const patched = applyManualMaterialsToResult(raw, [
      {
        id: firstId!,
        name: 'Hijack',
        unit: 'kom',
        qty: 99,
      },
    ])
    expect(patched.materials.find((m) => m.id === firstId)?.name).not.toBe('Hijack')
  })

  it('Primijeni addMaterials → SSOT + seed cijene + specifikacija', () => {
    const report: AuditReport = {
      version: 1,
      provider: 'gemini',
      assumptions: [],
      findings: [
        {
          id: 'miss-lock',
          severity: 'warn',
          category: 'structure',
          title: 'Nedostaje brava',
          detail: 'Dodaj bravu i zasun',
          patches: {
            addMaterials: [
              {
                id: 'ai-brava',
                name: 'Brava za kapiju',
                unit: 'kom',
                qty: 1,
                unitPriceKm: 22,
                group: 'metal',
              },
              {
                id: 'ai-zasun',
                name: 'Vertikalni zasun',
                unit: 'kom',
                qty: 1,
                unitPriceKm: 0,
              },
            ],
          },
        },
      ],
    }
    const { project, appliedFindingIds } = applyAuditFindings(baseProject(), report)
    expect(appliedFindingIds).toContain('miss-lock')
    expect(project.manualMaterials?.some((m) => m.id === 'ai-brava')).toBe(true)
    expect(project.manualMaterials?.some((m) => /zasun/i.test(m.name))).toBe(true)

    const prices = loadShopPrices()
    expect(prices['mat-ai-brava']).toBe(22)
    expect(prices['mat-ai-zasun']).toBe(0)

    const result = computeModuleResult(project)
    expect(result.materials.some((m) => m.name === 'Brava za kapiju')).toBe(true)
    expect(result.materials.some((m) => m.name === 'Vertikalni zasun')).toBe(true)
    expect(result.shoppingList?.some((s) => s.id === 'mat-ai-brava')).toBe(true)
  })
})
