import { moduleLabel, roundTo } from '../calculators'
import { gateFenceGeometry } from '../calculators/gateFence'
import type { ModuleResult, ProjectState } from '../types/project'
import type { PlanDimension, PlanShape, PlanView, ProjectPlan } from './types'

function dimH(
  id: string,
  x1: number,
  x2: number,
  y: number,
  offset: number,
  valueCm: number,
  label?: string,
): PlanDimension {
  return { id, orientation: 'h', x1, y1: y, x2, y2: y, offset, valueCm, label }
}

function dimV(
  id: string,
  y1: number,
  y2: number,
  x: number,
  offset: number,
  valueCm: number,
  label?: string,
): PlanDimension {
  return { id, orientation: 'v', x1: x, y1, x2: x, y2, offset, valueCm, label }
}

function buildGatePlan(state: ProjectState, result: ModuleResult): PlanView[] {
  const p = state.gateFence
  const geo = gateFenceGeometry(p)
  const W = geo.widthCm
  const H = geo.heightCm
  const post = geo.postSizeCm
  const opening = geo.openingWidthCm
  const midGap = geo.midGapCm
  const leaves = geo.leaves
  const leafW = geo.leafWidthCm
  const clearance = geo.clearanceCm
  const fp = geo.frameProfileCm
  const pitch = geo.slatWidthCm + geo.slatGapCm
  const slats = geo.slatsPerLeaf

  const shapes: PlanShape[] = []
  shapes.push({
    kind: 'rect',
    id: 'post-l',
    x: 0,
    y: 0,
    w: post,
    h: H,
    fill: '#4a5d68',
    stroke: '#1b2a33',
    label: 'Stub',
  })
  shapes.push({
    kind: 'rect',
    id: 'post-r',
    x: W - post,
    y: 0,
    w: post,
    h: H,
    fill: '#4a5d68',
    stroke: '#1b2a33',
  })

  for (let i = 0; i < leaves; i++) {
    const x0 = post + clearance + i * (leafW + midGap)
    shapes.push({
      kind: 'rect',
      id: `frame-${i}`,
      x: x0,
      y: 0,
      w: leafW,
      h: H,
      fill: '#6b7f8a',
      stroke: '#24343d',
      strokeWidth: 1.2,
    })
    shapes.push({
      kind: 'rect',
      id: `inner-${i}`,
      x: x0 + fp,
      y: fp,
      w: Math.max(0, leafW - 2 * fp),
      h: Math.max(0, H - 2 * fp),
      fill: '#1e2a30',
      stroke: 'none',
    })
    for (let s = 0; s < slats; s++) {
      if (p.slatOrientation === 'vertical') {
        const sx = x0 + fp + s * pitch
        shapes.push({
          kind: 'rect',
          id: `slat-${i}-${s}`,
          x: sx,
          y: fp,
          w: p.slatWidthCm,
          h: Math.max(0, H - 2 * fp),
          fill: '#c4a35a',
          stroke: '#8a7040',
        })
      } else {
        const sy = fp + s * pitch
        shapes.push({
          kind: 'rect',
          id: `slat-${i}-${s}`,
          x: x0 + fp,
          y: sy,
          w: Math.max(0, leafW - 2 * fp),
          h: p.slatWidthCm,
          fill: '#c4a35a',
          stroke: '#8a7040',
        })
      }
    }
  }

  // Kote na različitim stranama — bez preklapanja
  const dims: PlanDimension[] = [
    dimH('w-total', 0, W, 0, -42, W, 'Ukupna širina'),
    dimV('h-total', 0, H, 0, -42, H, 'Visina'),
  ]
  if (p.mode !== 'fence') {
    dims.push(dimH('leaf', post + clearance, post + clearance + leafW, H, 36, roundTo(leafW), 'Širina krila'))
  } else {
    dims.push(dimH('opening', post, W - post, H, 36, roundTo(opening), 'Otvor / sekcija'))
  }
  if (slats > 0 && pitch > 0) {
    dims.push(dimV('pitch', fp, fp + pitch, W, 36, roundTo(pitch), 'Korak letve'))
  }

  const front: PlanView = {
    id: 'front',
    title: 'Prednji izgled',
    contentWidthCm: W,
    contentHeightCm: H,
    shapes,
    dimensions: dims,
  }

  // tlocrt / gornji
  const depth = Math.max(p.postThicknessCm, p.frameThicknessCm, p.slatThicknessCm)
  const topShapes: PlanShape[] = [
    {
      kind: 'rect',
      id: 'top-post-l',
      x: 0,
      y: 0,
      w: post,
      h: depth,
      fill: '#4a5d68',
      stroke: '#1b2a33',
    },
    {
      kind: 'rect',
      id: 'top-post-r',
      x: W - post,
      y: 0,
      w: post,
      h: depth,
      fill: '#4a5d68',
      stroke: '#1b2a33',
    },
    {
      kind: 'rect',
      id: 'top-leaf',
      x: post,
      y: (depth - p.frameThicknessCm) / 2,
      w: opening,
      h: p.frameThicknessCm,
      fill: '#6b7f8a',
      stroke: '#24343d',
    },
  ]
  const top: PlanView = {
    id: 'top',
    title: 'Tlocrt (gornji pogled)',
    contentWidthCm: W,
    contentHeightCm: depth + 10,
    shapes: topShapes,
    dimensions: [
      dimH('top-w', 0, W, 0, -22, W),
      dimV('top-d', 0, depth, W, 18, depth, 'Debljina'),
    ],
  }

  void result
  return [front, top]
}

function buildFireplacePlan(state: ProjectState): PlanView[] {
  const p = state.fireplace
  const W = p.widthCm
  const H = p.heightCm
  const D = p.depthCm
  const fw = p.fireboxWidthCm
  const fh = p.fireboxHeightCm
  const fx = (W - fw) / 2
  const fy = 20 // ložište malo iznad poda
  const chimW = p.chimneyOuterCm
  const chimH = Math.min(p.chimneyHeightCm, 120) // skraćen prikaz na nacrtu
  const totalH = H + (p.includeHood ? 25 : 0) + 40

  const frontShapes: PlanShape[] = [
    {
      kind: 'rect',
      id: 'body',
      x: 0,
      y: 0,
      w: W,
      h: H,
      fill: '#8a5a44',
      stroke: '#5c3a2c',
    },
    {
      kind: 'rect',
      id: 'firebox',
      x: fx,
      y: fy,
      w: fw,
      h: fh,
      fill: '#1a1210',
      stroke: '#b86b45',
      strokeWidth: 2,
      label: 'Ložište',
    },
    {
      kind: 'rect',
      id: 'lintel',
      x: fx - 4,
      y: fy + fh,
      w: fw + 8,
      h: 8,
      fill: '#6e4535',
      stroke: '#3d261c',
      label: 'Nadvratnik',
    },
    {
      kind: 'rect',
      id: 'chimney',
      x: (W - chimW) / 2,
      y: H + (p.includeHood ? 20 : 0),
      w: chimW,
      h: chimH * 0.35,
      fill: '#7a4e3a',
      stroke: '#4a2e22',
    },
  ]
  if (p.includeHood) {
    frontShapes.push({
      kind: 'poly',
      id: 'hood',
      points: [
        { x: W * 0.12, y: H },
        { x: W * 0.88, y: H },
        { x: W * 0.62, y: H + 22 },
        { x: W * 0.38, y: H + 22 },
      ],
      fill: '#6e4535',
      stroke: '#3d261c',
    })
  }

  const front: PlanView = {
    id: 'front',
    title: 'Prednji izgled',
    contentWidthCm: W,
    contentHeightCm: totalH,
    shapes: frontShapes,
    dimensions: [
      dimH('w', 0, W, 0, -28, W, 'Širina'),
      dimV('h-body', 0, H, 0, -28, H, 'Visina tijela'),
      dimH('fb-w', fx, fx + fw, fy + fh / 2, 16, fw, 'Ložište širina'),
      dimV('fb-h', fy, fy + fh, fx, -16, fh, 'Ložište visina'),
    ],
  }

  const sideShapes: PlanShape[] = [
    {
      kind: 'rect',
      id: 'side-body',
      x: 0,
      y: 0,
      w: D,
      h: H,
      fill: '#8a5a44',
      stroke: '#5c3a2c',
    },
    {
      kind: 'rect',
      id: 'side-fb',
      x: D - p.fireboxDepthCm,
      y: fy,
      w: p.fireboxDepthCm,
      h: fh,
      fill: '#1a1210',
      stroke: '#b86b45',
    },
    {
      kind: 'rect',
      id: 'side-chim',
      x: (D - chimW) / 2,
      y: H + (p.includeHood ? 20 : 0),
      w: chimW,
      h: chimH * 0.35,
      fill: '#7a4e3a',
      stroke: '#4a2e22',
    },
  ]

  const side: PlanView = {
    id: 'side',
    title: 'Bočni izgled / presjek',
    contentWidthCm: D,
    contentHeightCm: totalH,
    shapes: sideShapes,
    dimensions: [
      dimH('d', 0, D, 0, -28, D, 'Dubina'),
      dimV('h', 0, H, 0, -28, H, 'Visina'),
      dimH('fd', D - p.fireboxDepthCm, D, fy + fh + 10, 18, p.fireboxDepthCm, 'Dubina ložišta'),
    ],
  }

  return [front, side]
}

function buildPaintingPlan(state: ProjectState, result: ModuleResult): PlanView[] {
  const p = state.painting
  const L = p.useDirectArea
    ? Math.sqrt(Math.max(1, p.ceilingAreaM2 || p.wallAreaM2 / 4)) * 100
    : p.roomLengthM * 100
  const W = p.useDirectArea ? L : p.roomWidthM * 100
  const H = p.useDirectArea ? 270 : p.roomHeightM * 100

  // Tlocrt
  const planShapes: PlanShape[] = [
    {
      kind: 'rect',
      id: 'floor',
      x: 0,
      y: 0,
      w: L,
      h: W,
      fill: '#d9d2c5',
      stroke: '#5a6d78',
      strokeWidth: 2,
      label: 'Tlocrt',
    },
  ]
  // vrata na donjem zidu
  if (p.doorCount > 0) {
    const dw = p.doorWidthM * 100
    planShapes.push({
      kind: 'line',
      id: 'door',
      x1: L * 0.15,
      y1: W,
      x2: L * 0.15 + dw,
      y2: W,
      stroke: '#1b2a33',
      strokeWidth: 4,
    })
  }
  // prozori na gornjem zidu
  for (let i = 0; i < Math.min(p.windowCount, 3); i++) {
    const ww = p.windowWidthM * 100
    const x = L * 0.2 + i * (ww + 40)
    planShapes.push({
      kind: 'line',
      id: `win-${i}`,
      x1: x,
      y1: 0,
      x2: x + ww,
      y2: 0,
      stroke: '#7eb8c9',
      strokeWidth: 4,
    })
  }

  const floorPlan: PlanView = {
    id: 'plan',
    title: 'Tlocrt prostorije',
    contentWidthCm: L,
    contentHeightCm: W,
    shapes: planShapes,
    dimensions: [
      dimH('len', 0, L, 0, -28, roundTo(L), 'Dužina'),
      dimV('wid', 0, W, 0, -28, roundTo(W), 'Širina'),
    ],
  }

  // Prednji zid (razvijeno)
  const wallShapes: PlanShape[] = [
    {
      kind: 'rect',
      id: 'wall',
      x: 0,
      y: 0,
      w: L,
      h: H,
      fill: '#ece7dc',
      stroke: '#5a6d78',
      strokeWidth: 2,
      label: p.paintCeiling ? 'Zid + plafon u specifikaciji' : 'Zidovi',
    },
  ]
  if (p.windowCount > 0) {
    const ww = p.windowWidthM * 100
    const wh = p.windowHeightM * 100
    wallShapes.push({
      kind: 'rect',
      id: 'window',
      x: L * 0.55,
      y: H * 0.35,
      w: ww,
      h: wh,
      fill: '#a8d4e0',
      stroke: '#3d5a66',
      label: 'Prozor (−)',
    })
  }
  if (p.doorCount > 0) {
    const dw = p.doorWidthM * 100
    const dh = p.doorHeightM * 100
    wallShapes.push({
      kind: 'rect',
      id: 'door-elev',
      x: L * 0.12,
      y: H - dh,
      w: dw,
      h: dh,
      fill: '#2a3a42',
      stroke: '#1b2a33',
      label: 'Vrata (−)',
    })
  }

  const elevation: PlanView = {
    id: 'elevation',
    title: 'Prednji zid (shema površina)',
    contentWidthCm: L,
    contentHeightCm: H,
    shapes: wallShapes,
    dimensions: [
      dimH('wall-w', 0, L, 0, -28, roundTo(L)),
      dimV('wall-h', 0, H, 0, -28, roundTo(H), 'Visina'),
    ],
  }

  void result
  return [floorPlan, elevation]
}

export function buildProjectPlan(state: ProjectState, result: ModuleResult): ProjectPlan {
  let views: PlanView[]
  switch (state.moduleId) {
    case 'gateFence':
      views = buildGatePlan(state, result)
      break
    case 'fireplace':
      views = buildFireplacePlan(state)
      break
    case 'painting':
      views = buildPaintingPlan(state, result)
      break
    default: {
      const _exhaustive: never = state.moduleId
      views = _exhaustive
    }
  }

  return {
    projectName: state.name,
    moduleId: state.moduleId,
    moduleLabel: moduleLabel(state.moduleId),
    generatedAt: state.updatedAt,
    summary: result.summary,
    materials: result.materials,
    cutList: result.cutList,
    views,
    scaleNote: 'kote u cm · shematski tehnički nacrt (SSOT parametri)',
  }
}
