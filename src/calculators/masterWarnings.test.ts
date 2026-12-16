import { describe, expect, it } from 'vitest'
import {
  DEFAULT_FIREPLACE,
  DEFAULT_GATE_FENCE,
  DEFAULT_BATHROOM, DEFAULT_ELECTRICAL, DEFAULT_PAINTING,
  DEFAULT_SLIDING_GATE,
  type ProjectState,
} from '../types/project'
import { buildMasterWarnings } from './masterWarnings'
import { applyLambGrillPreset } from './fireplace'

function base(partial: Partial<ProjectState> = {}): ProjectState {
  return {
    name: 'Warn test',
    moduleId: 'gateFence',
    updatedAt: '2026-03-15T10:00:00.000Z',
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
    gateProfileManual: true,
    ...partial,
  }
}

describe('buildMasterWarnings', () => {
  it('warns on shallow sliding strip and shallow post embed', () => {
    const w = buildMasterWarnings(
      base({
        moduleId: 'gateFence',
        gateFence: {
          ...DEFAULT_GATE_FENCE,
          ...DEFAULT_SLIDING_GATE,
          mode: 'sliding',
          stripDepthCm: 25,
          postEmbedDepthCm: 40,
        },
      }),
    )
    expect(w.some((x) => x.id === 'gate-strip-shallow')).toBe(true)
    expect(w.some((x) => x.id === 'gate-post-embed-shallow')).toBe(true)
  })

  it('warns on thin frame for wide opening', () => {
    const w = buildMasterWarnings(
      base({
        gateProfileManual: true,
        gateFence: {
          ...DEFAULT_GATE_FENCE,
          mode: 'double',
          widthCm: 400,
          heightCm: 180,
          frameProfileCm: 3,
          frameThicknessCm: 2,
          wallThicknessMm: 1,
        },
      }),
    )
    expect(w.some((x) => x.id === 'gate-frame-thin')).toBe(true)
  })

  it('warns on narrow lamb firebox and missing chamotte', () => {
    const p = applyLambGrillPreset(DEFAULT_FIREPLACE, { lambSpit: true })
    const w = buildMasterWarnings(
      base({
        moduleId: 'fireplace',
        fireplace: {
          ...p,
          fireboxWidthCm: 90,
          chamotteThicknessCm: 0,
          brickLengthCm: 10,
        },
      }),
    )
    expect(w.some((x) => x.id === 'fire-lamb-narrow')).toBe(true)
    expect(w.some((x) => x.id === 'fire-no-chamotte')).toBe(true)
    expect(w.some((x) => x.id === 'fire-lintel-bearing')).toBe(true)
  })
})
