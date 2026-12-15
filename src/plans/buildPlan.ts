import { moduleLabel, pipeLabel, roundTo } from '../calculators'
import { gateFenceGeometry } from '../calculators/gateFence'
import { recommendGateProfiles } from '../calculators/profileRecommend'
import type { ModuleResult, ProjectState } from '../types/project'
import type { PlanDimension, PlanShape, PlanView, ProjectPlan } from './types'

/** Tehnički crno-bijeli katalog stil. */
const INK = '#111111'
const FILL_STEEL = '#ffffff'
const FILL_POST = '#f0f0f0'
const FILL_INNER = '#ffffff'
const FILL_SLAT = '#fafafa'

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
    fill: FILL_POST,
    stroke: INK,
    strokeWidth: 1.4,
    label: 'Stub',
  })
  shapes.push({
    kind: 'rect',
    id: 'post-r',
    x: W - post,
    y: 0,
    w: post,
    h: H + (isSliding ? 15 : 0),
    fill: FILL_POST,
    stroke: INK,
    strokeWidth: 1.4,
  })

  for (let i = 0; i < leaves; i++) {
    const x0 = isSliding ? post : post + clearance + i * (leafW + midGap)
    const leafDrawW = Math.min(leafW, opening)
    shapes.push({
      kind: 'rect',
      id: `frame-${i}`,
      x: x0,
      y: 0,
      w: leafDrawW,
      h: H,
      fill: FILL_STEEL,
      stroke: INK,
      strokeWidth: 1.6,
    })
    shapes.push({
      kind: 'rect',
      id: `inner-${i}`,
      x: x0 + fp,
      y: fp,
      w: Math.max(0, leafDrawW - 2 * fp),
      h: Math.max(0, H - 2 * fp),
      fill: FILL_INNER,
      stroke: INK,
      strokeWidth: 0.7,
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
          fill: FILL_SLAT,
          stroke: INK,
          strokeWidth: 0.6,
        })
      } else {
        const sy = fp + s * pitch
        shapes.push({
          kind: 'rect',
          id: `slat-${i}-${s}`,
          x: x0 + fp,
          y: sy,
          w: Math.max(0, leafDrawW - 2 * fp),
          h: p.slatWidthCm,
          fill: FILL_SLAT,
          stroke: INK,
          strokeWidth: 0.6,
        })
      }
    }
  }

  if (isSliding) {
    // Gornja vodilica skica na prihvatnom stubu
    shapes.push({
      kind: 'rect',
      id: 'guide-bracket',
      x: W - post - 2,
      y: H - 8,
      w: post + 4,
      h: 6,
      fill: FILL_STEEL,
      stroke: INK,
      strokeWidth: 1,
    })
  }

  const dims: PlanDimension[] = [
    dimH('w-open', post, post + opening, 0, -48, opening, 'Otvor'),
    dimV('h-total', 0, H, 0, -48, H, 'Visina'),
  ]
  if (p.mode !== 'fence') {
    dims.push(dimH('leaf', post, post + Math.min(leafW, opening), H, 42, roundTo(leafW), 'Krilo'))
  }
  if (slats > 0 && pitch > 0) {
    dims.push(dimV('pitch', fp, fp + pitch, W, 42, roundTo(pitch), 'Korak'))
  }
  dims.push(dimH('post-w', 0, post, H / 2, -22, roundTo(post * 10) / 10, 'Stub'))

  const front: PlanView = {
    id: 'front',
    title: isSliding ? '1 — Prednji izgled (klizna kapija)' : '1 — Prednji izgled',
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
      fill: FILL_POST,
      stroke: INK,
      strokeWidth: 1.2,
    },
    {
      kind: 'rect',
      id: 'top-post-r',
      x: isSliding ? opening + post : W - post,
      y: 0,
      w: post,
      h: depth,
      fill: FILL_POST,
      stroke: INK,
      strokeWidth: 1.2,
    },
    {
      kind: 'rect',
      id: 'top-leaf',
      x: post,
      y: (depth - p.frameThicknessCm) / 2,
      w: Math.min(leafW, opening),
      h: p.frameThicknessCm,
      fill: FILL_STEEL,
      stroke: INK,
      strokeWidth: 1.2,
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
        h: 12,
        fill: '#ffffff',
        stroke: INK,
        strokeWidth: 1.2,
        hatch: 'concrete',
      },
      {
        kind: 'rect',
        id: 'top-rail',
        x: 0,
        y: depth + 8,
        w: rail,
        h: 3,
        fill: FILL_STEEL,
        stroke: INK,
        strokeWidth: 1.4,
        hatch: 'steel',
      },
    )
  }
  const top: PlanView = {
    id: 'top',
    title: isSliding ? '2 — Tlocrt (šina / beton / krilo)' : '2 — Tlocrt',
    contentWidthCm: topW,
    contentHeightCm: depth + (isSliding ? 32 : 14),
    shapes: topShapes,
    dimensions: [
      dimH('top-open', post, post + opening, 0, -28, opening, 'Otvor'),
      ...(isSliding
        ? [dimH('top-rail', 0, rail, depth + 16, 24, rail, 'Šina / beton')]
        : [dimV('top-d', 0, depth, W, 24, depth, 'Debljina')]),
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
        w: 32,
        h: 10,
        fill: '#ffffff',
        stroke: INK,
        strokeWidth: 1.2,
        hatch: 'concrete',
      },
      {
        kind: 'rect',
        id: 'side-rail',
        x: 10,
        y: 10,
        w: 8,
        h: 3,
        fill: FILL_STEEL,
        stroke: INK,
        strokeWidth: 1.2,
      },
      {
        kind: 'rect',
        id: 'side-wheel',
        x: 9,
        y: 13,
        w: 10,
        h: 10,
        fill: FILL_STEEL,
        stroke: INK,
        strokeWidth: 1.2,
      },
      {
        kind: 'line',
        id: 'side-wheel-cross-a',
        x1: 9,
        y1: 13,
        x2: 19,
        y2: 23,
        stroke: INK,
        strokeWidth: 0.8,
      },
      {
        kind: 'line',
        id: 'side-wheel-cross-b',
        x1: 19,
        y1: 13,
        x2: 9,
        y2: 23,
        stroke: INK,
        strokeWidth: 0.8,
      },
      {
        kind: 'rect',
        id: 'side-frame',
        x: 6,
        y: 22,
        w: 16,
        h: Math.min(H, 120),
        fill: FILL_STEEL,
        stroke: INK,
        strokeWidth: 1.4,
      },
      {
        kind: 'rect',
        id: 'side-guide',
        x: 22,
        y: 22 + Math.min(H, 120) - 14,
        w: 10,
        h: 8,
        fill: FILL_POST,
        stroke: INK,
        strokeWidth: 1,
      },
    ]
    const side: PlanView = {
      id: 'side',
      title: '3 — Bočni detalj (točkić / šina / vodilica)',
      contentWidthCm: 44,
      contentHeightCm: Math.min(H, 120) + 36,
      shapes: sideShapes,
      dimensions: [
        dimV('side-h', 22, 22 + Math.min(H, 120), 0, -20, H, 'Visina'),
        dimH('side-wheel', 9, 19, 13, -14, 10, 'Točkić'),
        dimH('side-rail', 10, 18, 10, 16, 8, 'Šina'),
      ],
    }

    // Detalj okova — izrez
    const detailShapes: PlanShape[] = [
      {
        kind: 'rect',
        id: 'det-rail',
        x: 0,
        y: 8,
        w: 60,
        h: 4,
        fill: FILL_STEEL,
        stroke: INK,
        strokeWidth: 1.2,
      },
      {
        kind: 'rect',
        id: 'det-conc',
        x: 0,
        y: 0,
        w: 60,
        h: 8,
        fill: '#fff',
        stroke: INK,
        hatch: 'concrete',
      },
      {
        kind: 'rect',
        id: 'det-wheel-1',
        x: 12,
        y: 12,
        w: 9,
        h: 9,
        fill: FILL_STEEL,
        stroke: INK,
      },
      {
        kind: 'rect',
        id: 'det-wheel-2',
        x: 38,
        y: 12,
        w: 9,
        h: 9,
        fill: FILL_STEEL,
        stroke: INK,
      },
      {
        kind: 'rect',
        id: 'det-frame',
        x: 8,
        y: 20,
        w: 44,
        h: 10,
        fill: FILL_STEEL,
        stroke: INK,
        strokeWidth: 1.4,
      },
    ]
    const detail: PlanView = {
      id: 'detail',
      title: `4 — Izrez okova (${p.wheelCount}× točkić)`,
      contentWidthCm: 70,
      contentHeightCm: 40,
      shapes: detailShapes,
      dimensions: [
        dimH('det-span', 12, 47, 12, -16, roundTo(35), 'Osovine'),
        dimV('det-stack', 0, 30, 60, 16, 30, 'Sklop'),
      ],
    }
    return [front, top, side, detail]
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
  const fy = 20
  const chimW = p.chimneyOuterCm
  const chimH = Math.min(p.chimneyHeightCm, 120)
  const totalH = H + (p.includeHood ? 25 : 0) + 40
  const ink = INK

  const frontShapes: PlanShape[] = [
    {
      kind: 'rect',
      id: 'body',
      x: 0,
      y: 0,
      w: W,
      h: H,
      fill: FILL_STEEL,
      stroke: ink,
      strokeWidth: 1.4,
      hatch: 'concrete',
    },
    {
      kind: 'rect',
      id: 'firebox',
      x: fx,
      y: fy,
      w: fw,
      h: fh,
      fill: '#ffffff',
      stroke: ink,
      strokeWidth: 1.6,
      label: 'Ložište',
    },
    {
      kind: 'rect',
      id: 'lintel',
      x: fx - 4,
      y: fy + fh,
      w: fw + 8,
      h: 8,
      fill: FILL_POST,
      stroke: ink,
      label: 'Nadvratnik',
    },
    {
      kind: 'rect',
      id: 'chimney',
      x: (W - chimW) / 2,
      y: H + (p.includeHood ? 20 : 0),
      w: chimW,
      h: chimH * 0.35,
      fill: FILL_STEEL,
      stroke: ink,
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
      fill: FILL_POST,
      stroke: ink,
    })
  }

  const front: PlanView = {
    id: 'front',
    title: '1 — Prednji izgled',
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
      fill: FILL_STEEL,
      stroke: ink,
      hatch: 'concrete',
    },
    {
      kind: 'rect',
      id: 'side-fb',
      x: D - p.fireboxDepthCm,
      y: fy,
      w: p.fireboxDepthCm,
      h: fh,
      fill: '#ffffff',
      stroke: ink,
    },
    {
      kind: 'rect',
      id: 'side-chim',
      x: (D - chimW) / 2,
      y: H + (p.includeHood ? 20 : 0),
      w: chimW,
      h: chimH * 0.35,
      fill: FILL_STEEL,
      stroke: ink,
    },
  ]

  const side: PlanView = {
    id: 'side',
    title: '2 — Bočni izgled / presjek',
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
  const ink = INK

  const planShapes: PlanShape[] = [
    {
      kind: 'rect',
      id: 'floor',
      x: 0,
      y: 0,
      w: L,
      h: W,
      fill: '#ffffff',
      stroke: ink,
      strokeWidth: 2,
      label: 'Tlocrt',
    },
  ]
  if (p.doorCount > 0) {
    const dw = p.doorWidthM * 100
    planShapes.push({
      kind: 'line',
      id: 'door',
      x1: L * 0.15,
      y1: W,
      x2: L * 0.15 + dw,
      y2: W,
      stroke: ink,
      strokeWidth: 4,
    })
  }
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
      stroke: ink,
      strokeWidth: 3,
      dash: '4 3',
    })
  }

  const floorPlan: PlanView = {
    id: 'plan',
    title: '1 — Tlocrt prostorije',
    contentWidthCm: L,
    contentHeightCm: W,
    shapes: planShapes,
    dimensions: [
      dimH('len', 0, L, 0, -28, roundTo(L), 'Dužina'),
      dimV('wid', 0, W, 0, -28, roundTo(W), 'Širina'),
    ],
  }

  const wallShapes: PlanShape[] = [
    {
      kind: 'rect',
      id: 'wall',
      x: 0,
      y: 0,
      w: L,
      h: H,
      fill: '#ffffff',
      stroke: ink,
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
      fill: '#ffffff',
      stroke: ink,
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
      fill: '#f5f5f5',
      stroke: ink,
      label: 'Vrata (−)',
    })
  }

  const elevation: PlanView = {
    id: 'elevation',
    title: '2 — Prednji zid (shema površina)',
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

function buildGateParamRows(state: ProjectState): string[] {
  const p = state.gateFence
  const rec = recommendGateProfiles(p.mode, p.widthCm, p.heightCm)
  const mode =
    p.mode === 'sliding'
      ? 'Klizna'
      : p.mode === 'double'
        ? 'Dvokrilna'
        : p.mode === 'single'
          ? 'Jednokrilna'
          : 'Ograda'
  const rows = [
    `Tip: ${mode}`,
    `Otvor/širina: ${roundTo(p.widthCm)} cm`,
    `Visina: ${roundTo(p.heightCm)} cm`,
    `Klasa: ${rec.tier} (${rec.tierLabel})`,
    `Stub: ${pipeLabel(p.postSizeCm, p.postThicknessCm, p.wallThicknessMm)}`,
    `Ram: ${pipeLabel(p.frameProfileCm, p.frameThicknessCm, p.wallThicknessMm)}`,
    `Ispuna: ${pipeLabel(p.slatWidthCm, p.slatThicknessCm, p.fillWallThicknessMm)}`,
  ]
  if (p.mode === 'sliding') {
    rows.push(`Šina/beton: ${roundTo(p.railLengthCm || p.widthCm * 2)} cm`)
    rows.push(`Točkići: ${p.wheelCount} kom`)
  }
  rows.push(state.gateProfileManual ? 'Profili: ručno' : 'Profili: auto-preporuka')
  return rows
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

  const paramNotes =
    state.moduleId === 'gateFence' ? buildGateParamRows(state) : result.summary.slice(0, 6)

  return {
    projectName: state.name,
    moduleId: state.moduleId,
    moduleLabel: moduleLabel(state.moduleId),
    generatedAt: state.updatedAt,
    summary: [...paramNotes, ...result.summary.filter((s) => !paramNotes.includes(s))],
    materials: result.materials,
    cutList: result.cutList,
    views,
    scaleNote: 'kote u cm · tehnički katalog / inženjerski nacrt · SSOT parametri',
  }
}
