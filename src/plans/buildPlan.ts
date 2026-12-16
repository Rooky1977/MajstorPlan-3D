import { moduleLabel, pipeLabel, roundTo } from '../calculators'
import { bathroomGeometry, resolveBathroomLayout } from '../calculators/bathroom'
import { drywallCdCount } from '../calculators/drywall'
import {
  electricalGeometry,
  resolveElectricalCircuits,
  resolveElectricalFloorLayout,
  type ElecDevice,
  type ElecWall,
} from '../calculators/electrical'
import { resolveFireplaceLayout } from '../calculators/fireplace'
import { buildPecenjaraPlan } from './pecenjaraPlan'
import {
  concreteVolumeM3,
  effectivePostEmbedDepthCm,
  effectivePostFootingLengthCm,
  effectivePostFootingWidthCm,
  effectiveStripDepthCm,
  effectiveStripWidthCm,
  foundationStripLengthCm,
  gateFenceGeometry,
  postCount,
} from '../calculators/gateFence'
import { recommendGateProfiles } from '../calculators/profileRecommend'
import type { ModuleResult, ProjectState } from '../types/project'
import {
  drawingPlanHasContent,
  drawingPlanToPlanViews,
  sanitizeDrawingPlan,
} from '../services/drawingPlan'
import { applyOverlaysToViews } from './planOverlays'
import { sanitizeProjectPlan } from './sanitizePlan'
import type { CatalogRow, PlanDimension, PlanShape, PlanView, ProjectPlan } from './types'

/** Tehnički crno-bijeli katalog stil — hijerarhija linija (PRO). */
const INK = '#111111'
const FILL_STEEL = '#ffffff'
const FILL_POST = '#f0f0f0'
const FILL_INNER = '#ffffff'
const FILL_SLAT = '#fafafa'
/** Glavne konture / osi / kote (strokeWidth u cm-prostoru ≈ px pri skali 1). */
const SW_HEAVY = 2.1
const SW_MAIN = 1.55
const SW_MED = 1.15
const SW_AXIS = 0.85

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

/** Samo kote s SSOT vrijednošću > 0 — nikad prazna kotna linija. */
function onlyValidDims(
  ...items: Array<PlanDimension | false | null | undefined>
): PlanDimension[] {
  return items.filter(
    (d): d is PlanDimension => !!d && Number.isFinite(d.valueCm) && d.valueCm > 0,
  )
}

/** Detektuj okove iz AI/ručnih + SSOT materijala. */
function detectGateHardware(state: ProjectState, result: ModuleResult) {
  const blob = [
    ...(state.manualMaterials ?? []).map((m) => `${m.id} ${m.name}`),
    ...result.materials.map((m) => `${m.id} ${m.name}`),
  ]
    .join(' ')
    .toLowerCase()
  return {
    lock: /brava|lock|kvak|ručic|rucic|cilindar/i.test(blob),
    bolt: /zasun|bolt|reza|vertikal/i.test(blob),
    stop: /graničnik|granicnik|stop|odbojnik/i.test(blob),
    hinge: /šark|sark|hinge/i.test(blob) || state.gateFence.mode === 'single' || state.gateFence.mode === 'double',
  }
}

/** Okovi na prednjem izgledu — pozicije iz SSOT + AI addMaterials. */
function appendGateFrontHardware(
  shapes: PlanShape[],
  opts: {
    leafX: number
    leafW: number
    H: number
    post: number
    fp: number
    mode: ProjectState['gateFence']['mode']
    hw: ReturnType<typeof detectGateHardware>
    frameLabel: string
    fillLabel: string
  },
): void {
  const { leafX, leafW, H, post, fp, mode, hw, frameLabel, fillLabel } = opts
  const ink = INK
  // Presjek profila — legenda u uglu
  shapes.push({
    kind: 'text',
    id: 'front-prof-frame',
    x: 4,
    y: H + (mode === 'sliding' ? 12 : 8),
    text: `Ram ${frameLabel}`,
    size: 9,
    anchor: 'start',
  })
  shapes.push({
    kind: 'text',
    id: 'front-prof-fill',
    x: 4,
    y: H + (mode === 'sliding' ? 18 : 14),
    text: `Ispuna ${fillLabel}`,
    size: 9,
    anchor: 'start',
  })

  if (hw.hinge && (mode === 'single' || mode === 'double')) {
    const hy = [H * 0.18, H * 0.5, H * 0.82]
    hy.forEach((y, i) => {
      shapes.push({
        kind: 'rect',
        id: `hinge-l-${i}`,
        x: post - 1.2,
        y: y - 2.2,
        w: 3.2,
        h: 4.4,
        fill: FILL_STEEL,
        stroke: ink,
        strokeWidth: SW_MED,
        hatch: 'steel',
      })
    })
  }

  if (hw.lock) {
    shapes.push({
      kind: 'rect',
      id: 'front-lock',
      x: leafX + leafW - fp - 5,
      y: H * 0.48,
      w: 4.2,
      h: 10,
      fill: FILL_STEEL,
      stroke: ink,
      strokeWidth: SW_MAIN,
      hatch: 'steel',
    })
    shapes.push({
      kind: 'text',
      id: 'front-lock-lbl',
      x: leafX + leafW - fp - 3,
      y: H * 0.48 - 2,
      text: 'Brava',
      size: 9,
      anchor: 'middle',
    })
  }

  if (hw.bolt) {
    shapes.push({
      kind: 'rect',
      id: 'front-bolt',
      x: leafX + leafW / 2 - 1.1,
      y: fp,
      w: 2.2,
      h: Math.max(14, H * 0.22),
      fill: FILL_STEEL,
      stroke: ink,
      strokeWidth: SW_MED,
      hatch: 'steel',
    })
    shapes.push({
      kind: 'text',
      id: 'front-bolt-lbl',
      x: leafX + leafW / 2,
      y: fp + Math.max(14, H * 0.22) + 6,
      text: 'Zasun',
      size: 9,
      anchor: 'middle',
    })
  }

  if (hw.stop) {
    shapes.push({
      kind: 'rect',
      id: 'front-floor-stop',
      x: leafX + leafW - 8,
      y: -4,
      w: 6,
      h: 3.5,
      fill: FILL_STEEL,
      stroke: ink,
      strokeWidth: SW_MAIN,
    })
    shapes.push({
      kind: 'text',
      id: 'front-floor-stop-lbl',
      x: leafX + leafW - 5,
      y: -6,
      text: 'Graničnik',
      size: 9,
      anchor: 'middle',
    })
  }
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

  const leafDrawX = isSliding ? post : post + clearance
  const leafDrawW = Math.min(leafW, opening)
  const hw = detectGateHardware(state, result)
  appendGateFrontHardware(shapes, {
    leafX: leafDrawX,
    leafW: leafDrawW,
    H,
    post,
    fp,
    mode: p.mode,
    hw,
    frameLabel: pipeLabel(p.frameProfileCm, p.frameThicknessCm, p.wallThicknessMm),
    fillLabel: pipeLabel(p.slatWidthCm, p.slatThicknessCm, p.fillWallThicknessMm),
  })
  // Kota terena na prednjem izgledu
  shapes.push({
    kind: 'line',
    id: 'front-ground',
    x1: -8,
    y1: 0,
    x2: W + 8,
    y2: 0,
    stroke: INK,
    strokeWidth: SW_AXIS,
    dash: '6 3',
  })
  shapes.push({
    kind: 'text',
    id: 'front-ground-lbl',
    x: W + 10,
    y: 2,
    text: '±0,00',
    size: 10,
    anchor: 'start',
  })

  const front: PlanView = {
    id: 'front',
    title: sideOn
      ? isSliding
        ? '1 — Prednji izgled (klizna + vratanca)'
        : '1 — Prednji izgled (kapija + vratanca)'
      : isSliding
        ? '1 — Prednji izgled (klizna kapija)'
        : '1 — Prednji izgled',
    contentWidthCm: W + 28,
    contentHeightCm: H + (isSliding ? 24 : 18) + (hw.stop ? 8 : 0),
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
  // Stope stubova (SSOT) — tlocrt betona ispod
  {
    const fw = effectivePostFootingWidthCm(p)
    const fl = effectivePostFootingLengthCm(p)
    const mainPosts = [post / 2, post + opening + post / 2]
    mainPosts.forEach((px, i) => {
      topShapes.push({
        kind: 'rect',
        id: `top-main-foot-${i}`,
        x: px - fw / 2,
        y: depth + 4,
        w: fw,
        h: fl,
        fill: '#ffffff',
        stroke: INK,
        strokeWidth: SW_MED,
        hatch: 'concrete',
      })
    })
    topShapes.push({
      kind: 'text',
      id: 'top-foot-lbl',
      x: mainPosts[0],
      y: depth + 4 + fl + 8,
      text: `Stopa ${roundTo(fw)}×${roundTo(fl)} · ukop ${roundTo(effectivePostEmbedDepthCm(p))} cm`,
      size: 10,
      anchor: 'start',
    })
  }
  if (sideOn) {
    const sx0 = mainW + sideGap
    const fw = effectivePostFootingWidthCm(p)
    const fl = effectivePostFootingLengthCm(p)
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
          strokeWidth: SW_MED,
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
          strokeWidth: SW_MAIN,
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
    contentWidthCm: topW + 20,
    contentHeightCm:
      depth +
      effectivePostFootingLengthCm(p) +
      (isSliding || sideOn ? 56 : 36) +
      (sideOn ? 24 : 0),
    shapes: topShapes,
    dimensions: topDims,
  }

  const foundation = buildGateFoundationSection(state)
  if (isSliding) {
    const wheelR = 5
    const wheelD = wheelR * 2
    const railOuter = 16
    const railX = 14
    const stripDepth = effectiveStripDepthCm(p)
    const stripW = effectiveStripWidthCm(p)
    const sideConcH = Math.max(8, Math.min(24, stripDepth * 0.35))
    const railY = sideConcH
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
        w: Math.max(36, stripW * 1.1),
        h: sideConcH,
        fill: '#ffffff',
        stroke: INK,
        strokeWidth: SW_MAIN,
        hatch: 'concrete',
      },
      {
        kind: 'text',
        id: 'side-conc-lbl',
        x: 22,
        y: sideConcH / 2,
        text: `${roundTo(stripW)}×${roundTo(stripDepth)}`,
        size: 9,
        anchor: 'middle',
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
        strokeWidth: SW_MAIN,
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
    return [front, top, foundation, side, detail]
  }
  return [front, top, foundation]
}

/**
 * Presjek stope stuba + ukop (SSOT) — kota terena ±0,00, šrafura betona/tla.
 * Za kliznu: dodatno traka šine A×B×C.
 */
function buildGateFoundationSection(state: ProjectState): PlanView {
  const p = state.gateFence
  const embed = effectivePostEmbedDepthCm(p)
  const fw = effectivePostFootingWidthCm(p)
  const fl = effectivePostFootingLengthCm(p)
  const post = Math.max(4, p.postSizeCm)
  const stripB = effectiveStripWidthCm(p)
  const stripC = effectiveStripDepthCm(p)
  const stripA = foundationStripLengthCm(p)
  const isSliding = p.mode === 'sliding'
  const ink = INK

  // Koordinate: y=0 dno sadržaja; groundY = kota terena (±0,00)
  const soilPad = 14
  const above = Math.max(28, post * 1.8)
  const groundY = soilPad + embed
  const footX = 72
  const footW = Math.max(fw, 36)
  // Centriraj stopu; stub u sredini
  const postX = footX + footW / 2 - post / 2
  const footBottom = groundY - embed

  const shapes: PlanShape[] = []

  // Tlo (šrafura) ispod i oko stope
  shapes.push({
    kind: 'rect',
    id: 'found-soil',
    x: 20,
    y: 0,
    w: footX + footW + 80,
    h: groundY,
    fill: '#fff',
    stroke: 'none',
    hatch: 'soil',
  })

  // Betonska stopa
  shapes.push({
    kind: 'rect',
    id: 'found-footing',
    x: footX,
    y: footBottom,
    w: footW,
    h: embed,
    fill: '#ffffff',
    stroke: ink,
    strokeWidth: SW_HEAVY,
    hatch: 'concrete',
    label: 'Stopa',
  })

  // Armatura u stopi
  shapes.push({
    kind: 'line',
    id: 'found-rebar-top',
    x1: footX + 6,
    y1: footBottom + embed * 0.72,
    x2: footX + footW - 6,
    y2: footBottom + embed * 0.72,
    stroke: ink,
    strokeWidth: SW_MAIN,
  })
  shapes.push({
    kind: 'line',
    id: 'found-rebar-bot',
    x1: footX + 6,
    y1: footBottom + embed * 0.28,
    x2: footX + footW - 6,
    y2: footBottom + embed * 0.28,
    stroke: ink,
    strokeWidth: SW_MAIN,
  })

  // Stub (čelik) — iznad terena + ukop u beton
  const postEmbedIn = Math.min(embed * 0.85, embed - 4)
  shapes.push({
    kind: 'rect',
    id: 'found-post',
    x: postX,
    y: groundY - postEmbedIn,
    w: post,
    h: above + postEmbedIn,
    fill: FILL_POST,
    stroke: ink,
    strokeWidth: SW_HEAVY,
    hatch: 'steel',
  })

  // Kota terena ±0,00
  const groundX2 = footX + footW + 70
  shapes.push({
    kind: 'line',
    id: 'found-ground',
    x1: 12,
    y1: groundY,
    x2: groundX2,
    y2: groundY,
    stroke: ink,
    strokeWidth: SW_MAIN,
    dash: '8 3',
  })
  shapes.push({
    kind: 'text',
    id: 'found-ground-lbl',
    x: groundX2 + 4,
    y: groundY + 1,
    text: '±0,00 (teren)',
    size: 11,
    anchor: 'start',
  })
  shapes.push({
    kind: 'text',
    id: 'found-embed-lbl',
    x: footX + footW / 2,
    y: footBottom + embed / 2,
    text: 'BETON',
    size: 10,
    anchor: 'middle',
  })
  shapes.push({
    kind: 'text',
    id: 'found-post-lbl',
    x: postX + post / 2,
    y: groundY + above - 4,
    text: pipeLabel(p.postSizeCm, p.postThicknessCm, p.wallThicknessMm),
    size: 9,
    anchor: 'middle',
  })

  // Legenda / sastavnica u uglu
  const legX = footX + footW + 24
  const legY = groundY + above - 8
  const legend = [
    `Stopa ${roundTo(fw)}×${roundTo(fl)} cm`,
    `Ukop ${roundTo(embed)} cm`,
    `Stub ${pipeLabel(p.postSizeCm, p.postThicknessCm, p.wallThicknessMm)}`,
  ]
  if (isSliding && stripA > 0) {
    legend.push(`Traka ${roundTo(stripB)}×${roundTo(stripC)} cm · L=${roundTo(stripA)} cm`)
  }
  legend.forEach((t, i) => {
    shapes.push({
      kind: 'text',
      id: `found-leg-${i}`,
      x: legX,
      y: legY - i * 12,
      text: t,
      size: 9,
      anchor: 'start',
    })
  })

  // Opciono: mali presjek trake šine desno (klizna)
  let contentW = legX + 90
  let contentH = groundY + above + 20
  const dims: PlanDimension[] = onlyValidDims(
    dimH('found-foot-w', footX, footX + footW, groundY, -36, roundTo(fw), 'Širina stope'),
    dimV('found-embed', footBottom, groundY, footX, -44, roundTo(embed), 'Ukop stope'),
    dimV('found-above', groundY, groundY + above, postX + post, 32, roundTo(above), 'Stub iznad terena'),
  )

  if (isSliding && stripA > 0) {
    const sx = footX + footW + 100
    const sw = Math.max(stripB, 28)
    const stripTop = groundY
    const stripBot = groundY - stripC
    shapes.push({
      kind: 'rect',
      id: 'found-strip',
      x: sx,
      y: stripBot,
      w: sw,
      h: stripC,
      fill: '#fff',
      stroke: ink,
      strokeWidth: SW_HEAVY,
      hatch: 'concrete',
    })
    shapes.push({
      kind: 'line',
      id: 'found-strip-ground',
      x1: sx - 8,
      y1: groundY,
      x2: sx + sw + 20,
      y2: groundY,
      stroke: ink,
      strokeWidth: SW_AXIS,
      dash: '6 3',
    })
    shapes.push({
      kind: 'text',
      id: 'found-strip-lbl',
      x: sx + sw / 2,
      y: stripBot + stripC / 2,
      text: 'Traka šine',
      size: 9,
      anchor: 'middle',
    })
    dims.push(
      dimH('found-strip-b', sx, sx + sw, stripBot, -32, roundTo(stripB), 'Širina trake'),
      dimV('found-strip-c', stripBot, stripTop, sx, -32, roundTo(stripC), 'Dubina trake'),
      dimH('found-strip-a', sx, sx + Math.min(sw, 40), stripBot, 32, roundTo(stripA), 'Dužina trake'),
    )
    contentW = sx + sw + 72
  }

  return {
    id: 'foundation',
    title: isSliding
      ? '3 — Presjek stope stuba + traka šine'
      : '3 — Presjek stope stuba / ukop',
    contentWidthCm: contentW,
    contentHeightCm: contentH,
    shapes,
    dimensions: dims,
  }
}

function buildFireplacePlan(state: ProjectState): PlanView[] {
  const p = state.fireplace
  const layout = resolveFireplaceLayout(p)
  if (layout.pecenjara) {
    const views = buildPecenjaraPlan(layout)
    if (layout.includeSlab && layout.slabThicknessCm > 0) {
      views.push(
        buildFireplaceFoundationSection(layout.slabLengthCm, layout.slabWidthCm, layout.slabThicknessCm),
      )
    }
    return views
  }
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
      id: 'chamotte',
      x: fx + 3,
      y: fy + 3,
      w: Math.max(8, fw - 6),
      h: Math.max(8, fh - 6),
      fill: FILL_SLAT,
      stroke: ink,
      strokeWidth: 1,
      label: `Šamot ${roundTo(layout.chamotteThicknessCm)} cm`,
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
    const spitY = fy + fh * 0.55
    frontShapes.push(
      {
        kind: 'line',
        id: 'spit',
        x1: fx + 6,
        y1: spitY,
        x2: fx + fw - 6,
        y2: spitY,
        stroke: ink,
        strokeWidth: 2.2,
      },
      {
        kind: 'rect',
        id: 'spit-bracket-l',
        x: fx + 4,
        y: spitY - 6,
        w: 8,
        h: 12,
        fill: FILL_POST,
        stroke: ink,
        label: 'Nosač ražnja',
      },
      {
        kind: 'rect',
        id: 'spit-bracket-r',
        x: fx + fw - 12,
        y: spitY - 6,
        w: 8,
        h: 12,
        fill: FILL_POST,
        stroke: ink,
      },
    )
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
    dimensions: onlyValidDims(
      dimH('w-overall', bodyX, bodyX + overallW, 0, -40, overallW, 'Sklop'),
      dimH('w-body', bodyX, bodyX + W, slabT, -58, W, 'Tijelo'),
      dimV('h-body', slabT, slabT + H, leftDimX, -44, H, 'Visina tijela'),
      dimH('fb-w', fx, fx + fw, 0, -76, fw, 'Ložište'),
      dimV('fb-h', fy, fy + fh, leftDimX, -68, fh, 'Ložište H'),
      dimV('chim-h', slabT + H + hoodH, slabT + H + hoodH + chimH * 0.35, bodyX + W, 36, roundTo(chimH * 0.35), 'Dimnjak'),
      layout.includeSlab
        ? dimH('slab-l', slabX, slabX + slabL, 0, -94, slabL, 'Ploča L')
        : null,
      layout.includeSlab
        ? dimV('slab-t', 0, slabT, frontWidth - RIGHT_PAD / 2, 36, slabT, 'Ploča')
        : null,
      layout.sideTable
        ? dimH('table-w', bodyX + W, bodyX + W + tableW, slabT, -58, tableW, 'Stolić')
        : null,
    ),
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
      id: 'side-chamotte',
      x: sideBodyX + D - layout.fireboxDepthCm + 2,
      y: fy + 2,
      w: Math.max(6, layout.fireboxDepthCm - 4),
      h: Math.max(6, fh - 4),
      fill: FILL_SLAT,
      stroke: ink,
      strokeWidth: 1,
      label: 'Šamot',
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
    dimensions: onlyValidDims(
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
      layout.includeSlab
        ? dimH('slab-d', sideSlabX, sideSlabX + slabD, 0, -76, slabD, 'Ploča')
        : null,
    ),
  }

  // 3 — Tlocrt (ploča / tijelo / šamot / dimnjak / stolić)
  const TOP_PAD = 48
  const topSlabW = layout.includeSlab ? slabL : overallW
  const topSlabD = layout.includeSlab ? slabD : D
  const topBodyX = TOP_PAD + (layout.includeSlab ? Math.max(0, (topSlabW - overallW) / 2) : 0)
  const topBodyY = TOP_PAD + (layout.includeSlab ? Math.max(0, (topSlabD - D) / 2) : 0)
  const topShapes: PlanShape[] = []
  if (layout.includeSlab) {
    topShapes.push({
      kind: 'rect',
      id: 'top-slab',
      x: TOP_PAD,
      y: TOP_PAD,
      w: topSlabW,
      h: topSlabD,
      fill: FILL_POST,
      stroke: ink,
      strokeWidth: 1.4,
      hatch: 'concrete',
      label: 'Ploča',
    })
  }
  topShapes.push(
    {
      kind: 'rect',
      id: 'top-body',
      x: topBodyX,
      y: topBodyY,
      w: W,
      h: D,
      fill: FILL_STEEL,
      stroke: ink,
      strokeWidth: 1.4,
      hatch: 'concrete',
      label: 'Tijelo',
    },
    {
      kind: 'rect',
      id: 'top-fb',
      x: topBodyX + (W - fw) / 2,
      y: topBodyY + D - layout.fireboxDepthCm,
      w: fw,
      h: layout.fireboxDepthCm,
      fill: '#ffffff',
      stroke: ink,
      strokeWidth: 1.4,
      label: 'Ložište / šamot',
    },
    {
      kind: 'rect',
      id: 'top-chim',
      x: topBodyX + (W - chimW) / 2,
      y: topBodyY + (D - chimW) / 2,
      w: chimW,
      h: chimW,
      fill: FILL_INNER,
      stroke: ink,
      strokeWidth: 1.2,
      label: 'Dimnjak',
    },
  )
  if (layout.sideTable && tableW > 0) {
    topShapes.push({
      kind: 'rect',
      id: 'top-table',
      x: topBodyX + W,
      y: topBodyY,
      w: tableW,
      h: Math.min(D, 70),
      fill: FILL_INNER,
      stroke: ink,
      strokeWidth: 1.3,
      hatch: 'concrete',
      label: 'Stolić',
    })
  }
  if (layout.lambSpit) {
    topShapes.push({
      kind: 'line',
      id: 'top-spit',
      x1: topBodyX + (W - fw) / 2 + 4,
      y1: topBodyY + D - layout.fireboxDepthCm / 2,
      x2: topBodyX + (W - fw) / 2 + fw - 4,
      y2: topBodyY + D - layout.fireboxDepthCm / 2,
      stroke: ink,
      strokeWidth: 2,
    })
  }
  const topContentW = TOP_PAD + Math.max(topSlabW, overallW) + 52
  const topContentH = TOP_PAD + Math.max(topSlabD, D) + 52
  const top: PlanView = {
    id: 'top',
    title: '3 — Tlocrt',
    contentWidthCm: topContentW,
    contentHeightCm: topContentH,
    shapes: topShapes,
    dimensions: onlyValidDims(
      dimH('top-w', topBodyX, topBodyX + overallW, TOP_PAD, -36, overallW, 'Sklop'),
      dimV('top-d', topBodyY, topBodyY + D, topBodyX, -36, D, 'Dubina'),
      dimH('top-fb-w', topBodyX + (W - fw) / 2, topBodyX + (W - fw) / 2 + fw, TOP_PAD, -54, fw, 'Ložište'),
      dimV(
        'top-fb-d',
        topBodyY + D - layout.fireboxDepthCm,
        topBodyY + D,
        topBodyX + W,
        36,
        layout.fireboxDepthCm,
        'Ložište D',
      ),
      layout.sideTable
        ? dimH('top-table-w', topBodyX + W, topBodyX + W + tableW, TOP_PAD, -54, tableW, 'Stolić')
        : null,
      layout.includeSlab
        ? dimH('top-slab-w', TOP_PAD, TOP_PAD + topSlabW, TOP_PAD + topSlabD, 36, topSlabW, 'Ploča L')
        : null,
    ),
  }

  const views: PlanView[] = [front, side, top]
  if (layout.includeSlab && slabT > 0) {
    views.push(buildFireplaceFoundationSection(layout.slabLengthCm, layout.slabWidthCm, slabT))
  }
  return views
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
  shapes.push({
    kind: 'text',
    id: 'slab-sec-title',
    x: padX + secW / 2,
    y: blockY + secH + 14,
    text: `Ploča ${roundTo(A)}×${roundTo(B)}×${roundTo(C)} cm`,
    size: 10,
    anchor: 'middle',
  })
  return {
    id: 'foundation',
    title: '4 — Presjek donje ploče',
    contentWidthCm: padX + secW + 56,
    contentHeightCm: blockY + secH + 48,
    shapes,
    dimensions: onlyValidDims(
      dimH('slab-sec-b', padX, padX + secW, blockY, -32, roundTo(B), 'Širina ploče'),
      dimV('slab-sec-c', blockY, blockY + secH, padX, -36, roundTo(C), 'Debljina ploče'),
      dimH('slab-sec-a', padX, padX + Math.min(secW, 48), blockY + secH, 36, roundTo(A), 'Dužina ploče'),
    ),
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
    dimensions: onlyValidDims(
      dimH('len', 0, L, 0, -28, roundTo(L), 'Dužina'),
      dimV('wid', 0, W, 0, -28, roundTo(W), 'Širina'),
      p.doorCount > 0
        ? dimH('door-w', L * 0.15, L * 0.15 + p.doorWidthM * 100, W, 28, roundTo(p.doorWidthM * 100), 'Vrata')
        : null,
    ),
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
    dimensions: onlyValidDims(
      dimH('wall-w', 0, L, 0, -28, roundTo(L), 'Širina zida'),
      dimV('wall-h', 0, H, 0, -28, roundTo(H), 'Visina'),
      p.windowCount > 0
        ? dimH(
            'win-w',
            L * 0.55,
            L * 0.55 + p.windowWidthM * 100,
            H * 0.35,
            -46,
            roundTo(p.windowWidthM * 100),
            'Prozor',
          )
        : null,
      p.doorCount > 0
        ? dimV('door-h', H - p.doorHeightM * 100, H, L * 0.12, -46, roundTo(p.doorHeightM * 100), 'Vrata H')
        : null,
    ),
  }

  const views: PlanView[] = [floorPlan, elevation]

  if (p.drywallEnabled) {
    const dW = Math.max(1, p.drywallWidthCm)
    const dH = Math.max(1, p.drywallHeightCm)
    const spacing = Math.max(20, p.drywallCdSpacingCm || 40)
    const cdN = drywallCdCount(dW, spacing)
    const PAD = 40
    const dwShapes: PlanShape[] = [
      {
        kind: 'rect',
        id: 'dw-opening',
        x: PAD,
        y: PAD,
        w: dW,
        h: dH,
        fill: '#ffffff',
        stroke: ink,
        strokeWidth: 2,
        label: 'Otvor / GKP',
      },
      // UD okvir
      {
        kind: 'rect',
        id: 'ud-top',
        x: PAD,
        y: PAD,
        w: dW,
        h: 3,
        fill: FILL_POST,
        stroke: ink,
        label: 'UD',
      },
      {
        kind: 'rect',
        id: 'ud-bot',
        x: PAD,
        y: PAD + dH - 3,
        w: dW,
        h: 3,
        fill: FILL_POST,
        stroke: ink,
      },
      {
        kind: 'rect',
        id: 'ud-l',
        x: PAD,
        y: PAD,
        w: 3,
        h: dH,
        fill: FILL_POST,
        stroke: ink,
      },
      {
        kind: 'rect',
        id: 'ud-r',
        x: PAD + dW - 3,
        y: PAD,
        w: 3,
        h: dH,
        fill: FILL_POST,
        stroke: ink,
      },
    ]
    for (let i = 0; i < cdN; i++) {
      const x = PAD + (cdN === 1 ? dW / 2 : (i * dW) / (cdN - 1))
      dwShapes.push({
        kind: 'line',
        id: `cd-${i}`,
        x1: x,
        y1: PAD + 3,
        x2: x,
        y2: PAD + dH - 3,
        stroke: ink,
        strokeWidth: i === 0 || i === cdN - 1 ? 1.2 : 1.6,
        dash: i === 0 || i === cdN - 1 ? undefined : '4 3',
      })
    }
    // GKP ploča oznaka
    const boardW = Math.min(dW, p.drywallBoardWidthCm || 120)
    dwShapes.push({
      kind: 'rect',
      id: 'gkp-board',
      x: PAD + 6,
      y: PAD + 8,
      w: Math.max(20, boardW - 12),
      h: Math.max(40, Math.min(dH - 16, (p.drywallBoardHeightCm || 200) * 0.45)),
      fill: FILL_SLAT,
      stroke: ink,
      strokeWidth: 1,
      label: 'GKP ploča',
    })
    views.push({
      id: 'drywall',
      title: '3 — Rigips / UD·CD konstrukcija',
      contentWidthCm: PAD + dW + 56,
      contentHeightCm: PAD + dH + 56,
      shapes: dwShapes,
      dimensions: onlyValidDims(
        dimH('dw-w', PAD, PAD + dW, PAD, -36, roundTo(dW), 'Širina otvora'),
        dimV('dw-h', PAD, PAD + dH, PAD, -36, roundTo(dH), 'Visina otvora'),
        dimH('dw-cd', PAD, PAD + Math.min(dW, spacing), PAD + dH, 36, roundTo(spacing), 'CD razmak'),
        dimH(
          'dw-board',
          PAD + 6,
          PAD + 6 + Math.max(20, boardW - 12),
          PAD,
          -54,
          roundTo(boardW),
          'GKP širina',
        ),
      ),
    })
  }

  void result
  return views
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
    rows.push(
      `Traka: ${roundTo(effectiveStripWidthCm(p))}×${roundTo(effectiveStripDepthCm(p))} cm`,
    )
  }
  rows.push(
    `Stopa stuba: ${roundTo(effectivePostFootingWidthCm(p))}×${roundTo(effectivePostFootingLengthCm(p))} cm`,
  )
  rows.push(`Ukop stuba: ${roundTo(effectivePostEmbedDepthCm(p))} cm`)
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
    const footW = effectivePostFootingWidthCm(p)
    const embed = effectivePostEmbedDepthCm(p)
    const vol = concreteVolumeM3(p, posts)
    const kit =
      p.mode === 'sliding'
        ? `MP-KLIZ-${Math.round(r1)}`
        : p.mode === 'fence'
          ? `MP-OGR-${Math.round(p.widthCm)}`
          : `MP-KAP-${Math.round(r1)}`
    const headers =
      p.mode === 'sliding'
        ? ['KIT', 'R1 max (m)', 'R2 (m)', 'Visina (m)', 'Traka A×B×C', 'Stopa×ukop', 'Beton (m³)']
        : ['KIT', 'Širina (m)', 'Visina (m)', 'Stubovi', 'Stopa (cm)', 'Ukop (cm)', 'Beton (m³)']
    const active: CatalogRow =
      p.mode === 'sliding'
        ? [
            `${kit} ★`,
            mFromCm(r1),
            mFromCm(r2),
            mFromCm(p.heightCm),
            `${mFromCm(A)}×${mFromCm(B)}×${mFromCm(C)}`,
            `${roundTo(footW)}×${roundTo(embed)}`,
            roundTo(vol, 3).toString(),
          ]
        : [
            `${kit} ★`,
            mFromCm(p.widthCm),
            mFromCm(p.heightCm),
            String(posts),
            String(roundTo(footW)),
            String(roundTo(embed)),
            roundTo(vol, 3).toString(),
          ]
    const rows: CatalogRow[] = [active]
    if (p.mode === 'sliding') {
      for (const openM of [3, 4, 5, 6]) {
        const openCm = openM * 100
        if (Math.abs(openCm - r1) < 15) continue
        const r2m = openM / 3
        const aM = openM * 1.4
        const bM = B / 100
        const cM = C / 100
        const v =
          aM * bM * cM +
          posts * (footW / 100) * (footW / 100) * (embed / 100)
        rows.push([
          `MP-KLIZ-${openCm}`,
          openM.toFixed(2),
          r2m.toFixed(2),
          mFromCm(p.heightCm),
          `${aM.toFixed(2)}×${bM.toFixed(2)}×${cM.toFixed(2)}`,
          `${roundTo(footW)}×${roundTo(embed)}`,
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
          catalogNote(result.summary[0]),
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
          catalogNote(result.summary[0]),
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
        catalogNote(result.summary[0]),
      ],
    ],
    heroCaption: '3D PREGLED — prostorija (katalog)',
  }
}

/** Čitljiva napomena kataloga — bez nečitkih fragmenata. */
function catalogNote(raw: string | undefined): string {
  const t = (raw ?? '')
    .replace(/\(\s*\?\s*\)/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  if (!t) return '—'
  if (t.length <= 64) return t
  const cut = t.slice(0, 61)
  const sp = cut.lastIndexOf(' ')
  return `${(sp > 40 ? cut.slice(0, sp) : cut).trim()}…`
}

function arcPoints(
  cx: number,
  cy: number,
  r: number,
  startDeg: number,
  endDeg: number,
  steps = 14,
): Array<{ x: number; y: number }> {
  const pts: Array<{ x: number; y: number }> = []
  for (let i = 0; i <= steps; i++) {
    const t = startDeg + ((endDeg - startDeg) * i) / steps
    const rad = (t * Math.PI) / 180
    pts.push({ x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) })
  }
  return pts
}

function buildBathroomPlan(state: ProjectState, _result: ModuleResult): PlanView[] {
  const geo = bathroomGeometry(state.bathroom)
  const layout = resolveBathroomLayout(state.bathroom)
  const L = geo.lengthCm
  const W = geo.widthCm
  const ink = INK
  const WALL = 6
  const PAD = 48
  const FILL_WALL = '#9ca3af'
  const FILL_DOOR = '#c4a574'
  const FILL_FIX = '#ffffff'
  const OX = PAD + WALL
  const OY = PAD + WALL
  const outerW = L + WALL * 2
  const outerH = W + WALL * 2

  const doorW = Math.max(60, Math.min(L - 10, geo.doorWidthCm))
  const doorX = Math.max(0, Math.min(L - doorW, geo.doorPosCm))
  const leftStub = doorX
  const rightStub = L - doorX - doorW

  const shapes: PlanShape[] = [
    // Sivi zidovi (CAD) — 4 segmenta s otvorom za vrata
    {
      kind: 'rect',
      id: 'wall-top',
      x: PAD,
      y: PAD,
      w: outerW,
      h: WALL,
      fill: FILL_WALL,
      stroke: ink,
      strokeWidth: 1.1,
    },
    {
      kind: 'rect',
      id: 'wall-left',
      x: PAD,
      y: PAD + WALL,
      w: WALL,
      h: W,
      fill: FILL_WALL,
      stroke: ink,
      strokeWidth: 1.1,
    },
    {
      kind: 'rect',
      id: 'wall-right',
      x: PAD + WALL + L,
      y: PAD + WALL,
      w: WALL,
      h: W,
      fill: FILL_WALL,
      stroke: ink,
      strokeWidth: 1.1,
    },
    {
      kind: 'rect',
      id: 'wall-bot-l',
      x: PAD,
      y: PAD + WALL + W,
      w: WALL + leftStub,
      h: WALL,
      fill: FILL_WALL,
      stroke: ink,
      strokeWidth: 1.1,
    },
    {
      kind: 'rect',
      id: 'wall-bot-r',
      x: OX + doorX + doorW,
      y: PAD + WALL + W,
      w: rightStub + WALL,
      h: WALL,
      fill: FILL_WALL,
      stroke: ink,
      strokeWidth: 1.1,
    },
    // Pod
    {
      kind: 'rect',
      id: 'room',
      x: OX,
      y: OY,
      w: L,
      h: W,
      fill: '#ffffff',
      stroke: ink,
      strokeWidth: 1.2,
      label: 'Kupatilo',
    },
    // Vertikala / instalacijski šaht (desno)
    {
      kind: 'line',
      id: 'stack',
      x1: OX + geo.stackPosCm,
      y1: OY,
      x2: OX + geo.stackPosCm,
      y2: OY + W,
      stroke: ink,
      strokeWidth: 1.2,
      dash: '7 4',
    },
  ]

  const fixtureDims: PlanDimension[] = []
  const wet = layout.fixtures.find((f) => f.id === 'wet')
  const sink = layout.fixtures.find((f) => f.id === 'sink')
  const wc = layout.fixtures.find((f) => f.id === 'wc')
  const washer = layout.fixtures.find((f) => f.id === 'washer')

  for (const f of layout.fixtures) {
    const fx = OX + f.xCm
    const fy = OY + f.yCm
    if (f.id === 'wet') {
      shapes.push({
        kind: 'rect',
        id: 'fx-wet',
        x: fx,
        y: fy,
        w: f.wCm,
        h: f.dCm,
        fill: FILL_FIX,
        stroke: ink,
        strokeWidth: 1.35,
        label: f.label,
      })
      // Unutrašnji obrub kade / tuša
      shapes.push({
        kind: 'rect',
        id: 'fx-wet-inner',
        x: fx + 4,
        y: fy + 4,
        w: Math.max(20, f.wCm - 8),
        h: Math.max(20, f.dCm - 8),
        fill: '#eef2f7',
        stroke: ink,
        strokeWidth: 0.9,
      })
      // Baterija na zadnjem zidu
      shapes.push({
        kind: 'circle',
        id: 'fx-wet-faucet',
        cx: fx + f.wCm / 2,
        cy: fy + 7,
        r: 2.2,
        fill: FILL_FIX,
        stroke: ink,
        strokeWidth: 1,
      })
      shapes.push({
        kind: 'circle',
        id: 'fx-wet-head',
        cx: fx + f.wCm / 2,
        cy: fy + 14,
        r: 3.2,
        fill: FILL_FIX,
        stroke: ink,
        strokeWidth: 1,
      })
      fixtureDims.push(
        dimH('fx-wet-w', fx, fx + f.wCm, OY, -28, roundTo(f.wCm), f.label),
        dimV('fx-wet-d', fy, fy + f.dCm, OX + L, 28, roundTo(f.dCm), 'Kada D'),
      )
    } else if (f.id === 'sink') {
      shapes.push({
        kind: 'rect',
        id: 'fx-sink',
        x: fx,
        y: fy,
        w: f.wCm,
        h: f.dCm,
        fill: FILL_FIX,
        stroke: ink,
        strokeWidth: 1.25,
        label: f.label,
      })
      shapes.push({
        kind: 'rect',
        id: 'fx-sink-bowl',
        x: fx + 6,
        y: fy + 8,
        w: f.wCm - 12,
        h: Math.max(16, f.dCm - 18),
        fill: '#f8fafc',
        stroke: ink,
        strokeWidth: 1,
      })
      shapes.push({
        kind: 'circle',
        id: 'fx-sink-faucet',
        cx: fx + f.wCm / 2,
        cy: fy + 6,
        r: 2,
        fill: FILL_FIX,
        stroke: ink,
        strokeWidth: 1,
      })
    } else if (f.id === 'wc') {
      // Predzid / ugradbeni okvir
      shapes.push({
        kind: 'rect',
        id: 'fx-wc-frame',
        x: fx + f.wCm - 12,
        y: fy,
        w: 12,
        h: f.dCm,
        fill: FILL_POST,
        stroke: ink,
        strokeWidth: 1.1,
      })
      shapes.push({
        kind: 'rect',
        id: 'fx-wc',
        x: fx,
        y: fy + 6,
        w: f.wCm - 10,
        h: f.dCm - 12,
        fill: FILL_FIX,
        stroke: ink,
        strokeWidth: 1.25,
        label: f.label,
      })
      shapes.push({
        kind: 'circle',
        id: 'fx-wc-bowl',
        cx: fx + (f.wCm - 10) / 2,
        cy: fy + f.dCm / 2,
        r: Math.min(11, f.wCm * 0.28),
        fill: '#f8fafc',
        stroke: ink,
        strokeWidth: 1,
      })
    } else if (f.id === 'washer') {
      shapes.push({
        kind: 'rect',
        id: 'fx-washer',
        x: fx,
        y: fy,
        w: f.wCm,
        h: f.dCm,
        fill: FILL_FIX,
        stroke: ink,
        strokeWidth: 1.25,
        label: f.label,
      })
      shapes.push({
        kind: 'circle',
        id: 'fx-washer-drum',
        cx: fx + f.wCm / 2,
        cy: fy + f.dCm / 2,
        r: Math.min(18, f.wCm * 0.32),
        fill: '#f1f5f9',
        stroke: ink,
        strokeWidth: 1,
      })
    } else {
      shapes.push({
        kind: 'rect',
        id: `fx-${f.id}`,
        x: fx,
        y: fy,
        w: f.wCm,
        h: f.dCm,
        fill: FILL_INNER,
        stroke: ink,
        strokeWidth: 1.2,
        label: f.label,
      })
    }
  }

  // Podni sifon / kanalica u sredini prolaza
  if (state.bathroom.drainType === 'floorTrap') {
    const dx = OX + L * 0.42
    const dy = OY + (washer ? washer.yCm + washer.dCm / 2 : W * 0.48)
    shapes.push({
      kind: 'rect',
      id: 'drain',
      x: dx - 8,
      y: dy - 5,
      w: 16,
      h: 10,
      fill: FILL_FIX,
      stroke: ink,
      strokeWidth: 1,
    })
    shapes.push({
      kind: 'circle',
      id: 'drain-a',
      cx: dx - 3,
      cy: dy,
      r: 2.2,
      fill: FILL_FIX,
      stroke: ink,
      strokeWidth: 0.9,
    })
    shapes.push({
      kind: 'circle',
      id: 'drain-b',
      cx: dx + 3,
      cy: dy,
      r: 2.2,
      fill: FILL_FIX,
      stroke: ink,
      strokeWidth: 0.9,
    })
  } else if (wet) {
    shapes.push({
      kind: 'line',
      id: 'drain-channel',
      x1: OX + wet.xCm + 8,
      y1: OY + wet.yCm + wet.dCm - 6,
      x2: OX + wet.xCm + wet.wCm - 8,
      y2: OY + wet.yCm + wet.dCm - 6,
      stroke: ink,
      strokeWidth: 2.2,
    })
  }

  // Vrata: šarka lijevo, krilo + luk (CAD)
  const hingeX = OX + doorX
  const hingeY = OY + W
  const leafOpen = doorW * 0.92
  shapes.push({
    kind: 'rect',
    id: 'door-leaf',
    x: hingeX,
    y: hingeY - leafOpen,
    w: 4.5,
    h: leafOpen,
    fill: FILL_DOOR,
    stroke: ink,
    strokeWidth: 1.1,
  })
  const swing = arcPoints(hingeX, hingeY, doorW, -90, 0, 16)
  for (let i = 0; i < swing.length - 1; i++) {
    shapes.push({
      kind: 'line',
      id: `door-arc-${i}`,
      x1: swing[i].x,
      y1: swing[i].y,
      x2: swing[i + 1].x,
      y2: swing[i + 1].y,
      stroke: ink,
      strokeWidth: 0.85,
      dash: '3 2',
    })
  }
  shapes.push({
    kind: 'line',
    id: 'door-threshold',
    x1: hingeX,
    y1: hingeY,
    x2: hingeX + doorW,
    y2: hingeY,
    stroke: ink,
    strokeWidth: 1.4,
  })

  if (geo.windowWidthCm > 0) {
    const wx = Math.max(5, Math.min(L - geo.windowWidthCm - 5, geo.windowPosCm))
    shapes.push({
      kind: 'rect',
      id: 'window',
      x: OX + wx,
      y: PAD + 1,
      w: geo.windowWidthCm,
      h: WALL - 2,
      fill: '#dbeafe',
      stroke: ink,
      strokeWidth: 1.2,
    })
  }

  if (wc) {
    const clearY1 = Math.max(OY, OY + wc.yCm - 60)
    shapes.push({
      kind: 'line',
      id: 'clear-wc',
      x1: OX + wc.xCm + wc.wCm / 2,
      y1: clearY1,
      x2: OX + wc.xCm + wc.wCm / 2,
      y2: OY + wc.yCm,
      stroke: ink,
      strokeWidth: 0.75,
      dash: '3 2',
      arrow: true,
    })
  }

  const floorPlan: PlanView = {
    id: 'bath-plan',
    title: '1 — Tlocrt kupatila (CAD)',
    contentWidthCm: PAD + outerW + 96,
    contentHeightCm: PAD + outerH + 88,
    shapes,
    dimensions: onlyValidDims(
      dimH('bath-len-outer', PAD, PAD + outerW, PAD, -36, roundTo(outerW), 'Spolja'),
      dimH('bath-len', OX, OX + L, PAD, -58, roundTo(L), 'Unutra'),
      dimV('bath-wid-outer', PAD, PAD + outerH, PAD, -36, roundTo(outerH), 'Spolja'),
      dimV('bath-wid', OY, OY + W, PAD, -58, roundTo(W), 'Unutra'),
      wet && sink
        ? dimV(
            'bath-seg-wet-sink',
            OY,
            OY + sink.yCm + sink.dCm,
            OX + L,
            52,
            roundTo(sink.yCm + sink.dCm),
            'Do umivaonika',
          )
        : false,
      wc
        ? dimV('bath-seg-wc', OY + wc.yCm, OY + W, OX + L, 76, roundTo(W - wc.yCm), 'WC zona')
        : false,
      dimH('bath-door-left', OX, OX + doorX, OY + W, 36, roundTo(Math.max(doorX, WALL)), 'Zid'),
      dimH('bath-door', OX + doorX, OX + doorX + doorW, OY + W, 36, roundTo(doorW), 'Vrata'),
      dimH(
        'bath-door-right',
        OX + doorX + doorW,
        OX + L,
        OY + W,
        36,
        roundTo(rightStub),
        'Zid',
      ),
      dimH('bath-stack', OX, OX + geo.stackPosCm, OY + W, 58, roundTo(geo.stackPosCm), 'Vertikala'),
      ...fixtureDims,
    ),
  }

  const H = geo.heightCm
  const elevShapes: PlanShape[] = [
    {
      kind: 'rect',
      id: 'elev-wall',
      x: PAD,
      y: PAD,
      w: L,
      h: H,
      fill: '#ffffff',
      stroke: ink,
      strokeWidth: 2,
      label: 'Hidro / visine',
    },
    {
      kind: 'rect',
      id: 'wet-zone',
      x: PAD + (wet?.xCm ?? 5),
      y: PAD,
      w: Math.min(L - 8, wet?.wCm ?? (state.bathroom.wetZone === 'bathtub' ? L - 8 : 90)),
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
    contentWidthCm: PAD + L + 64,
    contentHeightCm: PAD + H + 56,
    shapes: elevShapes,
    dimensions: onlyValidDims(
      dimH('elev-len', PAD, PAD + L, PAD, -36, roundTo(L), 'Dužina'),
      dimV('elev-h', PAD, PAD + H, PAD, -36, roundTo(H), 'Visina'),
      dimV('elev-wet', PAD, PAD + layout.wetHeightCm, PAD + L, 36, roundTo(layout.wetHeightCm), 'Hidro H'),
    ),
  }

  // 3 — Šema odvoda i vode (MEP)
  const mepW = 260
  const mepH = 160
  const stackX = 40
  const wetX = 120
  const wcX = 190
  const sinkX = 230
  const mepShapes: PlanShape[] = [
    {
      kind: 'rect',
      id: 'mep-frame',
      x: 0,
      y: 0,
      w: mepW,
      h: mepH,
      fill: '#ffffff',
      stroke: ink,
      strokeWidth: 1.5,
      label: 'Razvod',
    },
    {
      kind: 'rect',
      id: 'mep-stack',
      x: stackX,
      y: 20,
      w: 18,
      h: 120,
      fill: FILL_POST,
      stroke: ink,
      label: 'Vertikala',
    },
    {
      kind: 'line',
      id: 'mep-pvc110',
      x1: stackX + 18,
      y1: 110,
      x2: wcX,
      y2: 110,
      stroke: ink,
      strokeWidth: 2.2,
    },
    {
      kind: 'line',
      id: 'mep-pvc50',
      x1: stackX + 18,
      y1: 70,
      x2: wetX,
      y2: 70,
      stroke: ink,
      strokeWidth: 1.4,
      dash: '4 2',
    },
    {
      kind: 'line',
      id: 'mep-ppr',
      x1: stackX + 18,
      y1: 40,
      x2: sinkX,
      y2: 40,
      stroke: ink,
      strokeWidth: 1.2,
      dash: '2 2',
    },
    {
      kind: 'rect',
      id: 'mep-wc',
      x: wcX,
      y: 98,
      w: 28,
      h: 24,
      fill: FILL_INNER,
      stroke: ink,
      label: 'WC Ø110',
    },
    {
      kind: 'rect',
      id: 'mep-wet',
      x: wetX,
      y: 58,
      w: 36,
      h: 24,
      fill: FILL_SLAT,
      stroke: ink,
      label: geo.drainType === 'channel' ? 'Kanalica Ø50' : 'Sifon Ø50',
    },
    {
      kind: 'rect',
      id: 'mep-sink',
      x: sinkX,
      y: 28,
      w: 22,
      h: 22,
      fill: FILL_INNER,
      stroke: ink,
      label: 'Voda Ø20/25',
    },
    {
      kind: 'text',
      id: 'mep-fall',
      x: (stackX + 18 + wcX) / 2,
      y: 124,
      text: `Pad ≈ ${layout.fallCmPerM} cm/m`,
      size: 10,
      anchor: 'middle',
    },
  ]

  const mep: PlanView = {
    id: 'bath-mep',
    title: '3 — Šema odvoda i vode',
    contentWidthCm: mepW,
    contentHeightCm: mepH,
    shapes: mepShapes,
    dimensions: onlyValidDims(
      dimH(
        'mep-wc-run',
        stackX + 18,
        wcX,
        110,
        -28,
        roundTo(Math.max(20, layout.wcToStackM * 100)),
        'WC→vertikala',
      ),
      dimH('mep-wet-run', stackX + 18, wetX, 70, 28, roundTo(wetX - stackX - 18), 'Tuš→vertikala'),
      dimV('mep-stack-h', 20, 140, stackX, -28, 120, 'Vertikala'),
    ),
  }

  return [floorPlan, elevation, mep]
}

/** Polukrug (EU utičnica) — otvor prema unutra prostorije. */
function elecSemiCircle(
  id: string,
  cx: number,
  cy: number,
  r: number,
  wall: ElecWall,
  ink: string,
  strokeWidth = 1.25,
): PlanShape {
  const pts: Array<{ x: number; y: number }> = []
  // wall = strana na kojoj sjedi simbol; luk ide u prostoriju
  let a0 = 0
  let a1 = Math.PI
  if (wall === 's') {
    a0 = Math.PI
    a1 = 2 * Math.PI // luk prema gore (unutra)
  } else if (wall === 'n') {
    a0 = 0
    a1 = Math.PI // luk prema dolje
  } else if (wall === 'w') {
    a0 = -Math.PI / 2
    a1 = Math.PI / 2 // luk desno
  } else {
    a0 = Math.PI / 2
    a1 = (3 * Math.PI) / 2 // luk lijevo
  }
  const steps = 12
  for (let i = 0; i <= steps; i++) {
    const a = a0 + ((a1 - a0) * i) / steps
    pts.push({ x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) })
  }
  return { kind: 'poly', id, points: pts, fill: 'none', stroke: ink, strokeWidth }
}

function elecSymLight(id: string, cx: number, cy: number, no: number, ink: string): PlanShape[] {
  const r = 8
  return [
    { kind: 'circle', id: `${id}-c`, cx, cy, r, fill: '#ffffff', stroke: ink, strokeWidth: 1.35 },
    {
      kind: 'line',
      id: `${id}-x1`,
      x1: cx - r * 0.62,
      y1: cy - r * 0.62,
      x2: cx + r * 0.62,
      y2: cy + r * 0.62,
      stroke: ink,
      strokeWidth: 1.25,
    },
    {
      kind: 'line',
      id: `${id}-x2`,
      x1: cx - r * 0.62,
      y1: cy + r * 0.62,
      x2: cx + r * 0.62,
      y2: cy - r * 0.62,
      stroke: ink,
      strokeWidth: 1.25,
    },
    { kind: 'text', id: `${id}-n`, x: cx, y: cy + r + 11, text: String(no), size: 10, anchor: 'middle' },
  ]
}

function elecSymSocket(
  id: string,
  x: number,
  y: number,
  wall: ElecWall,
  no: number,
  ink: string,
  multi = false,
  ip44 = false,
): PlanShape[] {
  const r = 6.5
  const shapes: PlanShape[] = []
  const count = multi ? 3 : 1
  for (let i = 0; i < count; i++) {
    let cx = x
    let cy = y
    if (wall === 'n' || wall === 's') cx = x + i * 15
    else cy = y + i * 15
    const sid = `${id}-${i}`
    shapes.push(elecSemiCircle(`${sid}-arc`, cx, cy, r, wall, ink, ip44 ? 1.55 : 1.25))
    // Osnova (prečnik) uz zid
    if (wall === 's') {
      shapes.push(
        { kind: 'line', id: `${sid}-base`, x1: cx - r, y1: cy, x2: cx + r, y2: cy, stroke: ink, strokeWidth: 1.2 },
        { kind: 'line', id: `${sid}-p1`, x1: cx - 2.2, y1: cy, x2: cx - 2.2, y2: cy - 4.5, stroke: ink, strokeWidth: 1.2 },
        { kind: 'line', id: `${sid}-p2`, x1: cx + 2.2, y1: cy, x2: cx + 2.2, y2: cy - 4.5, stroke: ink, strokeWidth: 1.2 },
      )
    } else if (wall === 'n') {
      shapes.push(
        { kind: 'line', id: `${sid}-base`, x1: cx - r, y1: cy, x2: cx + r, y2: cy, stroke: ink, strokeWidth: 1.2 },
        { kind: 'line', id: `${sid}-p1`, x1: cx - 2.2, y1: cy, x2: cx - 2.2, y2: cy + 4.5, stroke: ink, strokeWidth: 1.2 },
        { kind: 'line', id: `${sid}-p2`, x1: cx + 2.2, y1: cy, x2: cx + 2.2, y2: cy + 4.5, stroke: ink, strokeWidth: 1.2 },
      )
    } else if (wall === 'w') {
      shapes.push(
        { kind: 'line', id: `${sid}-base`, x1: cx, y1: cy - r, x2: cx, y2: cy + r, stroke: ink, strokeWidth: 1.2 },
        { kind: 'line', id: `${sid}-p1`, x1: cx, y1: cy - 2.2, x2: cx + 4.5, y2: cy - 2.2, stroke: ink, strokeWidth: 1.2 },
        { kind: 'line', id: `${sid}-p2`, x1: cx, y1: cy + 2.2, x2: cx + 4.5, y2: cy + 2.2, stroke: ink, strokeWidth: 1.2 },
      )
    } else {
      shapes.push(
        { kind: 'line', id: `${sid}-base`, x1: cx, y1: cy - r, x2: cx, y2: cy + r, stroke: ink, strokeWidth: 1.2 },
        { kind: 'line', id: `${sid}-p1`, x1: cx, y1: cy - 2.2, x2: cx - 4.5, y2: cy - 2.2, stroke: ink, strokeWidth: 1.2 },
        { kind: 'line', id: `${sid}-p2`, x1: cx, y1: cy + 2.2, x2: cx - 4.5, y2: cy + 2.2, stroke: ink, strokeWidth: 1.2 },
      )
    }
  }
  const nx = wall === 'e' || wall === 'w' ? x + (wall === 'w' ? 14 : -14) : x + ((count - 1) * 15) / 2
  const ny = wall === 'n' ? y - 12 : wall === 's' ? y + 14 : y + 14
  shapes.push({ kind: 'text', id: `${id}-n`, x: nx, y: ny, text: String(no), size: 10, anchor: 'middle' })
  return shapes
}

function elecSymSwitch(
  id: string,
  x: number,
  y: number,
  wall: ElecWall,
  no: number,
  ink: string,
  series = false,
): PlanShape[] {
  const shapes: PlanShape[] = []
  const drawOne = (ox: number, oy: number, sid: string) => {
    let x2 = ox
    let y2 = oy
    if (wall === 's') {
      x2 = ox + 12
      y2 = oy - 15
    } else if (wall === 'n') {
      x2 = ox + 12
      y2 = oy + 15
    } else if (wall === 'w') {
      x2 = ox + 15
      y2 = oy - 12
    } else {
      x2 = ox - 15
      y2 = oy - 12
    }
    shapes.push({
      kind: 'line',
      id: `${sid}-stem`,
      x1: ox,
      y1: oy,
      x2,
      y2,
      stroke: ink,
      strokeWidth: 1.3,
    })
    shapes.push({
      kind: 'line',
      id: `${sid}-hook`,
      x1: x2,
      y1: y2,
      x2: x2 + (wall === 'e' ? -5 : 5),
      y2: y2 + (wall === 'n' ? 5 : -5),
      stroke: ink,
      strokeWidth: 1.3,
    })
  }
  drawOne(x, y, `${id}-a`)
  if (series) {
    drawOne(
      x + (wall === 'n' || wall === 's' ? 7 : 0),
      y + (wall === 'e' || wall === 'w' ? 7 : 0),
      `${id}-b`,
    )
  }
  // Broj u kružiću (kao na CAD primjeru)
  const nx = x + (wall === 'w' ? 22 : wall === 'e' ? -18 : 8)
  const ny = y + (wall === 'n' ? 20 : wall === 's' ? -14 : 2)
  shapes.push({
    kind: 'circle',
    id: `${id}-nc`,
    cx: nx,
    cy: ny,
    r: 6.5,
    fill: '#ffffff',
    stroke: ink,
    strokeWidth: 1,
  })
  shapes.push({ kind: 'text', id: `${id}-n`, x: nx, y: ny + 3.5, text: String(no), size: 9, anchor: 'middle' })
  return shapes
}

function elecSymPanel(id: string, x: number, y: number, _label: string, ink: string): PlanShape[] {
  return [
    {
      kind: 'rect',
      id,
      x: x - 12,
      y: y - 16,
      w: 24,
      h: 32,
      fill: '#111111',
      stroke: ink,
      strokeWidth: 1.1,
    },
    { kind: 'text', id: `${id}-t`, x: x + 18, y: y + 4, text: 'GRO', size: 12, anchor: 'start' },
  ]
}

function elecSymDedicated(id: string, x: number, y: number, no: number, ink: string): PlanShape[] {
  const s = 11
  return [
    {
      kind: 'rect',
      id: `${id}-box`,
      x: x - s / 2,
      y: y - s / 2,
      w: s,
      h: s,
      fill: '#ffffff',
      stroke: ink,
      strokeWidth: 1.35,
    },
    // Uzemljenje
    { kind: 'line', id: `${id}-g0`, x1: x, y1: y - 4, x2: x, y2: y + 2, stroke: ink, strokeWidth: 1.1 },
    { kind: 'line', id: `${id}-g1`, x1: x - 3.5, y1: y + 2, x2: x + 3.5, y2: y + 2, stroke: ink, strokeWidth: 1.1 },
    { kind: 'line', id: `${id}-g2`, x1: x - 2.2, y1: y + 4, x2: x + 2.2, y2: y + 4, stroke: ink, strokeWidth: 1 },
    { kind: 'line', id: `${id}-g3`, x1: x - 1, y1: y + 6, x2: x + 1, y2: y + 6, stroke: ink, strokeWidth: 1 },
    { kind: 'text', id: `${id}-n`, x, y: y + 16, text: String(no), size: 10, anchor: 'middle' },
  ]
}

function pushElecDevice(shapes: PlanShape[], d: ElecDevice, ox: number, oy: number, ink: string) {
  const x = ox + d.xCm
  const y = oy + d.yCm
  const wall = d.wall ?? 's'
  if (d.kind === 'light') shapes.push(...elecSymLight(d.id, x, y, d.catalogNo, ink))
  else if (d.kind === 'socket') shapes.push(...elecSymSocket(d.id, x, y, wall, d.catalogNo, ink))
  else if (d.kind === 'socketMulti') shapes.push(...elecSymSocket(d.id, x, y, wall, d.catalogNo, ink, true))
  else if (d.kind === 'socketIp44') shapes.push(...elecSymSocket(d.id, x, y, wall, d.catalogNo, ink, false, true))
  else if (d.kind === 'switch') shapes.push(...elecSymSwitch(d.id, x, y, wall, d.catalogNo, ink))
  else if (d.kind === 'switchSeries') shapes.push(...elecSymSwitch(d.id, x, y, wall, d.catalogNo, ink, true))
  else if (d.kind === 'panel') shapes.push(...elecSymPanel(d.id, x, y, d.label, ink))
  else if (d.kind === 'dedicated') shapes.push(...elecSymDedicated(d.id, x, y, d.catalogNo, ink))
}

function buildElectricalPlan(state: ProjectState, _result: ModuleResult): PlanView[] {
  const geo = electricalGeometry(state.electrical)
  const plan = resolveElectricalCircuits(state.electrical)
  const layout = resolveElectricalFloorLayout(state.electrical)
  const wallW = Math.max(280, geo.wallWidthM * 100)
  const wallH = geo.wallHeightM * 100
  const ink = INK
  const PAD = 40
  const WT = layout.wallCm
  const OX = PAD + WT
  const OY = PAD + WT
  const innerW = layout.outerWCm - WT * 2
  const innerH = layout.outerHCm - WT * 2

  const floorShapes: PlanShape[] = [
    // Dvostruki zid (kao CAD nacrti)
    {
      kind: 'rect',
      id: 'elec-outer',
      x: PAD,
      y: PAD,
      w: layout.outerWCm,
      h: layout.outerHCm,
      fill: '#ffffff',
      stroke: ink,
      strokeWidth: 2.4,
    },
    {
      kind: 'rect',
      id: 'elec-inner',
      x: OX,
      y: OY,
      w: innerW,
      h: innerH,
      fill: '#ffffff',
      stroke: ink,
      strokeWidth: 1.35,
    },
  ]

  // Pregradni zidovi — dvostruka linija
  for (const p of layout.partitions) {
    const dx = p.x2 - p.x1
    const dy = p.y2 - p.y1
    const len = Math.hypot(dx, dy) || 1
    const nx = (-dy / len) * 2.2
    const ny = (dx / len) * 2.2
    floorShapes.push(
      {
        kind: 'line',
        id: `${p.id}-a`,
        x1: OX + p.x1 + nx,
        y1: OY + p.y1 + ny,
        x2: OX + p.x2 + nx,
        y2: OY + p.y2 + ny,
        stroke: ink,
        strokeWidth: 1.5,
      },
      {
        kind: 'line',
        id: `${p.id}-b`,
        x1: OX + p.x1 - nx,
        y1: OY + p.y1 - ny,
        x2: OX + p.x2 - nx,
        y2: OY + p.y2 - ny,
        stroke: ink,
        strokeWidth: 1.5,
      },
    )
  }

  const seenLabels = new Set<string>()
  for (const r of layout.rooms) {
    if (!r.label || seenLabels.has(r.label)) continue
    seenLabels.add(r.label)
    floorShapes.push({
      kind: 'text',
      id: `room-label-${r.id}`,
      x: OX + r.xCm + r.wCm / 2,
      y: OY + r.yCm + r.hCm / 2,
      text: r.label,
      size: 12,
      anchor: 'middle',
    })
  }

  // Vrata (luk) i prozori (tri linije u debljini zida)
  for (const op of layout.openings) {
    const x = OX + op.xCm
    const y = OY + op.yCm
    if (op.kind === 'window') {
      if (op.wall === 'n' || op.wall === 's') {
        const wy = op.wall === 'n' ? PAD + WT / 2 : PAD + layout.outerHCm - WT / 2
        for (let k = -1; k <= 1; k++) {
          floorShapes.push({
            kind: 'line',
            id: `${op.id}-l${k}`,
            x1: x,
            y1: wy + k * 2.2,
            x2: x + op.wCm,
            y2: wy + k * 2.2,
            stroke: ink,
            strokeWidth: 1.05,
          })
        }
      } else {
        const wx = op.wall === 'w' ? PAD + WT / 2 : PAD + layout.outerWCm - WT / 2
        for (let k = -1; k <= 1; k++) {
          floorShapes.push({
            kind: 'line',
            id: `${op.id}-l${k}`,
            x1: wx + k * 2.2,
            y1: y,
            x2: wx + k * 2.2,
            y2: y + op.wCm,
            stroke: ink,
            strokeWidth: 1.05,
          })
        }
      }
      continue
    }
    if (op.wall === 's') {
      floorShapes.push({
        kind: 'line',
        id: `${op.id}-th`,
        x1: x,
        y1: y,
        x2: x + op.wCm,
        y2: y,
        stroke: ink,
        strokeWidth: 1.5,
      })
      const swing = arcPoints(x, y, op.wCm, -90, 0, 14)
      for (let i = 0; i < swing.length - 1; i++) {
        floorShapes.push({
          kind: 'line',
          id: `${op.id}-arc-${i}`,
          x1: swing[i].x,
          y1: swing[i].y,
          x2: swing[i + 1].x,
          y2: swing[i + 1].y,
          stroke: ink,
          strokeWidth: 0.9,
        })
      }
      floorShapes.push({
        kind: 'line',
        id: `${op.id}-leaf`,
        x1: x,
        y1: y,
        x2: x,
        y2: y - op.wCm,
        stroke: ink,
        strokeWidth: 1.6,
      })
    } else if (op.wall === 'e' || op.wall === 'w') {
      floorShapes.push({
        kind: 'line',
        id: `${op.id}-th`,
        x1: x,
        y1: y,
        x2: x,
        y2: y + op.wCm,
        stroke: ink,
        strokeWidth: 1.5,
      })
      const dir = op.wall === 'e' ? -1 : 1
      floorShapes.push({
        kind: 'line',
        id: `${op.id}-leaf`,
        x1: x,
        y1: y,
        x2: x + dir * op.wCm * 0.85,
        y2: y,
        stroke: ink,
        strokeWidth: 1.6,
      })
      const swing = arcPoints(x, y, op.wCm * 0.85, op.wall === 'e' ? 180 : 0, op.wall === 'e' ? 90 : -90, 12)
      for (let i = 0; i < swing.length - 1; i++) {
        floorShapes.push({
          kind: 'line',
          id: `${op.id}-arc-${i}`,
          x1: swing[i].x,
          y1: swing[i].y,
          x2: swing[i + 1].x,
          y2: swing[i + 1].y,
          stroke: ink,
          strokeWidth: 0.9,
        })
      }
    }
  }

  for (const d of layout.devices) {
    pushElecDevice(floorShapes, d, OX, OY, ink)
  }

  // Bez kota na tlocrtu — kao tehnički CAD primjer (samo tačke + prostorije)
  const floorPlan: PlanView = {
    id: 'elec-plan',
    title: '1 — Tlocrt elektroinstalacije (CAD)',
    contentWidthCm: PAD + layout.outerWCm + 48,
    contentHeightCm: PAD + layout.outerHCm + 36,
    shapes: floorShapes,
    dimensions: onlyValidDims(
      dimH('elec-plan-l', PAD, PAD + layout.outerWCm, PAD, -28, roundTo(layout.outerWCm), 'Gabarit'),
    ),
  }

  // 2 — Zid s visinama (CAD simboli)
  const shapes: PlanShape[] = [
    {
      kind: 'rect',
      id: 'wall',
      x: PAD,
      y: PAD,
      w: wallW,
      h: wallH,
      fill: '#ffffff',
      stroke: ink,
      strokeWidth: 2,
      label: `Zid · ${state.electrical.scope}`,
    },
  ]

  shapes.push(...elecSymPanel('panel', PAD + 30, PAD + wallH - 70, `GRO ${plan.panelModules}`, ink))

  const sockN = Math.min(8, Math.max(1, geo.socketsNormal))
  for (let i = 0; i < sockN; i++) {
    const x = PAD + 70 + i * Math.max(28, (wallW - 100) / sockN)
    shapes.push(...elecSymSocket(`sock-${i}`, x, PAD + geo.socketHeightCm, 's', i + 1, ink))
  }

  const ipN = Math.min(4, Math.max(0, geo.socketsIp44))
  for (let i = 0; i < ipN; i++) {
    const x = PAD + 80 + i * 40
    shapes.push(...elecSymSocket(`ip44-${i}`, x, PAD + geo.counterHeightCm, 's', 20 + i, ink, false, true))
  }

  const swN = Math.min(4, Math.max(1, geo.switches))
  for (let i = 0; i < swN; i++) {
    const x = PAD + 50 + i * 40
    shapes.push(...elecSymSwitch(`sw-${i}`, x, PAD + geo.switchHeightCm, 's', 30 + i, ink, i < state.electrical.switchesSeries))
  }

  // Plafon — rasvjeta
  const lightN = Math.min(5, Math.max(1, geo.lights))
  for (let i = 0; i < lightN; i++) {
    const x = PAD + wallW * (0.25 + i * 0.15)
    shapes.push(...elecSymLight(`elev-light-${i}`, x, PAD + wallH - 18, 40 + i, ink))
  }

  const elev: PlanView = {
    id: 'elec-elev',
    title: '2 — Razvod po zidu (visine)',
    contentWidthCm: PAD + wallW + 72,
    contentHeightCm: PAD + wallH + 56,
    shapes,
    dimensions: onlyValidDims(
      dimH('elec-w', PAD, PAD + wallW, PAD, -36, roundTo(wallW), 'Širina zida'),
      dimV('elec-h', PAD, PAD + wallH, PAD, -36, roundTo(wallH), 'Visina'),
      dimV('elec-sock', PAD, PAD + geo.socketHeightCm, PAD + wallW, 36, roundTo(geo.socketHeightCm), 'Utičnica'),
      dimV('elec-sw', PAD, PAD + geo.switchHeightCm, PAD + wallW, 54, roundTo(geo.switchHeightCm), 'Prekidač'),
      dimV(
        'elec-ip44',
        PAD,
        PAD + geo.counterHeightCm,
        PAD + wallW,
        72,
        roundTo(geo.counterHeightCm),
        'IP44 / radna',
      ),
    ),
  }

  // 3 — Legenda brojeva + krugovi
  const legendRows = layout.devices.length
  const circH = Math.max(120, legendRows * 16 + plan.circuits.length * 22 + 50)
  const circShapes: PlanShape[] = [
    {
      kind: 'rect',
      id: 'circ-frame',
      x: 0,
      y: 0,
      w: 320,
      h: circH,
      fill: '#ffffff',
      stroke: ink,
      strokeWidth: 1.5,
    },
    { kind: 'text', id: 'circ-title', x: 12, y: 16, text: 'LEGENDA TAČAKA', size: 11, anchor: 'start' },
  ]
  layout.devices.slice(0, 24).forEach((d, i) => {
    const y = 32 + i * 15
    circShapes.push({
      kind: 'text',
      id: `leg-${d.id}`,
      x: 12,
      y,
      text: `${d.catalogNo}  ·  ${d.label}${d.kind === 'panel' ? '' : ` (${d.kind})`}`,
      size: 9,
      anchor: 'start',
    })
  })
  const circStart = 40 + Math.min(24, layout.devices.length) * 15
  circShapes.push({
    kind: 'text',
    id: 'circ-title-2',
    x: 12,
    y: circStart,
    text: 'KRUGOVI',
    size: 11,
    anchor: 'start',
  })
  plan.circuits.forEach((c, i) => {
    circShapes.push({
      kind: 'rect',
      id: `circ-${c.id}`,
      x: 10,
      y: circStart + 10 + i * 22,
      w: 300,
      h: 18,
      fill: FILL_INNER,
      stroke: ink,
      strokeWidth: 1,
      label: `${c.label} · ${c.breaker} · ${c.cable}`,
    })
  })

  const circView: PlanView = {
    id: 'elec-circuits',
    title: '3 — Legenda i krugovi',
    contentWidthCm: 320,
    contentHeightCm: circH,
    shapes: circShapes,
    dimensions: onlyValidDims(
      dimH('circ-w', 0, 320, 0, -28, 320, 'Širina sheme'),
      dimV('circ-h', 0, circH, 0, -28, roundTo(circH), 'Visina sheme'),
    ),
  }

  return [floorPlan, elev, circView]
}

export function buildProjectPlan(state: ProjectState, result: ModuleResult): ProjectPlan {
  const aiPlan = sanitizeDrawingPlan(state.drawingPlan)
  const useAiDrawing = drawingPlanHasContent(aiPlan)

  let views: PlanView[]
  if (useAiDrawing && aiPlan) {
    // AI je glavni crtač — drawingPlan je aktivan nacrt nakon Primijeni
    views = drawingPlanToPlanViews(aiPlan)
  } else {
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
  }

  const paramNotes =
    state.moduleId === 'gateFence' ? buildGateParamRows(state) : result.summary.slice(0, 6)
  const catalog = buildCatalogData(state, result)
  // Overlays uvijek (i uz AI drawingPlan) — Primijeni trase/oznake se vide odmah
  const viewsWithOverlays = applyOverlaysToViews(views, state.planOverlays)

  const aiNotes = useAiDrawing
    ? [
        `AI nacrt: ${aiPlan!.title}`,
        ...(aiPlan!.notes ?? []).slice(0, 4),
      ]
    : []

  return sanitizeProjectPlan({
    projectName: state.name,
    moduleId: state.moduleId,
    moduleLabel: moduleLabel(state.moduleId),
    generatedAt: state.updatedAt,
    summary: [
      ...aiNotes,
      ...paramNotes,
      ...result.summary.filter((s) => !paramNotes.includes(s) && !aiNotes.includes(s)),
    ],
    materials: result.materials,
    cutList: result.cutList,
    views: viewsWithOverlays,
    scaleNote: useAiDrawing
      ? 'AI drawingPlan · kote u cm · fit-to-box · matematika lokalno (SSOT)'
      : 'kote u cm · tehnički katalog / inženjerski nacrt · SSOT parametri',
    catalogHeaders: catalog.headers,
    catalogRows: catalog.rows,
    heroCaption: useAiDrawing
      ? `AI NACRT — ${aiPlan!.title}`
      : catalog.heroCaption,
  })
}
