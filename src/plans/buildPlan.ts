import { moduleLabel, pipeLabel, roundTo } from '../calculators'
import { bathroomGeometry, resolveBathroomLayout } from '../calculators/bathroom'
import { electricalGeometry, resolveElectricalCircuits } from '../calculators/electrical'
import { resolveFireplaceLayout } from '../calculators/fireplace'
import {
  concreteVolumeM3,
  effectiveStripDepthCm,
  effectiveStripWidthCm,
  foundationStripLengthCm,
  gateFenceGeometry,
  postCount,
} from '../calculators/gateFence'
import { recommendGateProfiles } from '../calculators/profileRecommend'
import type { ModuleResult, ProjectState } from '../types/project'
import { sanitizeProjectPlan } from './sanitizePlan'
import type { CatalogRow, PlanDimension, PlanShape, PlanView, ProjectPlan } from './types'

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
  const mainW = isSliding ? opening + 2 * post : geo.widthCm
  const sideOn = Boolean(geo.sideEntrance && geo.sideEntranceWidthCm > 0)
  const sideGap = sideOn ? geo.sideEntranceGapCm || 12 : 0
  const sideOpen = sideOn ? geo.sideEntranceWidthCm : 0
  const sideLeaf = sideOn ? geo.sideEntranceLeafWidthCm : 0
  const sideSlats = sideOn ? geo.sideEntranceSlats : 0
  const sideBlock = sideOn ? sideGap + post + sideOpen + post : 0
  const W = mainW + sideBlock
  const rail = geo.railLengthCm
  const postH = H + (isSliding ? 15 : 0)

  const shapes: PlanShape[] = []
  shapes.push({
    kind: 'rect',
    id: 'post-l',
    x: 0,
    y: 0,
    w: post,
    h: postH,
    fill: FILL_POST,
    stroke: INK,
    strokeWidth: 1.4,
    label: 'Stub',
  })
  shapes.push({
    kind: 'rect',
    id: 'post-r',
    x: mainW - post,
    y: 0,
    w: post,
    h: postH,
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
      x: mainW - post - 2,
      y: H - 8,
      w: post + 4,
      h: 6,
      fill: FILL_STEEL,
      stroke: INK,
      strokeWidth: 1,
    })
  }

  if (sideOn) {
    const sx0 = mainW + sideGap
    shapes.push(
      {
        kind: 'rect',
        id: 'side-post-l',
        x: sx0,
        y: 0,
        w: post,
        h: postH,
        fill: FILL_POST,
        stroke: INK,
        strokeWidth: 1.4,
        label: 'Ulaz',
      },
      {
        kind: 'rect',
        id: 'side-post-r',
        x: sx0 + post + sideOpen,
        y: 0,
        w: post,
        h: postH,
        fill: FILL_POST,
        stroke: INK,
        strokeWidth: 1.4,
      },
    )
    const leafX = sx0 + post + Math.max(0, (sideOpen - sideLeaf) / 2)
    shapes.push({
      kind: 'rect',
      id: 'side-frame',
      x: leafX,
      y: 0,
      w: sideLeaf,
      h: H,
      fill: FILL_STEEL,
      stroke: INK,
      strokeWidth: 1.6,
    })
    shapes.push({
      kind: 'rect',
      id: 'side-inner',
      x: leafX + fp,
      y: fp,
      w: Math.max(0, sideLeaf - 2 * fp),
      h: Math.max(0, H - 2 * fp),
      fill: FILL_INNER,
      stroke: INK,
      strokeWidth: 0.7,
    })
    for (let s = 0; s < sideSlats; s++) {
      if (p.slatOrientation === 'vertical') {
        shapes.push({
          kind: 'rect',
          id: `side-slat-${s}`,
          x: leafX + fp + s * pitch,
          y: fp,
          w: p.slatWidthCm,
          h: Math.max(0, H - 2 * fp),
          fill: FILL_SLAT,
          stroke: INK,
          strokeWidth: 0.6,
        })
      } else {
        shapes.push({
          kind: 'rect',
          id: `side-slat-${s}`,
          x: leafX + fp,
          y: fp + s * pitch,
          w: Math.max(0, sideLeaf - 2 * fp),
          h: p.slatWidthCm,
          fill: FILL_SLAT,
          stroke: INK,
          strokeWidth: 0.6,
        })
      }
    }
    // Brava / kvaka skica
    shapes.push({
      kind: 'rect',
      id: 'side-lock',
      x: leafX + sideLeaf - fp - 4,
      y: H * 0.45,
      w: 3.5,
      h: 8,
      fill: FILL_STEEL,
      stroke: INK,
      strokeWidth: 0.9,
    })
  }

  const r2Cm = isSliding ? roundTo(Math.max(opening / 3, rail - opening)) : 0
  const dims: PlanDimension[] = [
    dimH('w-open', post, post + opening, 0, -38, opening, isSliding ? 'R1' : 'Otvor'),
    // Visina: van lijeve ivice (produžne linije), ne kroz vertikalnu ispunu
    dimV('h-total', 0, H, 0, -88, H, 'Visina'),
    dimH('post-w', 0, post, 0, -72, roundTo(post), 'Stub'),
  ]
  if (isSliding && r2Cm > 0) {
    dims.push(dimH('r2-counter', post + opening, post + opening + Math.min(r2Cm, rail * 0.35), H, 58, r2Cm, 'R2'))
  }
  if (p.mode !== 'fence') {
    dims.push(dimH('leaf', post, post + Math.min(leafW, opening), H, 38, roundTo(leafW), 'Krilo'))
  }
  if (slats > 0 && pitch > 0) {
    // Korak: jasno iznad gornjeg profila / ispune
    const firstSlatX = (isSliding ? post : post + clearance) + fp
    dims.push(
      dimH('pitch', firstSlatX, firstSlatX + pitch, H, 96, roundTo(pitch), 'Korak'),
    )
  }
  if (sideOn) {
    const sx0 = mainW + sideGap
    dims.push(
      dimH('side-open', sx0 + post, sx0 + post + sideOpen, 0, -38, roundTo(sideOpen), 'Ulaz'),
      dimH('side-leaf', sx0 + post, sx0 + post + sideLeaf, H, 38, roundTo(sideLeaf), 'Vratanca'),
    )
  }

  const front: PlanView = {
    id: 'front',
    title: sideOn
      ? isSliding
        ? '1 — Prednji izgled (klizna + vratanca)'
        : '1 — Prednji izgled (kapija + vratanca)'
      : isSliding
        ? '1 — Prednji izgled (klizna kapija)'
        : '1 — Prednji izgled',
    contentWidthCm: W,
    contentHeightCm: H + (isSliding ? 20 : 0),
    shapes,
    dimensions: dims,
  }

  const depth = Math.max(p.postThicknessCm, p.frameThicknessCm, p.slatThicknessCm, 12)
  const topW = isSliding ? Math.max(mainW + sideBlock, rail) : mainW + sideBlock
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
      x: isSliding ? opening + post : mainW - post,
      y: 0,
      w: post,
      h: depth,
      fill: FILL_POST,
      stroke: INK,
      strokeWidth: 1.2,
    },
  ]
  if (!isSliding) {
    for (let i = 0; i < leaves; i++) {
      const x0 = post + clearance + i * (leafW + midGap)
      topShapes.push({
        kind: 'rect',
        id: `top-leaf-${i}`,
        x: x0,
        y: (depth - p.frameThicknessCm) / 2,
        w: leafW,
        h: p.frameThicknessCm,
        fill: FILL_STEEL,
        stroke: INK,
        strokeWidth: 1.2,
      })
    }
  } else {
    topShapes.push({
      kind: 'rect',
      id: 'top-leaf',
      x: post,
      y: (depth - p.frameThicknessCm) / 2,
      w: Math.min(leafW, opening),
      h: p.frameThicknessCm,
      fill: FILL_STEEL,
      stroke: INK,
      strokeWidth: 1.2,
    })
  }
  const leafDrawW = Math.min(leafW, opening)
  const slideStart = post + leafDrawW
  const slideEnd = Math.max(slideStart, rail)
  if (isSliding) {
    topShapes.push(
      {
        kind: 'rect',
        id: 'top-concrete',
        x: 0,
        y: depth + 6,
        w: rail,
        h: 14,
        fill: '#ffffff',
        stroke: INK,
        strokeWidth: 1.2,
        hatch: 'concrete',
      },
      {
        kind: 'rect',
        id: 'top-rail',
        x: 0,
        y: depth + 10,
        w: rail,
        h: 4,
        fill: FILL_STEEL,
        stroke: INK,
        strokeWidth: 1.4,
        hatch: 'steel',
      },
      {
        kind: 'rect',
        id: 'slide-zone',
        x: slideStart,
        y: (depth - p.frameThicknessCm) / 2,
        w: Math.max(0.5, slideEnd - slideStart),
        h: p.frameThicknessCm,
        fill: 'none',
        stroke: INK,
        strokeWidth: 0.9,
      },
      {
        kind: 'line',
        id: 'slide-arrow',
        x1: slideStart,
        y1: depth / 2,
        x2: Math.max(slideStart + 4, slideEnd - 2),
        y2: depth / 2,
        stroke: INK,
        strokeWidth: 1.1,
        arrow: true,
      },
      {
        kind: 'text',
        id: 'slide-label',
        x: (slideStart + slideEnd) / 2,
        y: depth + 3.2,
        text: 'smjer otvaranja',
        size: 11,
        anchor: 'middle',
      },
      {
        kind: 'text',
        id: 'leaf-label',
        x: post + leafDrawW / 2,
        y: depth - 1,
        text: 'krilo zatvoreno',
        size: 11,
        anchor: 'middle',
      },
    )
  }
  if (sideOn) {
    const sx0 = mainW + sideGap
    const fw = Math.max(30, p.postFootingWidthCm || Math.max(30, post + 10))
    const fl = Math.max(30, p.postFootingLengthCm || fw)
    for (const [i, px] of [
      sx0 + post / 2,
      sx0 + post + sideOpen + post / 2,
    ].entries()) {
      topShapes.push(
        {
          kind: 'rect',
          id: `top-side-foot-${i}`,
          x: px - fw / 2,
          y: depth + 6,
          w: fw,
          h: fl,
          fill: '#ffffff',
          stroke: INK,
          strokeWidth: 1,
          hatch: 'concrete',
        },
        {
          kind: 'rect',
          id: `top-side-post-${i}`,
          x: px - post / 2,
          y: 0,
          w: post,
          h: depth,
          fill: FILL_POST,
          stroke: INK,
          strokeWidth: 1.2,
        },
      )
    }
    topShapes.push({
      kind: 'rect',
      id: 'top-side-leaf',
      x: sx0 + post + Math.max(0, (sideOpen - sideLeaf) / 2),
      y: (depth - p.frameThicknessCm) / 2,
      w: sideLeaf,
      h: p.frameThicknessCm,
      fill: FILL_STEEL,
      stroke: INK,
      strokeWidth: 1.2,
    })
    topShapes.push({
      kind: 'text',
      id: 'top-side-label',
      x: sx0 + post + sideOpen / 2,
      y: depth + fl + 10,
      text: 'vratanca / beton stope',
      size: 11,
      anchor: 'middle',
    })
  }
  const topDims: PlanDimension[] = [
    dimH('top-open', post, post + opening, 0, -26, opening, 'Otvor'),
  ]
  if (isSliding) {
    topDims.push(
      dimH('top-rail', 0, rail, depth + 20, 20, rail, 'Šina / beton'),
      dimH(
        'top-slide',
        slideStart,
        slideEnd,
        depth + 20,
        38,
        roundTo(Math.max(0, slideEnd - slideStart)),
        'Zona klizanja',
      ),
    )
  } else {
    topDims.push(dimV('top-d', 0, depth, mainW, 24, depth, 'Debljina'))
  }
  if (sideOn) {
    const sx0 = mainW + sideGap
    topDims.push(
      dimH('top-side', sx0 + post, sx0 + post + sideOpen, 0, -26, roundTo(sideOpen), 'Ulaz'),
    )
  }
  const top: PlanView = {
    id: 'top',
    title: sideOn
      ? isSliding
        ? '2 — Tlocrt (šina / beton / vratanca)'
        : '2 — Tlocrt (kapija + vratanca)'
      : isSliding
        ? '2 — Tlocrt (šina / beton / krilo)'
        : '2 — Tlocrt',
    contentWidthCm: topW,
    contentHeightCm: depth + (isSliding || sideOn ? 52 : 14) + (sideOn ? 24 : 0),
    shapes: topShapes,
    dimensions: topDims,
  }

  void result
  if (isSliding) {
    const wheelR = 5
    const wheelD = wheelR * 2
    const railOuter = 16
    const railX = 14
    const railY = 8
    const railLip = 2
    const wheelCx = railX + railOuter / 2
    const wheelCy = railY + railLip + wheelR
    const frameY = wheelCy + wheelR
    const frameH = 8
    const stackTop = frameY + frameH
    const sideShapes: PlanShape[] = [
      {
        kind: 'rect',
        id: 'side-concrete',
        x: 4,
        y: 0,
        w: 36,
        h: 8,
        fill: '#ffffff',
        stroke: INK,
        strokeWidth: 1.2,
        hatch: 'concrete',
      },
      {
        kind: 'rect',
        id: 'side-rail-bed',
        x: railX,
        y: railY,
        w: railOuter,
        h: railLip,
        fill: FILL_STEEL,
        stroke: INK,
        strokeWidth: 1.2,
      },
      {
        kind: 'line',
        id: 'side-rail-l',
        x1: railX,
        y1: railY,
        x2: railX,
        y2: railY + railLip + wheelD * 0.55,
        stroke: INK,
        strokeWidth: 1.4,
      },
      {
        kind: 'line',
        id: 'side-rail-r',
        x1: railX + railOuter,
        y1: railY,
        x2: railX + railOuter,
        y2: railY + railLip + wheelD * 0.55,
        stroke: INK,
        strokeWidth: 1.4,
      },
      {
        kind: 'circle',
        id: 'side-wheel',
        cx: wheelCx,
        cy: wheelCy,
        r: wheelR,
        fill: '#fff',
        stroke: INK,
        strokeWidth: 1.4,
      },
      {
        kind: 'circle',
        id: 'side-hub',
        cx: wheelCx,
        cy: wheelCy,
        r: 1.3,
        fill: INK,
        stroke: INK,
        strokeWidth: 0.6,
      },
      {
        kind: 'line',
        id: 'side-axle',
        x1: wheelCx - 3.2,
        y1: wheelCy,
        x2: wheelCx + 3.2,
        y2: wheelCy,
        stroke: INK,
        strokeWidth: 1.1,
      },
      {
        kind: 'rect',
        id: 'side-frame',
        x: wheelCx - 7,
        y: frameY,
        w: 14,
        h: frameH,
        fill: FILL_STEEL,
        stroke: INK,
        strokeWidth: 1.3,
      },
    ]
    const side: PlanView = {
      id: 'side',
      title: '3 — Bočni detalj (točkić u šini)',
      contentWidthCm: 52,
      contentHeightCm: stackTop + 8,
      shapes: sideShapes,
      dimensions: [
        dimH('side-rail', railX, railX + railOuter, railY, -32, railOuter, 'Šina'),
        dimH('side-wheel', wheelCx - wheelR, wheelCx + wheelR, wheelCy + wheelR, 32, wheelD, 'Točkić Ø'),
        dimV('side-stack', 0, stackTop, railX + railOuter, 32, roundTo(stackTop), 'Sklop'),
      ],
    }

    const nWheels = Math.max(2, Math.min(4, p.wheelCount))
    const beamX = 10
    const beamW = 56
    const inset = 9
    const axle0 = beamX + inset
    const axle1 = beamX + beamW - inset
    const axleSpan = roundTo(axle1 - axle0)
    const detWheelR = wheelR
    const detWheelD = wheelD
    const detRailY = 8
    const detWheelCy = detRailY + 2 + detWheelR
    const detBeamY = detWheelCy + detWheelR
    const detBeamH = 7
    const detTop = detBeamY + detBeamH
    const railW = beamW + 8
    const detailShapes: PlanShape[] = [
      {
        kind: 'rect',
        id: 'det-conc',
        x: beamX - 4,
        y: 0,
        w: railW,
        h: 8,
        fill: '#fff',
        stroke: INK,
        hatch: 'concrete',
      },
      {
        kind: 'rect',
        id: 'det-rail',
        x: beamX - 4,
        y: detRailY,
        w: railW,
        h: 2.4,
        fill: FILL_STEEL,
        stroke: INK,
        strokeWidth: 1.3,
        hatch: 'steel',
      },
      {
        kind: 'rect',
        id: 'det-frame',
        x: beamX,
        y: detBeamY,
        w: beamW,
        h: detBeamH,
        fill: FILL_STEEL,
        stroke: INK,
        strokeWidth: 1.4,
      },
    ]
    for (let i = 0; i < nWheels; i++) {
      const cx = nWheels === 1 ? (axle0 + axle1) / 2 : axle0 + ((axle1 - axle0) * i) / (nWheels - 1)
      detailShapes.push(
        {
          kind: 'circle',
          id: `det-wheel-${i}`,
          cx,
          cy: detWheelCy,
          r: detWheelR,
          fill: '#fff',
          stroke: INK,
          strokeWidth: 1.3,
        },
        {
          kind: 'circle',
          id: `det-hub-${i}`,
          cx,
          cy: detWheelCy,
          r: 1.1,
          fill: INK,
          stroke: INK,
          strokeWidth: 0.5,
        },
        {
          kind: 'line',
          id: `det-axle-${i}`,
          x1: cx - 2.4,
          y1: detWheelCy,
          x2: cx + 2.4,
          y2: detWheelCy,
          stroke: '#fff',
          strokeWidth: 0.8,
        },
      )
    }
    const detail: PlanView = {
      id: 'detail',
      title: `4 — Izrez okova (${nWheels}× točkić)`,
      contentWidthCm: railW + 16,
      contentHeightCm: detTop + 10,
      shapes: detailShapes,
      dimensions: [
        dimH('det-span', axle0, axle1, detBeamY + detBeamH, 32, axleSpan, 'Osovine'),
        dimH('det-wheel', axle0 - detWheelR, axle0 + detWheelR, detWheelCy, -32, detWheelD, 'Točkić Ø'),
        dimV('det-stack', 0, detTop, beamX - 4 + railW, 32, roundTo(detTop), 'Sklop'),
      ],
    }
    return [front, top, buildGateFoundationSection(state), side, detail]
  }
  return [front, top]
}

/** Presjek betonskog temelja ispod šine — FAAC katalog stil (armatura + A/B/C). */
function buildGateFoundationSection(state: ProjectState): PlanView {
  const p = state.gateFence
  const A = Math.max(40, foundationStripLengthCm(p) || Math.round(p.widthCm * 1.4))
  const B = effectiveStripWidthCm(p)
  const C = effectiveStripDepthCm(p)
  const ink = INK
  const secW = Math.max(B, 48)
  const padX = 56
  const groundY = C + 18
  const blockX = padX
  const blockY = 18
  const shapes: PlanShape[] = [
    {
      kind: 'rect',
      id: 'found-block',
      x: blockX,
      y: blockY,
      w: secW,
      h: C,
      fill: '#ffffff',
      stroke: ink,
      strokeWidth: 1.6,
      hatch: 'concrete',
      label: 'Temelj',
    },
    {
      kind: 'line',
      id: 'found-top-bar',
      x1: blockX + 6,
      y1: blockY + C * 0.28,
      x2: blockX + secW - 6,
      y2: blockY + C * 0.28,
      stroke: ink,
      strokeWidth: 1.8,
    },
    {
      kind: 'line',
      id: 'found-bot-bar',
      x1: blockX + 6,
      y1: blockY + C * 0.72,
      x2: blockX + secW - 6,
      y2: blockY + C * 0.72,
      stroke: ink,
      strokeWidth: 1.8,
    },
    {
      kind: 'text',
      id: 'found-top-label',
      x: blockX + secW / 2,
      y: blockY + C * 0.28 - 3,
      text: 'gornja armatura Ø14',
      size: 10,
      anchor: 'middle',
    },
    {
      kind: 'text',
      id: 'found-bot-label',
      x: blockX + secW / 2,
      y: blockY + C * 0.72 + 8,
      text: 'donja armatura Ø14',
      size: 10,
      anchor: 'middle',
    },
    {
      kind: 'rect',
      id: 'found-bracket',
      x: blockX + secW / 2 - 7,
      y: blockY + C,
      w: 14,
      h: 6,
      fill: FILL_STEEL,
      stroke: ink,
      strokeWidth: 1.3,
      hatch: 'steel',
    },
    {
      kind: 'line',
      id: 'found-ground',
      x1: 8,
      y1: groundY,
      x2: padX + secW + 36,
      y2: groundY,
      stroke: ink,
      strokeWidth: 1.1,
      dash: '3 2',
    },
  ]
  return {
    id: 'foundation',
    title: '3 — Presjek temelja (armatura)',
    contentWidthCm: padX + secW + 48,
    contentHeightCm: groundY + 28,
    shapes,
    dimensions: [
      dimH('found-b', blockX, blockX + secW, blockY, -28, roundTo(B), 'B'),
      dimV('found-c', blockY, blockY + C, blockX, -32, roundTo(C), 'C'),
      dimH('found-a', blockX, blockX + Math.min(secW, 40), groundY, 28, roundTo(A), 'A (L)'),
    ],
  }
}

function buildFireplacePlan(state: ProjectState): PlanView[] {
  const p = state.fireplace
  const layout = resolveFireplaceLayout(p)
  const W = layout.bodyWidthCm
  const H = layout.bodyHeightCm
  const D = layout.bodyDepthCm
  const tableW = layout.sideTableWidthCm
  const overallW = layout.overallWidthCm
  const slabT = layout.includeSlab ? layout.slabThicknessCm : 0
  const slabL = layout.includeSlab ? layout.slabLengthCm : overallW
  const slabD = layout.includeSlab ? layout.slabWidthCm : D
  const fw = layout.fireboxWidthCm
  const fh = layout.fireboxHeightCm
  /** Prostor za lijeve V-kote („Visina tijela …”) — šira margina da se ne odsjeku u PDF-u. */
  const LEFT_PAD = 118
  const RIGHT_PAD = 52
  const bodyX0 = layout.includeSlab ? Math.max(0, (slabL - overallW) / 2) : 0
  const bodyX = LEFT_PAD + bodyX0
  const slabX = LEFT_PAD
  const fx = bodyX + (W - fw) / 2
  const fy = slabT + 20
  const chimW = layout.chimneyOuterCm
  const chimH = Math.min(layout.chimneyHeightCm, 120)
  const hoodH = layout.includeHood ? 25 : 0
  const totalH = slabT + H + hoodH + chimH * 0.35 + 48
  const ink = INK

  const frontShapes: PlanShape[] = []
  if (layout.includeSlab) {
    frontShapes.push({
      kind: 'rect',
      id: 'slab',
      x: slabX,
      y: 0,
      w: slabL,
      h: slabT,
      fill: FILL_POST,
      stroke: ink,
      strokeWidth: 1.5,
      hatch: 'concrete',
      label: 'Ploča',
    })
  }

  frontShapes.push(
    {
      kind: 'rect',
      id: 'body',
      x: bodyX,
      y: slabT,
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
      x: bodyX + (W - chimW) / 2,
      y: slabT + H + hoodH,
      w: chimW,
      h: chimH * 0.35,
      fill: FILL_STEEL,
      stroke: ink,
    },
  )

  if (layout.sideTable && tableW > 0) {
    const th = Math.min(layout.sideTableHeightCm, H * 0.7)
    frontShapes.push(
      {
        kind: 'rect',
        id: 'side-table',
        x: bodyX + W,
        y: slabT,
        w: tableW,
        h: th,
        fill: FILL_INNER,
        stroke: ink,
        strokeWidth: 1.3,
        hatch: 'concrete',
        label: 'Stolić',
      },
      {
        kind: 'rect',
        id: 'side-table-top',
        x: bodyX + W,
        y: slabT + th,
        w: tableW,
        h: 4,
        fill: FILL_POST,
        stroke: ink,
        label: 'Radna ploha',
      },
    )
  }

  if (layout.includeHood) {
    frontShapes.push({
      kind: 'poly',
      id: 'hood',
      points: [
        { x: bodyX + W * 0.12, y: slabT + H },
        { x: bodyX + W * 0.88, y: slabT + H },
        { x: bodyX + W * 0.62, y: slabT + H + 22 },
        { x: bodyX + W * 0.38, y: slabT + H + 22 },
      ],
      fill: FILL_POST,
      stroke: ink,
    })
  }

  if (layout.lambSpit) {
    frontShapes.push({
      kind: 'line',
      id: 'spit',
      x1: fx + 6,
      y1: fy + fh * 0.55,
      x2: fx + fw - 6,
      y2: fy + fh * 0.55,
      stroke: ink,
      strokeWidth: 2.2,
    })
  }

  const geomRight = Math.max(slabX + slabL, bodyX + overallW)
  const frontWidth = geomRight + RIGHT_PAD
  const leftDimX = bodyX
  const front: PlanView = {
    id: 'front',
    title: '1 — Prednji izgled',
    contentWidthCm: frontWidth,
    contentHeightCm: totalH,
    shapes: frontShapes,
    dimensions: [
      dimH('w-overall', bodyX, bodyX + overallW, 0, -40, overallW, 'Sklop'),
      dimH('w-body', bodyX, bodyX + W, slabT, -58, W, 'Tijelo'),
      // V-kote unutar LEFT_PAD; tekst ide udesno (prema tijelu) — bez odsijecanja na rubu
      dimV('h-body', slabT, slabT + H, leftDimX, -44, H, 'Visina tijela'),
      dimH('fb-w', fx, fx + fw, 0, -76, fw, 'Ložište'),
      dimV('fb-h', fy, fy + fh, leftDimX, -68, fh, 'Ložište H'),
      ...(layout.includeSlab
        ? [
            dimH('slab-l', slabX, slabX + slabL, 0, -94, slabL, 'Ploča L'),
            dimV('slab-t', 0, slabT, frontWidth - RIGHT_PAD / 2, 36, slabT, 'Ploča'),
          ]
        : []),
      ...(layout.sideTable
        ? [dimH('table-w', bodyX + W, bodyX + W + tableW, slabT, -58, tableW, 'Stolić')]
        : []),
    ],
  }

  const SIDE_LEFT = 70
  const sideBodyX0 = layout.includeSlab ? Math.max(0, (slabD - D) / 2) : 0
  const sideBodyX = SIDE_LEFT + sideBodyX0
  const sideSlabX = SIDE_LEFT
  const sideShapes: PlanShape[] = []
  if (layout.includeSlab) {
    sideShapes.push({
      kind: 'rect',
      id: 'side-slab',
      x: sideSlabX,
      y: 0,
      w: slabD,
      h: slabT,
      fill: FILL_POST,
      stroke: ink,
      hatch: 'concrete',
      label: 'Ploča',
    })
  }
  sideShapes.push(
    {
      kind: 'rect',
      id: 'side-body',
      x: sideBodyX,
      y: slabT,
      w: D,
      h: H,
      fill: FILL_STEEL,
      stroke: ink,
      hatch: 'concrete',
    },
    {
      kind: 'rect',
      id: 'side-fb',
      x: sideBodyX + D - layout.fireboxDepthCm,
      y: fy,
      w: layout.fireboxDepthCm,
      h: fh,
      fill: '#ffffff',
      stroke: ink,
    },
    {
      kind: 'rect',
      id: 'side-chim',
      x: sideBodyX + (D - chimW) / 2,
      y: slabT + H + hoodH,
      w: chimW,
      h: chimH * 0.35,
      fill: FILL_STEEL,
      stroke: ink,
    },
  )

  const sideWidth = Math.max(sideSlabX + slabD, sideBodyX + D) + 48
  const side: PlanView = {
    id: 'side',
    title: '2 — Bočni izgled / presjek',
    contentWidthCm: sideWidth,
    contentHeightCm: totalH,
    shapes: sideShapes,
    dimensions: [
      dimH('d', sideBodyX, sideBodyX + D, 0, -40, D, 'Dubina'),
      dimV('h', slabT, slabT + H, sideBodyX, -36, H, 'Visina'),
      dimH(
        'fd',
        sideBodyX + D - layout.fireboxDepthCm,
        sideBodyX + D,
        0,
        -58,
        layout.fireboxDepthCm,
        'Dubina ložišta',
      ),
      ...(layout.includeSlab
        ? [dimH('slab-d', sideSlabX, sideSlabX + slabD, 0, -76, slabD, 'Ploča')]
        : []),
    ],
  }

  if (!layout.includeSlab || slabT <= 0) return [front, side]
  return [front, side, buildFireplaceFoundationSection(layout.slabLengthCm, layout.slabWidthCm, slabT)]
}

/** Presjek donje ploče kamina — armatura / mreža. */
function buildFireplaceFoundationSection(A: number, B: number, C: number): PlanView {
  const ink = INK
  const secW = Math.max(56, Math.min(90, B))
  const secH = Math.max(18, C)
  const padX = 30
  const blockY = 16
  const shapes: PlanShape[] = [
    {
      kind: 'rect',
      id: 'slab-sec',
      x: padX,
      y: blockY,
      w: secW,
      h: secH,
      fill: '#ffffff',
      stroke: ink,
      strokeWidth: 1.6,
      hatch: 'concrete',
      label: 'Donja ploča',
    },
    {
      kind: 'line',
      id: 'slab-mesh-top',
      x1: padX + 5,
      y1: blockY + secH * 0.35,
      x2: padX + secW - 5,
      y2: blockY + secH * 0.35,
      stroke: ink,
      strokeWidth: 1.5,
    },
    {
      kind: 'line',
      id: 'slab-mesh-bot',
      x1: padX + 5,
      y1: blockY + secH * 0.7,
      x2: padX + secW - 5,
      y2: blockY + secH * 0.7,
      stroke: ink,
      strokeWidth: 1.5,
    },
    {
      kind: 'text',
      id: 'slab-mesh-lbl',
      x: padX + secW / 2,
      y: blockY + secH * 0.35 - 3,
      text: 'armaturna mreža',
      size: 10,
      anchor: 'middle',
    },
  ]
  return {
    id: 'foundation',
    title: '3 — Presjek donje ploče',
    contentWidthCm: padX + secW + 44,
    contentHeightCm: blockY + secH + 36,
    shapes,
    dimensions: [
      dimH('slab-sec-b', padX, padX + secW, blockY, -24, roundTo(B), 'B'),
      dimV('slab-sec-c', blockY, blockY + secH, padX, -22, roundTo(C), 'C'),
      dimH('slab-sec-a', padX, padX + Math.min(secW, 48), blockY + secH, 22, roundTo(A), 'A (L)'),
    ],
  }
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
    rows.push(`Šina/beton: ${roundTo(p.railLengthCm || Math.round(p.widthCm * 1.4))} cm`)
    rows.push(`Točkići: ${p.wheelCount} kom`)
  }
  if (p.sideEntrance) {
    const sw = p.sideEntranceWidthCm > 0 ? p.sideEntranceWidthCm : 95
    rows.push(
      `Poseban ulaz / vratanca: ${roundTo(sw)} × ${roundTo(p.heightCm)} cm (stubovi + šarke + brava)`,
    )
  }
  rows.push(state.gateProfileManual ? 'Profili: ručno' : 'Profili: auto-preporuka')
  return rows
}

function mFromCm(cm: number): string {
  return (Math.round((cm / 100) * 100) / 100).toFixed(2).replace(/\.?0+$/, '') || '0'
}

function buildCatalogData(
  state: ProjectState,
  result: ModuleResult,
): { headers: string[]; rows: CatalogRow[]; heroCaption: string } {
  if (state.moduleId === 'gateFence') {
    const p = state.gateFence
    const posts = postCount(p)
    const geo = gateFenceGeometry(p)
    const r1 = geo.openingWidthCm
    const r2 = p.mode === 'sliding' ? roundTo(Math.max(r1 / 3, geo.railLengthCm - r1)) : 0
    const A = foundationStripLengthCm(p) || (p.mode === 'sliding' ? geo.railLengthCm : p.widthCm)
    const B = effectiveStripWidthCm(p)
    const C = effectiveStripDepthCm(p)
    const vol = concreteVolumeM3(p, posts)
    const kit =
      p.mode === 'sliding'
        ? `MP-KLIZ-${Math.round(r1)}`
        : p.mode === 'fence'
          ? `MP-OGR-${Math.round(p.widthCm)}`
          : `MP-KAP-${Math.round(r1)}`
    const headers =
      p.mode === 'sliding'
        ? ['KIT', 'R1 max (m)', 'R2 (m)', 'Visina (m)', 'Temelj A×B×C (m)', 'Beton (m³)']
        : ['KIT', 'Širina (m)', 'Visina (m)', 'Stubovi', 'Temelj B×C (m)', 'Beton (m³)']
    const active: CatalogRow =
      p.mode === 'sliding'
        ? [
            `${kit} ★`,
            mFromCm(r1),
            mFromCm(r2),
            mFromCm(p.heightCm),
            `${mFromCm(A)}×${mFromCm(B)}×${mFromCm(C)}`,
            roundTo(vol, 3).toString(),
          ]
        : [
            `${kit} ★`,
            mFromCm(p.widthCm),
            mFromCm(p.heightCm),
            String(posts),
            `${mFromCm(B)}×${mFromCm(C)}`,
            roundTo(vol, 3).toString(),
          ]
    const rows: CatalogRow[] = [active]
    if (p.mode === 'sliding') {
      for (const openM of [3, 4, 5, 6]) {
        const openCm = openM * 100
        if (Math.abs(openCm - r1) < 15) continue
        const r2m = openM / 3
        const aM = openM * 2
        const bM = B / 100
        const cM = C / 100
        const v = aM * bM * cM + posts * (B / 100) * (B / 100) * 0.5
        rows.push([
          `MP-KLIZ-${openCm}`,
          openM.toFixed(2),
          r2m.toFixed(2),
          mFromCm(p.heightCm),
          `${aM.toFixed(2)}×${bM.toFixed(2)}×${cM.toFixed(2)}`,
          roundTo(v, 3).toString(),
        ])
      }
    }
    return {
      headers,
      rows: rows.slice(0, 5),
      heroCaption: '3D PREGLED — shema proizvoda (katalog)',
    }
  }

  if (state.moduleId === 'fireplace') {
    const layout = resolveFireplaceLayout(state.fireplace)
    const slabM3 =
      layout.includeSlab && layout.slabLengthCm > 0
        ? roundTo(
            (layout.slabLengthCm / 100) *
              (layout.slabWidthCm / 100) *
              (layout.slabThicknessCm / 100),
            3,
          )
        : 0
    const fp = state.fireplace
    const purpose = fp.lambSpit ? 'janje/ražanj' : fp.sideTable ? 'roštilj+stolić' : 'standard'
    return {
      headers: ['KIT', 'Namjena', 'Sklop Š×V×D (cm)', 'Ložište (cm)', 'Ploča A×B×C (cm)', 'Beton (m³)'],
      rows: [
        [
          `MP-KAM-${Math.round(layout.overallWidthCm)} ★`,
          purpose,
          `${roundTo(layout.overallWidthCm)}×${roundTo(layout.bodyHeightCm)}×${roundTo(layout.bodyDepthCm)}`,
          `${roundTo(layout.fireboxWidthCm)}×${roundTo(layout.fireboxHeightCm)}`,
          layout.includeSlab
            ? `${roundTo(layout.slabLengthCm)}×${roundTo(layout.slabWidthCm)}×${roundTo(layout.slabThicknessCm)}`
            : '—',
          String(slabM3),
        ],
      ],
      heroCaption: '3D PREGLED — kamin / roštilj (katalog)',
    }
  }

  if (state.moduleId === 'bathroom') {
    const layout = resolveBathroomLayout(state.bathroom)
    return {
      headers: ['KIT', 'Modul', 'Tlocrt', 'Mokra zona', 'Napomena'],
      rows: [
        [
          'MP-KUP ★',
          'Kupatilo',
          `${roundTo(layout.lengthCm)}×${roundTo(layout.widthCm)} cm`,
          state.bathroom.wetZone === 'bathtub' ? 'Kada' : 'Tuš walk-in',
          result.summary[0]?.slice(0, 42) ?? '—',
        ],
      ],
      heroCaption: '3D PREGLED — kupatilo (katalog)',
    }
  }

  if (state.moduleId === 'electrical') {
    const plan = resolveElectricalCircuits(state.electrical)
    return {
      headers: ['KIT', 'Modul', 'Krugovi', 'Ormar', 'Napomena'],
      rows: [
        [
          'MP-ELE ★',
          'Elektro',
          String(plan.circuits.length),
          `${plan.panelModules} mod`,
          result.summary[0]?.slice(0, 42) ?? '—',
        ],
      ],
      heroCaption: '3D PREGLED — elektroinstalacije (katalog)',
    }
  }

  const paintMats = result.materials.slice(0, 4).map((m) => `${m.name}: ${roundTo(m.totalQty)} ${m.unit}`)
  return {
    headers: ['KIT', 'Modul', 'Površina / ključ', 'Slojevi', 'Napomena'],
    rows: [
      [
        `MP-FAR ★`,
        'Farbanje',
        paintMats[0] ?? '—',
        String(state.painting.coats ?? '—'),
        result.summary[0]?.slice(0, 42) ?? '—',
      ],
    ],
    heroCaption: '3D PREGLED — prostorija (katalog)',
  }
}

function buildBathroomPlan(state: ProjectState, _result: ModuleResult): PlanView[] {
  const geo = bathroomGeometry(state.bathroom)
  const layout = resolveBathroomLayout(state.bathroom)
  const L = geo.lengthCm
  const W = geo.widthCm
  const ink = INK

  const shapes: PlanShape[] = [
    {
      kind: 'rect',
      id: 'room',
      x: 0,
      y: 0,
      w: L,
      h: W,
      fill: '#ffffff',
      stroke: ink,
      strokeWidth: 2,
      label: 'Kupatilo',
    },
    {
      kind: 'line',
      id: 'stack',
      x1: geo.stackPosCm,
      y1: 0,
      x2: geo.stackPosCm,
      y2: W,
      stroke: ink,
      strokeWidth: 1.5,
      dash: '6 4',
    },
  ]

  for (const f of layout.fixtures) {
    shapes.push({
      kind: 'rect',
      id: `fx-${f.id}`,
      x: f.xCm,
      y: f.yCm,
      w: f.wCm,
      h: f.dCm,
      fill: FILL_INNER,
      stroke: ink,
      strokeWidth: 1.2,
      label: f.label,
    })
  }

  // Vrata na donjem zidu
  const doorX = Math.max(5, Math.min(L - geo.doorWidthCm - 5, geo.doorPosCm))
  shapes.push({
    kind: 'line',
    id: 'door',
    x1: doorX,
    y1: W,
    x2: doorX + geo.doorWidthCm,
    y2: W,
    stroke: ink,
    strokeWidth: 4,
  })

  if (geo.windowWidthCm > 0) {
    const wx = Math.max(5, Math.min(L - geo.windowWidthCm - 5, geo.windowPosCm))
    shapes.push({
      kind: 'line',
      id: 'window',
      x1: wx,
      y1: 0,
      x2: wx + geo.windowWidthCm,
      y2: 0,
      stroke: ink,
      strokeWidth: 3,
      dash: '4 3',
    })
  }

  const floorPlan: PlanView = {
    id: 'bath-plan',
    title: '1 — Tlocrt kupatila (raspored)',
    contentWidthCm: L,
    contentHeightCm: W,
    shapes,
    dimensions: [
      dimH('bath-len', 0, L, 0, -28, roundTo(L), 'Dužina'),
      dimV('bath-wid', 0, W, 0, -28, roundTo(W), 'Širina'),
      dimH('bath-stack', geo.stackPosCm - 5, geo.stackPosCm + 5, W, 22, roundTo(geo.stackPosCm), 'Vertikala'),
    ],
  }

  const H = geo.heightCm
  const elevShapes: PlanShape[] = [
    {
      kind: 'rect',
      id: 'elev-wall',
      x: 0,
      y: 0,
      w: L,
      h: H,
      fill: '#ffffff',
      stroke: ink,
      strokeWidth: 2,
      label: 'Prednji izgled',
    },
    {
      kind: 'rect',
      id: 'wet-zone',
      x: 5,
      y: 0,
      w: Math.min(L - 10, state.bathroom.wetZone === 'bathtub' ? 170 : 90),
      h: Math.min(H, layout.wetHeightCm),
      fill: FILL_SLAT,
      stroke: ink,
      strokeWidth: 1,
      label: 'Hidro zona',
    },
  ]

  const elevation: PlanView = {
    id: 'bath-elev',
    title: '2 — Hidro zona / visine',
    contentWidthCm: L,
    contentHeightCm: H,
    shapes: elevShapes,
    dimensions: [
      dimH('elev-len', 0, L, 0, -28, roundTo(L), 'Dužina'),
      dimV('elev-h', 0, H, 0, -28, roundTo(H), 'Visina'),
      dimV('elev-wet', 0, layout.wetHeightCm, L, 28, roundTo(layout.wetHeightCm), 'Hidro H'),
    ],
  }

  return [floorPlan, elevation]
}

function buildElectricalPlan(state: ProjectState, _result: ModuleResult): PlanView[] {
  const geo = electricalGeometry(state.electrical)
  const plan = resolveElectricalCircuits(state.electrical)
  const wallW = geo.wallWidthM * 100
  const wallH = geo.wallHeightM * 100
  const ink = INK

  const shapes: PlanShape[] = [
    {
      kind: 'rect',
      id: 'wall',
      x: 0,
      y: 0,
      w: wallW,
      h: wallH,
      fill: '#ffffff',
      stroke: ink,
      strokeWidth: 2,
      label: `Zid · ${state.electrical.scope}`,
    },
  ]

  // Ormar lijevo gore
  shapes.push({
    kind: 'rect',
    id: 'panel',
    x: 8,
    y: wallH - 55,
    w: 35,
    h: 45,
    fill: FILL_POST,
    stroke: ink,
    strokeWidth: 1.5,
    label: `Ormar ${plan.panelModules}`,
  })

  const sockN = Math.min(8, Math.max(1, geo.socketsNormal))
  for (let i = 0; i < sockN; i++) {
    const x = 50 + i * Math.max(28, (wallW - 80) / sockN)
    shapes.push({
      kind: 'rect',
      id: `sock-${i}`,
      x,
      y: geo.socketHeightCm - 4,
      w: 12,
      h: 8,
      fill: FILL_INNER,
      stroke: ink,
      strokeWidth: 1,
      label: i === 0 ? 'Utičnica' : undefined,
    })
  }

  const ipN = Math.min(4, Math.max(0, geo.socketsIp44))
  for (let i = 0; i < ipN; i++) {
    const x = 60 + i * 40
    shapes.push({
      kind: 'rect',
      id: `ip44-${i}`,
      x,
      y: geo.counterHeightCm - 4,
      w: 14,
      h: 10,
      fill: FILL_SLAT,
      stroke: ink,
      strokeWidth: 1.2,
      label: i === 0 ? 'IP44' : undefined,
    })
  }

  const swN = Math.min(4, Math.max(1, geo.switches))
  for (let i = 0; i < swN; i++) {
    const x = 40 + i * 35
    shapes.push({
      kind: 'rect',
      id: `sw-${i}`,
      x,
      y: geo.switchHeightCm - 4,
      w: 10,
      h: 8,
      fill: FILL_INNER,
      stroke: ink,
      strokeWidth: 1,
      label: i === 0 ? 'Prekidač' : undefined,
    })
  }

  // Trase kablova (shematski)
  shapes.push({
    kind: 'line',
    id: 'route-main',
    x1: 25,
    y1: wallH - 30,
    x2: wallW - 20,
    y2: wallH - 30,
    stroke: ink,
    strokeWidth: 1,
    dash: '5 3',
  })
  shapes.push({
    kind: 'line',
    id: 'route-down',
    x1: wallW * 0.4,
    y1: wallH - 30,
    x2: wallW * 0.4,
    y2: geo.socketHeightCm,
    stroke: ink,
    strokeWidth: 1,
    dash: '5 3',
  })

  const elev: PlanView = {
    id: 'elec-elev',
    title: '1 — Razvod po zidu',
    contentWidthCm: wallW,
    contentHeightCm: wallH,
    shapes,
    dimensions: [
      dimH('elec-w', 0, wallW, 0, -28, roundTo(wallW), 'Širina zida'),
      dimV('elec-h', 0, wallH, 0, -28, roundTo(wallH), 'Visina'),
      dimV('elec-sock', 0, geo.socketHeightCm, wallW, 28, roundTo(geo.socketHeightCm), 'Utičnica'),
      dimV('elec-sw', 0, geo.switchHeightCm, wallW, 48, roundTo(geo.switchHeightCm), 'Prekidač'),
    ],
  }

  // Shema krugova
  const circShapes: PlanShape[] = [
    {
      kind: 'rect',
      id: 'circ-frame',
      x: 0,
      y: 0,
      w: 220,
      h: Math.max(80, plan.circuits.length * 22 + 30),
      fill: '#ffffff',
      stroke: ink,
      strokeWidth: 1.5,
      label: 'Krugovi',
    },
  ]
  plan.circuits.forEach((c, i) => {
    circShapes.push({
      kind: 'rect',
      id: `circ-${c.id}`,
      x: 10,
      y: 20 + i * 22,
      w: 200,
      h: 18,
      fill: FILL_INNER,
      stroke: ink,
      strokeWidth: 1,
      label: `${c.label} · ${c.breaker} · ${c.cable}`,
    })
  })

  const circView: PlanView = {
    id: 'elec-circuits',
    title: '2 — Pregled krugova',
    contentWidthCm: 220,
    contentHeightCm: Math.max(80, plan.circuits.length * 22 + 30),
    shapes: circShapes,
    dimensions: [],
  }

  return [elev, circView]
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
    case 'bathroom':
      views = buildBathroomPlan(state, result)
      break
    case 'electrical':
      views = buildElectricalPlan(state, result)
      break
    default: {
      const _exhaustive: never = state.moduleId
      views = _exhaustive
    }
  }

  const paramNotes =
    state.moduleId === 'gateFence' ? buildGateParamRows(state) : result.summary.slice(0, 6)
  const catalog = buildCatalogData(state, result)

  return sanitizeProjectPlan({
    projectName: state.name,
    moduleId: state.moduleId,
    moduleLabel: moduleLabel(state.moduleId),
    generatedAt: state.updatedAt,
    summary: [...paramNotes, ...result.summary.filter((s) => !paramNotes.includes(s))],
    materials: result.materials,
    cutList: result.cutList,
    views,
    scaleNote: 'kote u cm · tehnički katalog / inženjerski nacrt · SSOT parametri',
    catalogHeaders: catalog.headers,
    catalogRows: catalog.rows,
    heroCaption: catalog.heroCaption,
  })
}
