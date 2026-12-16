/**
 * CAD nacrt pečenjare iz šamotnih opeka — prednji · bočni prerez · tlocrt · detalj opeklaganja.
 * SSOT dimenzije iz resolveFireplaceLayout (kao tehnički list).
 */
import { roundTo } from '../calculators'
import type { FireplaceLayout } from '../calculators/fireplace'
import type { PlanDimension, PlanShape, PlanView } from './types'

const INK = '#111111'
const FILL_STEEL = '#ffffff'
const FILL_POST = '#f0f0f0'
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

function onlyValidDims(
  ...items: Array<PlanDimension | false | null | undefined>
): PlanDimension[] {
  return items.filter(
    (d): d is PlanDimension => !!d && Number.isFinite(d.valueCm) && d.valueCm > 0,
  )
}

export function buildPecenjaraPlan(layout: FireplaceLayout): PlanView[] {
  const W = layout.bodyWidthCm
  const D = layout.bodyDepthCm
  const fw = layout.fireboxWidthCm
  const fh = layout.fireboxHeightCm
  const fd = layout.fireboxDepthCm
  const baseH = layout.baseHeightCm
  const hoodH = layout.hoodHeightCm
  const chimH = layout.chimneyHeightCm
  const chimW = layout.chimneyOuterCm
  const chimIn = layout.chimneyInnerCm
  const wall = layout.wallThicknessCm
  const cham = layout.chamotteThicknessCm
  const slabT = layout.includeSlab ? layout.slabThicknessCm : 0
  const slabL = layout.includeSlab ? layout.slabLengthCm : W
  const ink = INK
  const LEFT = 100
  const PAD = 36

  // —— 1 Prednji izgled ——
  const bodyX = LEFT
  const y0 = slabT
  const ashW = layout.ashDrawerWCm
  const ashH = layout.ashDrawerHCm
  const pizzaW = layout.pizzaWCm
  const pizzaH = layout.pizzaHCm
  const woodW = layout.woodWCm
  const woodH = layout.woodHCm
  const ventW = layout.ventWCm
  const ventH = layout.ventHCm

  const fireY = y0 + baseH
  const fireX = bodyX + (W - fw) / 2
  const hoodY = fireY + fh + 20
  const chimY = hoodY + hoodH
  const totalH = chimY + chimH * 0.55 + 40

  const frontShapes: PlanShape[] = []
  if (layout.includeSlab) {
    frontShapes.push({
      kind: 'rect',
      id: 'slab',
      x: bodyX - 10,
      y: 0,
      w: W + 20,
      h: slabT,
      fill: FILL_POST,
      stroke: ink,
      strokeWidth: 1.4,
      hatch: 'concrete',
      label: 'Betonsko postolje',
    })
  }
  // Tijelo
  frontShapes.push({
    kind: 'rect',
    id: 'body',
    x: bodyX,
    y: y0,
    w: W,
    h: baseH + fh + 20,
    fill: FILL_STEEL,
    stroke: ink,
    strokeWidth: 1.5,
    hatch: 'concrete',
  })
  // Predal pepeo (lijevo dolje)
  frontShapes.push({
    kind: 'rect',
    id: 'ash',
    x: bodyX + 20,
    y: y0 + 8,
    w: ashW,
    h: ashH,
    fill: '#ffffff',
    stroke: ink,
    strokeWidth: 1.3,
    label: 'PREDAL PEPEL',
  })
  // Pizza iznad pepela
  frontShapes.push({
    kind: 'rect',
    id: 'pizza',
    x: bodyX + 30,
    y: y0 + ashH + 18,
    w: pizzaW,
    h: pizzaH,
    fill: '#ffffff',
    stroke: ink,
    strokeWidth: 1.3,
    label: 'PIZZA',
  })
  // Prostor za drva (desno)
  frontShapes.push({
    kind: 'rect',
    id: 'wood',
    x: bodyX + W - woodW - 20,
    y: y0 + 10,
    w: woodW,
    h: woodH,
    fill: '#ffffff',
    stroke: ink,
    strokeWidth: 1.3,
    label: 'PROSTOR ZA DRVA',
  })
  // Zračnik
  frontShapes.push({
    kind: 'rect',
    id: 'vent',
    x: bodyX + 28,
    y: y0 + ashH + 2,
    w: ventW,
    h: ventH,
    fill: FILL_SLAT,
    stroke: ink,
    strokeWidth: 1.1,
    label: 'ZRAČNIK',
  })
  // Ložište + dvižna vrata
  frontShapes.push({
    kind: 'rect',
    id: 'firebox',
    x: fireX,
    y: fireY,
    w: fw,
    h: fh,
    fill: '#ffffff',
    stroke: ink,
    strokeWidth: 1.7,
    label: 'DVIŽNA VRATA',
  })
  frontShapes.push({
    kind: 'rect',
    id: 'chamotte',
    x: fireX + cham,
    y: fireY + cham,
    w: Math.max(20, fw - cham * 2),
    h: Math.max(20, fh - cham * 2),
    fill: FILL_SLAT,
    stroke: ink,
    strokeWidth: 1,
    label: `ŠAMOT ${roundTo(cham)} cm`,
  })
  // Napa
  frontShapes.push({
    kind: 'poly',
    id: 'hood',
    points: [
      { x: bodyX + W * 0.08, y: hoodY },
      { x: bodyX + W * 0.92, y: hoodY },
      { x: bodyX + (W + chimW) / 2, y: hoodY + hoodH },
      { x: bodyX + (W - chimW) / 2, y: hoodY + hoodH },
    ],
    fill: FILL_POST,
    stroke: ink,
    strokeWidth: 1.3,
  })
  // Dimnjak
  frontShapes.push({
    kind: 'rect',
    id: 'chimney',
    x: bodyX + (W - chimW) / 2,
    y: chimY,
    w: chimW,
    h: chimH * 0.55,
    fill: FILL_STEEL,
    stroke: ink,
    strokeWidth: 1.4,
  })
  frontShapes.push({
    kind: 'text',
    id: 'chim-label',
    x: bodyX + W / 2,
    y: chimY + chimH * 0.28,
    text: `DIMNIK ${roundTo(chimIn)}×${roundTo(chimIn + 1)}`,
    size: 10,
    anchor: 'middle',
  })

  const front: PlanView = {
    id: 'front',
    title: '1 — Sprednji pogled (pečenjara)',
    contentWidthCm: LEFT + W + 70,
    contentHeightCm: totalH,
    shapes: frontShapes,
    dimensions: onlyValidDims(
      dimH('w-body', bodyX, bodyX + W, 0, -36, W, 'Širina'),
      dimH('w-fb', fireX, fireX + fw, 0, -54, fw, 'Otvor'),
      dimV('h-base', y0, y0 + baseH, bodyX, -40, baseH, 'Baza'),
      dimV('h-fb', fireY, fireY + fh, bodyX, -58, fh, 'Ložište H'),
      dimV('h-hood', hoodY, hoodY + hoodH, bodyX + W, 36, hoodH, 'Napa'),
      dimV('h-chim', chimY, chimY + chimH * 0.55, bodyX + W, 54, roundTo(chimH * 0.55), 'Dimnjak'),
      dimH('ash-w', bodyX + 20, bodyX + 20 + ashW, y0, 28, ashW, 'Pepeo'),
      dimH('wood-w', bodyX + W - woodW - 20, bodyX + W - 20, y0, 28, woodW, 'Drva'),
    ),
  }

  // —— 2 Bočni prerez ——
  const sx = LEFT
  const sideShapes: PlanShape[] = []
  if (layout.includeSlab) {
    sideShapes.push({
      kind: 'rect',
      id: 'side-slab',
      x: sx - 8,
      y: 0,
      w: D + 16,
      h: slabT,
      fill: FILL_POST,
      stroke: ink,
      hatch: 'concrete',
      label: 'BETONSKO POSTOLJE',
    })
  }
  sideShapes.push({
    kind: 'rect',
    id: 'side-body',
    x: sx,
    y: y0,
    w: D,
    h: baseH + fh + 20,
    fill: FILL_STEEL,
    stroke: ink,
    hatch: 'concrete',
  })
  // Ložište dubina
  sideShapes.push({
    kind: 'rect',
    id: 'side-fb',
    x: sx + D - fd,
    y: fireY,
    w: fd,
    h: fh,
    fill: '#ffffff',
    stroke: ink,
    strokeWidth: 1.5,
  })
  sideShapes.push({
    kind: 'rect',
    id: 'side-cham',
    x: sx + D - fd + cham,
    y: fireY + cham,
    w: Math.max(20, fd - cham * 2),
    h: Math.max(20, fh - cham * 2),
    fill: FILL_SLAT,
    stroke: ink,
    label: 'ŠAMOTNA OBLOGA',
  })
  // Pizza luk (bočno)
  sideShapes.push({
    kind: 'rect',
    id: 'side-pizza',
    x: sx + 12,
    y: y0 + ashH + 12,
    w: Math.min(50, D * 0.35),
    h: 32,
    fill: '#ffffff',
    stroke: ink,
    label: 'PIZZA',
  })
  // Damper
  sideShapes.push({
    kind: 'line',
    id: 'damper',
    x1: sx + D * 0.35,
    y1: hoodY + 8,
    x2: sx + D * 0.65,
    y2: hoodY + hoodH - 8,
    stroke: ink,
    strokeWidth: 2.2,
  })
  sideShapes.push({
    kind: 'text',
    id: 'damper-t',
    x: sx + D * 0.5,
    y: hoodY + hoodH / 2,
    text: 'DAMPER',
    size: 9,
    anchor: 'middle',
  })
  // Napa + dimnjak
  sideShapes.push({
    kind: 'poly',
    id: 'side-hood',
    points: [
      { x: sx + 8, y: hoodY },
      { x: sx + D - 8, y: hoodY },
      { x: sx + (D + chimW) / 2, y: hoodY + hoodH },
      { x: sx + (D - chimW) / 2, y: hoodY + hoodH },
    ],
    fill: FILL_POST,
    stroke: ink,
  })
  sideShapes.push({
    kind: 'rect',
    id: 'side-chim',
    x: sx + (D - chimW) / 2,
    y: chimY,
    w: chimW,
    h: chimH * 0.55,
    fill: FILL_STEEL,
    stroke: ink,
  })
  sideShapes.push({
    kind: 'text',
    id: 'side-vent-t',
    x: sx + 20,
    y: y0 + 20,
    text: `ZRAČNIK ${roundTo(ventW)}×${roundTo(ventH)}`,
    size: 8,
    anchor: 'start',
  })

  const side: PlanView = {
    id: 'side',
    title: '2 — Bočni prerez',
    contentWidthCm: LEFT + D + 70,
    contentHeightCm: totalH,
    shapes: sideShapes,
    dimensions: onlyValidDims(
      dimH('d-body', sx, sx + D, 0, -36, D, 'Dubina'),
      dimH('d-fb', sx + D - fd, sx + D, 0, -54, fd, 'Ložište D'),
      dimV('h-all', y0, chimY + chimH * 0.55, sx, -40, roundTo(baseH + fh + 20 + hoodH + chimH * 0.55), 'Ukupno H'),
      dimV('h-fb-s', fireY, fireY + fh, sx + D, 36, fh, 'Otvor H'),
    ),
  }

  // —— 3 Tlocrt ——
  const tx = PAD
  const ty = PAD
  const topShapes: PlanShape[] = [
    {
      kind: 'rect',
      id: 'top-outer',
      x: tx,
      y: ty,
      w: W,
      h: D,
      fill: FILL_STEEL,
      stroke: ink,
      strokeWidth: 1.6,
      hatch: 'concrete',
    },
    {
      kind: 'rect',
      id: 'top-inner',
      x: tx + wall,
      y: ty + wall,
      w: W - wall * 2,
      h: D - wall,
      fill: '#ffffff',
      stroke: ink,
      strokeWidth: 1.2,
      label: 'KURIŠČE',
    },
    {
      kind: 'rect',
      id: 'top-fb',
      x: tx + (W - fw) / 2,
      y: ty + D - fd,
      w: fw,
      h: fd - 4,
      fill: FILL_SLAT,
      stroke: ink,
      strokeWidth: 1.3,
      label: `Ložište ${roundTo(fw)}×${roundTo(fd)}`,
    },
    {
      kind: 'rect',
      id: 'top-chim-out',
      x: tx + (W - chimW) / 2,
      y: ty + (D - chimW) / 2 - 10,
      w: chimW,
      h: chimW,
      fill: FILL_POST,
      stroke: ink,
      strokeWidth: 1.3,
    },
    {
      kind: 'rect',
      id: 'top-chim-in',
      x: tx + (W - chimIn) / 2,
      y: ty + (D - chimIn) / 2 - 10,
      w: chimIn,
      h: chimIn,
      fill: '#ffffff',
      stroke: ink,
      strokeWidth: 1.1,
      label: `${roundTo(chimIn)}×${roundTo(chimIn + 1)}`,
    },
  ]
  topShapes.push({
    kind: 'text',
    id: 'top-wall-t',
    x: tx + 8,
    y: ty + D / 2,
    text: `${roundTo(wall)}`,
    size: 10,
    anchor: 'start',
  })

  const top: PlanView = {
    id: 'top',
    title: '3 — Tloris',
    contentWidthCm: PAD + W + 64,
    contentHeightCm: PAD + D + 64,
    shapes: topShapes,
    dimensions: onlyValidDims(
      dimH('top-w', tx, tx + W, ty, -36, W, 'Širina'),
      dimV('top-d', ty, ty + D, tx, -36, D, 'Dubina'),
      dimH('top-wall', tx, tx + wall, ty + D, 28, wall, 'Zid'),
      dimH('top-fb', tx + (W - fw) / 2, tx + (W - fw) / 2 + fw, ty, -54, fw, 'Otvor'),
    ),
  }

  // —— 4 Detalj opeklaganja ——
  const dx = 40
  const dy = 40
  const detailShapes: PlanShape[] = [
    {
      kind: 'rect',
      id: 'det-slab',
      x: dx,
      y: dy + 90,
      w: 120,
      h: 18,
      fill: FILL_POST,
      stroke: ink,
      hatch: 'concrete',
      label: 'BETONSKO POSTOLJE',
    },
    {
      kind: 'rect',
      id: 'det-outer',
      x: dx + 10,
      y: dy + 20,
      w: 100,
      h: 70,
      fill: FILL_STEEL,
      stroke: ink,
      hatch: 'concrete',
      label: 'ŠAMOTNA OPEKA',
    },
    {
      kind: 'rect',
      id: 'det-inner',
      x: dx + 28,
      y: dy + 32,
      w: 64,
      h: 46,
      fill: FILL_SLAT,
      stroke: ink,
      label: `OBLOGA ${roundTo(cham)} cm`,
    },
    {
      kind: 'rect',
      id: 'det-hearth',
      x: dx + 32,
      y: dy + 68,
      w: 56,
      h: 8,
      fill: FILL_POST,
      stroke: ink,
      label: 'KUJNA ŠPORETOVA ŠAČ',
    },
    {
      kind: 'text',
      id: 'det-note',
      x: dx,
      y: dy + 130,
      text: `Opeka ${roundTo(layout.chamotteThicknessCm > 0 ? 6 : 6)}×12×24 cm · ložište ${roundTo(fw)}×${roundTo(fd)}×${roundTo(fh)}`,
      size: 9,
      anchor: 'start',
    },
    {
      kind: 'text',
      id: 'det-mat',
      x: dx,
      y: dy + 148,
      text: '1 Šamot  2 Šač  3 Dvižna vrata  4 Beton/opeka',
      size: 9,
      anchor: 'start',
    },
  ]

  const detail: PlanView = {
    id: 'detail',
    title: '4 — Detajl opeklaganja',
    contentWidthCm: 220,
    contentHeightCm: 200,
    shapes: detailShapes,
    dimensions: onlyValidDims(
      dimH('det-w', dx + 28, dx + 92, dy + 20, -28, 64, 'Oblogа'),
      dimV('det-cham', dy + 32, dy + 32 + cham * 2, dx + 10, -28, cham, 'Šamot'),
    ),
  }

  const views: PlanView[] = [front, side, top, detail]
  return views
}
