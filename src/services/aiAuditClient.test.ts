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
import {
  AI_AUDIT_SYSTEM,
  AI_AUDIT_TIMEOUT_MS,
  buildAuditPrompt,
  formatAuditDuration,
} from './aiAuditClient'
import {
  buildAuditCalcSnapshot,
  buildAuditCalcSnapshotCompact,
} from './auditCalcSnapshot'

function project(): ProjectState {
  return {
    name: 'Prompt test',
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

describe('aiAuditClient prompt speed modes', () => {
  it('system asks for short JSON findings', () => {
    expect(AI_AUDIT_SYSTEM).toMatch(/JSON|sažeto|krat/i)
    expect(AI_AUDIT_SYSTEM).toMatch(/patches|patch/i)
    expect(AI_AUDIT_SYSTEM).toMatch(/zabranjeno|computeModuleResult/i)
    expect(AI_AUDIT_SYSTEM).toMatch(/0 u SSOT = AUTO|0=AUTO/i)
  })

  it('manual prompt is fuller than auto compact prompt', () => {
    const state = project()
    const result = computeModuleResult(state)
    const full = buildAuditPrompt(state, result, 'manual')
    const compact = buildAuditPrompt(state, result, 'auto')
    expect(full.length).toBeGreaterThan(compact.length)
    expect(compact).toMatch(/MODE=auto/)
    expect(full).toMatch(/MODE=manual/)
    expect(full).toMatch(/Whitelist|drawingPlan|code_bug/i)
    expect(compact).toMatch(/drawingPlan|patches/i)
    expect(full).toMatch(/0=auto/i)
    expect(full).not.toMatch(/izračunaj ukupnu cijenu/i)
  })

  it('compact snapshot is smaller than full', () => {
    const state = project()
    const result = computeModuleResult(state)
    const full = JSON.stringify(buildAuditCalcSnapshot(state, result))
    const compact = JSON.stringify(buildAuditCalcSnapshotCompact(state, result))
    expect(compact.length).toBeLessThan(full.length)
  })

  it('formats duration and exposes timeouts', () => {
    expect(formatAuditDuration(3400)).toBe('3.4')
    expect(AI_AUDIT_TIMEOUT_MS.auto).toBeLessThan(AI_AUDIT_TIMEOUT_MS.manual)
  })
})
