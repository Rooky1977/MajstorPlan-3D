import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  DEFAULT_BATHROOM,
  DEFAULT_ELECTRICAL,
  DEFAULT_FIREPLACE,
  DEFAULT_GATE_FENCE,
  DEFAULT_PAINTING,
  type ProjectState,
} from '../types/project'
import type { AuditReport } from '../types/aiAudit'
import {
  applyAuditFindings,
  findingHasPatch,
  sanitizeAuditPatches,
} from './applyAuditFindings'
import { parseAuditReportJson } from './aiAuditClient'

const mem = new Map<string, string>()

beforeEach(() => {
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
})

afterEach(() => {
  vi.unstubAllGlobals()
})

function baseProject(): ProjectState {
  return {
    name: 'AI audit test',
    moduleId: 'bathroom',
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
  }
}

describe('applyAuditFindings', () => {
  it('applies whitelisted bathroom/electrical patches and ignores qty fields', () => {
    const report: AuditReport = {
      version: 1,
      provider: 'gemini',
      assumptions: ['Vertikala uz zadnji zid'],
      findings: [
        {
          id: 'bath-1',
          severity: 'warn',
          category: 'plumbing',
          title: 'Podigni pad',
          detail: 'Pad treba 1,5–2%',
          summaryNote: 'AI: pad kanalizacije usklađen',
          patches: {
            bathroom: {
              // @ts-expect-error namjerno nepoznato polje iz AI
              totalQty: 99,
              doorWidthCm: 80,
            },
          },
        },
        {
          id: 'elec-1',
          severity: 'error',
          category: 'electrical',
          title: 'IP44 utičnice',
          detail: 'Dodaj IP44 u mokroj zoni',
          patches: {
            electrical: { socketsIp44: 2, boiler: true },
          },
        },
      ],
    }

    const { project, appliedFindingIds, notes } = applyAuditFindings(baseProject(), report)
    expect(appliedFindingIds).toContain('bath-1')
    expect(appliedFindingIds).toContain('elec-1')
    expect(project.bathroom.doorWidthCm).toBe(80)
    expect(project.electrical.socketsIp44).toBe(2)
    expect(project.electrical.boiler).toBe(true)
    expect((project.bathroom as Record<string, unknown>).totalQty).toBeUndefined()
    expect(notes.some((n) => /pad|Pretpostavka/i.test(n))).toBe(true)
  })

  it('respects selected finding ids', () => {
    const report: AuditReport = {
      version: 1,
      provider: 'groq',
      assumptions: [],
      findings: [
        {
          id: 'a',
          severity: 'info',
          category: 'general',
          title: 'A',
          detail: 'A',
          patches: { bathroom: { doorWidthCm: 70 } },
        },
        {
          id: 'b',
          severity: 'info',
          category: 'general',
          title: 'B',
          detail: 'B',
          patches: { bathroom: { doorWidthCm: 90 } },
        },
      ],
    }
    const { project } = applyAuditFindings(baseProject(), report, new Set(['a']))
    expect(project.bathroom.doorWidthCm).toBe(70)
  })

  it('sanitize drops unknown patch keys', () => {
    const clean = sanitizeAuditPatches({
      bathroom: { doorWidthCm: 75, foo: 1 } as never,
    })
    expect(clean.bathroom?.doorWidthCm).toBe(75)
    expect((clean.bathroom as Record<string, unknown> | undefined)?.foo).toBeUndefined()
  })

  it('parseAuditReportJson accepts loose JSON', () => {
    const report = parseAuditReportJson(
      {
        findings: [
          {
            severity: 'warn',
            category: 'plumbing',
            title: 'Sifon',
            detail: 'Dodaj sifon',
          },
        ],
        assumptions: ['WC ugaoni'],
      },
      'gemini',
    )
    expect(report.version).toBe(1)
    expect(report.provider).toBe('gemini')
    expect(report.findings).toHaveLength(1)
    expect(findingHasPatch(report.findings[0])).toBe(false)
  })

  it('applies planOverlays routes and marks from AI patch', () => {
    const report: AuditReport = {
      version: 1,
      provider: 'gemini',
      assumptions: [],
      findings: [
        {
          id: 'route-1',
          severity: 'info',
          category: 'plumbing',
          title: 'Trasa odvoda',
          detail: 'HV + odvod',
          patches: {
            planOverlays: {
              routes: [
                {
                  id: 'd1',
                  kind: 'drain',
                  viewId: 'bath-plan',
                  points: [
                    { x: 10, y: 10 },
                    { x: 80, y: 90 },
                  ],
                  fallPercent: 1.5,
                },
              ],
              marks: [{ id: 'v1', viewId: 'bath-plan', x: 40, y: 40, text: 'Ventil' }],
            },
          },
        },
      ],
    }
    const { project, appliedFindingIds } = applyAuditFindings(baseProject(), report)
    expect(appliedFindingIds).toContain('route-1')
    expect(project.planOverlays?.routes).toHaveLength(1)
    expect(project.planOverlays?.routes[0].kind).toBe('drain')
    expect(project.planOverlays?.marks[0].text).toBe('Ventil')
    expect(findingHasPatch(report.findings[0])).toBe(true)
  })

  it('applies addMaterials whitelist into project.manualMaterials', () => {
    const report: AuditReport = {
      version: 1,
      provider: 'groq',
      assumptions: [],
      findings: [
        {
          id: 'mat-1',
          severity: 'warn',
          category: 'plumbing',
          title: 'Nedostaje ventil',
          detail: 'Dodaj kutni ventil',
          patches: {
            addMaterials: [
              {
                id: 'ai-angle-valve',
                name: 'Kutni ventil 1/2"',
                unit: 'kom',
                qty: 2,
                unitPriceKm: 8.5,
                group: 'plumbing',
              },
            ],
          },
        },
      ],
    }
    expect(findingHasPatch(report.findings[0])).toBe(true)
    const { project, appliedFindingIds } = applyAuditFindings(baseProject(), report)
    expect(appliedFindingIds).toContain('mat-1')
    expect(project.manualMaterials).toHaveLength(1)
    expect(project.manualMaterials![0].name).toMatch(/ventil/i)
    expect(project.manualMaterials![0].qty).toBe(2)
    expect(project.manualMaterials![0].unitPriceKm).toBe(8.5)
  })
})

