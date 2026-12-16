import { describe, expect, it } from 'vitest'
import { computeModuleResult } from '../calculators'
import { buildProjectPlan } from '../plans/buildPlan'
import { renderPlanSvgClean } from '../plans/renderSvg'
import {
  DEFAULT_BATHROOM,
  DEFAULT_ELECTRICAL,
  DEFAULT_FIREPLACE,
  DEFAULT_GATE_FENCE,
  DEFAULT_PAINTING,
  type ProjectState,
} from '../types/project'
import type { AuditReport } from '../types/aiAudit'
import { applyAuditFindings } from './applyAuditFindings'
import {
  drawingPlanHasContent,
  drawingPlanToPlanViews,
  sanitizeDrawingPlan,
} from './drawingPlan'

function baseProject(partial?: Partial<ProjectState>): ProjectState {
  return {
    name: 'DrawingPlan test',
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

const sampleDrawingPlan = {
  version: 1 as const,
  title: 'Kapija — AI nacrt',
  legend: ['HV puna', 'Stopa beton'],
  notes: ['Ukop 80 cm'],
  views: [
    {
      id: 'main',
      title: '1 — Prednji + stopa',
      viewMode: 'presjek' as const,
      elements: [
        {
          id: 'post',
          kind: 'post' as const,
          x: 40,
          y: 0,
          w: 8,
          h: 40,
          hatch: 'steel' as const,
          label: 'Stub',
        },
        {
          id: 'foot',
          kind: 'foundation' as const,
          x: 24,
          y: -80,
          w: 40,
          h: 80,
          hatch: 'concrete' as const,
          label: 'Stopa',
        },
      ],
      routes: [
        {
          id: 'e1',
          kind: 'electrical' as const,
          points: [
            { x: 10, y: 10 },
            { x: 90, y: 40 },
          ],
          label: 'PP-Y 3x2.5',
        },
      ],
      dimensions: [
        {
          id: 'd-embed',
          orientation: 'v' as const,
          x1: 24,
          y1: -80,
          x2: 24,
          y2: 0,
          offset: -32,
          valueCm: 80,
          label: 'Ukop',
        },
        {
          id: 'd-foot',
          orientation: 'h' as const,
          x1: 24,
          y1: 0,
          x2: 64,
          y2: 0,
          offset: -28,
          valueCm: 40,
          label: 'Stopa',
        },
      ],
      annotations: [
        { id: 'g', x: 70, y: 2, text: '±0,00 teren', kind: 'note' as const },
      ],
    },
  ],
}

describe('drawingPlan', () => {
  it('sanitizes AI drawingPlan and converts to PlanViews', () => {
    const plan = sanitizeDrawingPlan(sampleDrawingPlan)
    expect(drawingPlanHasContent(plan)).toBe(true)
    expect(plan!.views[0].elements).toHaveLength(2)
    expect(plan!.views[0].dimensions.find((d) => d.id === 'd-embed')?.valueCm).toBe(80)

    const views = drawingPlanToPlanViews(plan!)
    expect(views).toHaveLength(1)
    expect(views[0].shapes.some((s) => s.id === 'foot')).toBe(true)
    expect(views[0].dimensions.some((d) => d.valueCm === 80)).toBe(true)
    expect(views[0].contentWidthCm).toBeGreaterThan(40)
    expect(views[0].contentHeightCm).toBeGreaterThan(40)
  })

  it('Primijeni report.drawingPlan → ProjectState → aktivan nacrt u SVG', () => {
    const report: AuditReport = {
      version: 1,
      provider: 'gemini',
      assumptions: ['Stopa 40×40'],
      findings: [
        {
          id: 'f1',
          severity: 'info',
          category: 'structure',
          title: 'AI nacrt spreman',
          detail: 'drawingPlan generisan',
          patches: { gateFence: { postEmbedDepthCm: 80, postFootingWidthCm: 40 } },
        },
      ],
      drawingPlan: sampleDrawingPlan,
    }
    const { project, appliedFindingIds, notes } = applyAuditFindings(baseProject(), report)
    expect(appliedFindingIds.length).toBeGreaterThan(0)
    expect(project.drawingPlan?.title).toMatch(/Kapija/i)
    expect(project.gateFence.postEmbedDepthCm).toBe(80)
    expect(notes.some((n) => /AI nacrt/i.test(n))).toBe(true)

    const built = buildProjectPlan(project, computeModuleResult(project))
    expect(built.scaleNote).toMatch(/drawingPlan/i)
    expect(built.views[0].id).toBe('main')
    expect(built.views[0].dimensions.some((d) => d.valueCm === 80)).toBe(true)

    const svg = renderPlanSvgClean(built)
    expect(svg).toMatch(/80/)
    expect(svg).toMatch(/AI NACRT|drawingPlan|Kapija/i)
    expect(svg).toContain('hatch-concrete')
  })

  it('fallback: bez drawingPlan koristi deterministički nacrt', () => {
    const project = baseProject()
    const built = buildProjectPlan(project, computeModuleResult(project))
    expect(built.views.some((v) => v.id === 'front')).toBe(true)
    expect(built.scaleNote).not.toMatch(/drawingPlan/)
  })

  it('drops empty / invalid drawingPlan', () => {
    expect(sanitizeDrawingPlan({ version: 1, title: 'x', views: [] })).toBeUndefined()
    expect(
      sanitizeDrawingPlan({
        version: 1,
        title: 'x',
        views: [{ id: 'v', title: 't', viewMode: 'tlocrt', elements: [{ id: 'bad' }] }],
      }),
    ).toBeUndefined()
  })
})
