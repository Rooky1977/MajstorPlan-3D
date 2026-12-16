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
import { AI_AUDIT_SYSTEM, buildAuditPrompt } from './aiAuditClient'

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

describe('aiAuditClient prompt', () => {
  it('includes system rules and full technical checklist', () => {
    expect(AI_AUDIT_SYSTEM).toMatch(/NE|zabranjeno|račun/i)
    expect(AI_AUDIT_SYSTEM).toMatch(/materijal|BiH|KM/i)

    const state = project()
    const prompt = buildAuditPrompt(state, computeModuleResult(state))
    expect(prompt).toContain('coldWater')
    expect(prompt).toContain('hotWater')
    expect(prompt).toContain('drain')
    expect(prompt).toMatch(/1[,.]5|pad/i)
    expect(prompt).toMatch(/45/)
    expect(prompt).toMatch(/FID|RCD/i)
    expect(prompt).toMatch(/IP44|IP/i)
    expect(prompt).toMatch(/PE|uzemljen/i)
    expect(prompt).toMatch(/planOverlays/)
    expect(prompt).toMatch(/addMaterials/)
    expect(prompt).toMatch(/brava|zasun|graničnik|sifon|osigura/i)
    expect(prompt).toMatch(/unitPriceKm/)
    expect(prompt).toMatch(/bath-plan/)
    expect(prompt).toMatch(/Primijeni/)
    expect(prompt).not.toMatch(/izračunaj ukupnu cijenu/i)
  })
})
