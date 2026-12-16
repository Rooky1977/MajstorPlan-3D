import { describe, expect, it } from 'vitest'
import { computeModuleResult } from '../calculators'
import {
  DEFAULT_BATHROOM,
  DEFAULT_ELECTRICAL,
  DEFAULT_FIREPLACE,
  DEFAULT_GATE_FENCE,
  DEFAULT_PAINTING,
  type ProjectState,
} from '../types/project'
import { parseAuditReportJson } from './aiAuditClient'
import { applyAuditFindings } from './applyAuditFindings'
import { buildAuditCalcSnapshot } from './auditCalcSnapshot'
import { findingHasPatch } from './applyAuditFindings'

function project(): ProjectState {
  return {
    name: 'Calc snapshot',
    moduleId: 'gateFence',
    updatedAt: '2026-03-16T12:00:00.000Z',
    gateFence: { ...DEFAULT_GATE_FENCE, postEmbedDepthCm: 40 },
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

describe('auditCalcSnapshot + patch alias', () => {
  it('includes materials, cutList, extras and integrity rows', () => {
    const state = project()
    const snap = buildAuditCalcSnapshot(state, computeModuleResult(state))
    expect(snap.moduleId).toBe('gateFence')
    expect(Array.isArray(snap.materials)).toBe(true)
    expect((snap.materials as unknown[]).length).toBeGreaterThan(0)
    expect(Array.isArray(snap.cutList)).toBe(true)
    expect(Array.isArray(snap.materialIntegrity)).toBe(true)
    expect(snap.extras).toBeTruthy()
  })

  it('parses patch alias and code_bug + codeTarget', () => {
    const report = parseAuditReportJson(
      {
        findings: [
          {
            id: 'p1',
            severity: 'error',
            category: 'structure',
            title: 'Ukop',
            detail: 'Podigni ukop',
            patch: { gateFence: { postEmbedDepthCm: 80 } },
          },
          {
            id: 'bug1',
            severity: 'error',
            category: 'code_bug',
            title: 'Formula betona',
            detail: 'Pogrešan zbir',
            codeTarget: 'gateFence.concreteVolumeM3',
          },
        ],
        assumptions: [],
      },
      'gemini',
    )
    expect(report.findings[0].patches?.gateFence?.postEmbedDepthCm).toBe(80)
    expect(findingHasPatch(report.findings[0])).toBe(true)
    expect(report.findings[1].category).toBe('code_bug')
    expect(report.findings[1].codeTarget).toBe('gateFence.concreteVolumeM3')
    expect(findingHasPatch(report.findings[1])).toBe(false)

    const { project: next } = applyAuditFindings(project(), report, new Set(['p1']))
    expect(next.gateFence.postEmbedDepthCm).toBe(80)
    const recalced = computeModuleResult(next)
    expect(recalced.materials.length).toBeGreaterThan(0)
  })
})
