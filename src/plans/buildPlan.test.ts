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
import { buildProjectPlan } from './buildPlan'
import { renderPlanSvgClean } from './renderSvg'

function baseProject(partial: Partial<ProjectState> = {}): ProjectState {
  return {
    name: 'Test plan',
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
    gateProfileManual: false,
    ...partial,
  }
}

describe('project plan builder', () => {
  it('builds gate plan views with dimension values matching params', () => {
    const project = baseProject({
      moduleId: 'gateFence',
      gateFence: { ...DEFAULT_GATE_FENCE, widthCm: 320, heightCm: 180, mode: 'double' },
    })
    const result = computeModuleResult(project)
    const plan = buildProjectPlan(project, result)

    expect(plan.views.length).toBeGreaterThanOrEqual(2)
    const front = plan.views.find((v) => v.id === 'front')!
    const openW = front.dimensions.find((d) => d.id === 'w-open')!
    const totalH = front.dimensions.find((d) => d.id === 'h-total')!
    // Otvor = ukupna širina − 2× stub (za dvokrilnu)
    expect(openW.valueCm).toBeGreaterThan(0)
    expect(totalH.valueCm).toBe(180)
    expect(plan.materials.length).toBe(result.materials.length)
    expect(plan.cutList.length).toBe(result.cutList.length)
  })

  it('builds fireplace front/side plans', () => {
    const project = baseProject({ moduleId: 'fireplace' })
    const plan = buildProjectPlan(project, computeModuleResult(project))
    expect(plan.views.map((v) => v.id)).toEqual(['front', 'side'])
    expect(plan.views[0].dimensions.some((d) => d.id === 'w-overall' || d.id === 'w-body')).toBe(
      true,
    )
  })

  it('fireplace front left height dims stay inside content frame', () => {
    const project = baseProject({
      moduleId: 'fireplace',
      fireplace: {
        ...DEFAULT_FIREPLACE,
        lambSpit: true,
        sideTable: true,
        includeSlab: true,
        fireboxWidthCm: 130,
        widthCm: 180,
        sideTableWidthCm: 100,
      },
    })
    const plan = buildProjectPlan(project, computeModuleResult(project))
    const front = plan.views.find((v) => v.id === 'front')!
    const hBody = front.dimensions.find((d) => d.id === 'h-body')!
    const fbH = front.dimensions.find((d) => d.id === 'fb-h')!
    const hBodyLineX = hBody.x1 + hBody.offset
    const fbLineX = fbH.x1 + fbH.offset
    expect(hBodyLineX).toBeGreaterThanOrEqual(40)
    expect(fbLineX).toBeGreaterThanOrEqual(40)
    expect(hBodyLineX).toBeLessThan(front.contentWidthCm)
    expect(fbLineX).toBeLessThan(front.contentWidthCm)
    // Lijeve kote ostaju unutar sadržaja (ne na rubu 0)
    expect(Math.min(hBodyLineX, fbLineX)).toBeGreaterThanOrEqual(24)
  })

  it('builds painting plan/elevation', () => {
    const project = baseProject({ moduleId: 'painting' })
    const plan = buildProjectPlan(project, computeModuleResult(project))
    expect(plan.views.map((v) => v.id)).toEqual(['plan', 'elevation'])
  })

  it('renders clean SVG with title and dimension text', () => {
    const project = baseProject({ name: 'Kapija dvorište' })
    const plan = buildProjectPlan(project, computeModuleResult(project))
    const svg = renderPlanSvgClean(plan)
    expect(svg).toContain('<svg')
    expect(svg).toContain('Kapija dvorište')
    expect(svg).toContain('class="dim"')
    expect(svg).toContain('PREDNJI IZGLED')
    expect(svg).toContain('hatch-concrete')
    expect(svg).toContain('arrow-end')
    expect(svg).not.toContain('3D PREGLED')
    expect(svg).toContain('Katalog — KIT')
    // Detalji okova ne smiju ponavljati tlocrt — samo kartice / pravi detalj
    expect(svg).toContain('Detalji okova / hardver')
    expect(svg).toContain('okov / stavka')
    const tlocrtHits = (svg.match(/TLOCRT/g) ?? []).length
    expect(tlocrtHits).toBe(1)
  })

  it('fireplace with slab includes foundation section and catalog row', () => {
    const project = baseProject({
      moduleId: 'fireplace',
      fireplace: {
        ...DEFAULT_FIREPLACE,
        includeSlab: true,
        slabThicknessCm: 15,
        lambSpit: true,
        sideTable: true,
      },
    })
    const plan = buildProjectPlan(project, computeModuleResult(project))
    expect(plan.views.map((v) => v.id)).toEqual(['front', 'side', 'foundation'])
    expect(plan.catalogHeaders?.[0]).toBe('KIT')
    expect(plan.catalogRows?.[0]?.[0]).toContain('★')
    const svg = renderPlanSvgClean(plan)
    expect(svg).toContain('armaturna mreža')
    expect(svg).toContain('PRESJEK DONJE PLOČE')
  })

  it('sliding gate plan includes front, top, side and hardware detail', () => {
    const project = baseProject({
      gateFence: {
        ...DEFAULT_GATE_FENCE,
        mode: 'sliding',
        widthCm: 400,
        heightCm: 150,
        frameProfileCm: 6,
        frameThicknessCm: 4,
        slatWidthCm: 2,
        slatThicknessCm: 2,
        railLengthCm: 800,
        wheelCount: 2,
      },
    })
    const plan = buildProjectPlan(project, computeModuleResult(project))
    expect(plan.views.map((v) => v.id)).toEqual(['front', 'top', 'foundation', 'side', 'detail'])
    expect(plan.catalogHeaders?.some((h) => /R1/i.test(h))).toBe(true)
    expect(plan.catalogRows?.some((r) => r[0]?.includes('★'))).toBe(true)
    expect(plan.summary.some((s) => /auto-preporuka|klasa|Cijev/i.test(s))).toBe(true)
    const detail = plan.views.find((v) => v.id === 'detail')!
    const axles = detail.dimensions.find((d) => d.id === 'det-span')!
    expect(axles.label).toBe('Osovine')
    expect(axles.valueCm).toBeGreaterThan(20)
    expect(detail.shapes.some((s) => s.kind === 'circle')).toBe(true)
    const top = plan.views.find((v) => v.id === 'top')!
    expect(top.shapes.some((s) => s.kind === 'text' && s.text.includes('smjer otvaranja'))).toBe(true)
    expect(top.dimensions.some((d) => d.id === 'top-slide')).toBe(true)
    const svg = renderPlanSvgClean(plan)
    expect(svg).toContain('<circle')
    expect(svg).toContain('Profil / stavka')
    expect(svg).toContain('Krojna lista')
    expect(svg).toContain('gornja armatura')
    expect(svg).toContain('IZREZ OKOVA')
    expect(svg).toContain('Detalji okova / hardver')
    const front = plan.views.find((v) => v.id === 'front')!
    expect(front.dimensions.find((d) => d.id === 'h-total')!.offset).toBeLessThan(-40)
    const side = plan.views.find((v) => v.id === 'side')!
    const detailWheel = plan.views.find((v) => v.id === 'detail')!.dimensions.find((d) => d.id === 'det-wheel')!
    const sideWheel = side.dimensions.find((d) => d.id === 'side-wheel')!
    expect(detailWheel.valueCm).toBe(sideWheel.valueCm)
  })

  it('bathroom plan has floor layout and hydro elevation', () => {
    const project = baseProject({ moduleId: 'bathroom', bathroom: { ...DEFAULT_BATHROOM } })
    const plan = buildProjectPlan(project, computeModuleResult(project))
    expect(plan.views.map((v) => v.id)).toEqual(['bath-plan', 'bath-elev'])
    expect(plan.moduleId).toBe('bathroom')
    expect(plan.catalogRows?.[0]?.[0]).toContain('MP-KUP')
    expect(plan.views[0].dimensions.some((d) => d.id === 'bath-len')).toBe(true)
  })

  it('electrical plan has wall routing and circuit overview', () => {
    const project = baseProject({ moduleId: 'electrical', electrical: { ...DEFAULT_ELECTRICAL } })
    const plan = buildProjectPlan(project, computeModuleResult(project))
    expect(plan.views.map((v) => v.id)).toEqual(['elec-elev', 'elec-circuits'])
    expect(plan.catalogRows?.[0]?.[0]).toContain('MP-ELE')
    expect(plan.views[0].shapes.some((s) => s.id === 'panel')).toBe(true)
  })
})
