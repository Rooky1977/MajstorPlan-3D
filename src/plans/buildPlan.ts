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
  const isSliding = p.mode === 'sliding'
  const W = isSliding ? opening + 2 * post : geo.widthCm
  const rail = geo.railLengthCm

  const shapes: PlanShape[] = []
  shapes.push({
    kind: 'rect',
    id: 'post-l',
    x: 0,
    y: 0,
    w: post,
    h: H + (isSliding ? 15 : 0),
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
    h: H + (isSliding ? 15 : 0),
    fill: '#4a5d68',
    stroke: '#1b2a33',
  })

  for (let i = 0; i < leaves; i++) {
    const x0 = isSliding ? post : post + clearance + i * (leafW + midGap)
    shapes.push({
      kind: 'rect',
      id: `frame-${i}`,
      x: x0,
      y: 0,
      w: Math.min(leafW, opening),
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
      w: Math.max(0, Math.min(leafW, opening) - 2 * fp),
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
          w: Math.max(0, Math.min(leafW, opening) - 2 * fp),
          h: p.slatWidthCm,
          fill: '#c4a35a',
          stroke: '#8a7040',
        })
      }
    }
  }

  // Kote — različite strane, bez preklapanja
  const dims: PlanDimension[] = [
    dimH('w-open', post, post + opening, 0, -48, opening, 'Otvor kapije'),
    dimV('h-total', 0, H, 0, -48, H, 'Visina kapije'),
  ]
  if (p.mode !== 'fence') {
    dims.push(dimH('leaf', post, post + Math.min(leafW, opening), H, 40, roundTo(leafW), 'Širina krila'))
  }
  if (slats > 0 && pitch > 0) {
    dims.push(dimV('pitch', fp, fp + pitch, W, 40, roundTo(pitch), 'Korak ispune'))
  }
  if (isSliding) {
    dims.push(dimH('ram', post + fp, post + Math.min(leafW, opening) - fp, H / 2, -28, roundTo(p.frameProfileCm * 10), 'Ram mm'))
  }

  const front: PlanView = {
    id: 'front',
    title: isSliding ? 'Prednji izgled — klizna kapija' : 'Prednji izgled',
    contentWidthCm: W,
    contentHeightCm: H + (isSliding ? 20 : 0),
    shapes,
    dimensions: dims,
  }

  const depth = Math.max(p.postThicknessCm, p.frameThicknessCm, p.slatThicknessCm, 12)
  const topW = isSliding ? Math.max(W, rail) : W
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
      x: isSliding ? opening + post : W - post,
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
      w: Math.min(leafW, opening),
      h: p.frameThicknessCm,
      fill: '#6b7f8a',
      stroke: '#24343d',
    },
  ]
  if (isSliding) {
    topShapes.push(
      {
        kind: 'rect',
        id: 'top-concrete',
        x: 0,
        y: depth + 4,
        w: rail,
        h: 10,
        fill: '#b9b2a6',
        stroke: '#6e675c',
      },
      {
        kind: 'rect',
        id: 'top-rail',
        x: 0,
        y: depth + 7,
        w: rail,
        h: 3,
        fill: '#2f3840',
        stroke: '#1b2a33',
      },
    )
  }
  const top: PlanView = {
    id: 'top',
    title: isSliding ? 'Tlocrt — šina / beton / krilo' : 'Tlocrt (gornji pogled)',
    contentWidthCm: topW,
    contentHeightCm: depth + (isSliding ? 28 : 12),
    shapes: topShapes,
    dimensions: [
      dimH('top-open', post, post + opening, 0, -28, opening, 'Otvor'),
      ...(isSliding
        ? [dimH('top-rail', 0, rail, depth + 14, 22, rail, 'Šina / beton')]
        : [dimV('top-d', 0, depth, W, 22, depth, 'Debljina')]),
    ],
  }

  void result
  if (isSliding) {
    const sideShapes: PlanShape[] = [
      {
        kind: 'rect',
        id: 'side-concrete',
        x: 0,
        y: 0,
        w: 28,
        h: 8,
        fill: '#b9b2a6',
        stroke: '#6e675c',
      },
      {
        kind: 'rect',
        id: 'side-rail',
        x: 8,
        y: 8,
        w: 6,
        h: 3,
        fill: '#2f3840',
        stroke: '#1b2a33',
      },
      {
        kind: 'rect',
        id: 'side-wheel',
        x: 7,
        y: 11,
        w: 8,
        h: 8,
        fill: '#3d4852',
        stroke: '#1b2a33',
      },
      {
        kind: 'rect',
        id: 'side-frame',
        x: 4,
        y: 18,
        w: 14,
        h: H,
        fill: '#6b7f8a',
        stroke: '#24343d',
      },
    ]
    const side: PlanView = {
      id: 'side',
      title: 'Bočni detalj — točkić / šina',
      contentWidthCm: 40,
      contentHeightCm: H + 30,
      shapes: sideShapes,
      dimensions: [
        dimV('side-h', 18, 18 + H, 0, -22, H, 'Visina'),
        dimH('side-wheel', 7, 15, 11, -16, 8, 'Točkić'),
      ],
    }
    return [front, top, side]
  }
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
