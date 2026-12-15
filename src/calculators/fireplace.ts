import type { CutListItem, FireplaceParams, MaterialLine, ModuleResult } from '../types/project'
import { LAMB_GRILL_PRESET } from '../types/project'
import { appendConcreteBagsNote } from './concreteBags'
import { brickLabel } from './labels'
import { ceilPieces, roundTo, withWaste } from './waste'

function bricksPerLayerFace(lengthCm: number, brickFaceCm: number, jointCm: number): number {
  const pitch = brickFaceCm + jointCm
  if (pitch <= 0 || lengthCm <= 0) return 0
  return Math.max(1, Math.ceil((lengthCm + jointCm) / pitch))
}

function courses(heightCm: number, brickHeightCm: number, jointCm: number): number {
  const pitch = brickHeightCm + jointCm
  if (pitch <= 0 || heightCm <= 0) return 0
  return Math.max(1, Math.ceil((heightCm + jointCm) / pitch))
}

export interface FireplaceLayout {
  bodyWidthCm: number
  bodyDepthCm: number
  bodyHeightCm: number
  fireboxWidthCm: number
  fireboxHeightCm: number
  fireboxDepthCm: number
  sideTable: boolean
  sideTableWidthCm: number
  sideTableHeightCm: number
  includeSlab: boolean
  slabLengthCm: number
  slabWidthCm: number
  slabThicknessCm: number
  overallWidthCm: number
  overallDepthCm: number
  lambSpit: boolean
  includeHood: boolean
  chimneyHeightCm: number
  chimneyOuterCm: number
  chimneyInnerCm: number
  chamotteThicknessCm: number
}

const SLAB_OVERHANG_CM = 10
const DEFAULT_TABLE_W = 100
const DEFAULT_TABLE_H = 90
const DEFAULT_SLAB_T = 15

/**
 * Primijeni preset za janje/ražanj + stolić (šire ložište, tijelo, ploča).
 * Ručno zadane veće dimenzije se zadržavaju (Math.max).
 */
export function applyLambGrillPreset(
  current: FireplaceParams,
  patch: Partial<FireplaceParams> = {},
): FireplaceParams {
  const next: FireplaceParams = { ...current, ...patch }
  const enablingLamb = patch.lambSpit === true || (next.lambSpit && patch.lambSpit !== false)
  const enablingTable = patch.sideTable === true || (next.sideTable && patch.sideTable !== false)

  if (enablingLamb) {
    const preset = LAMB_GRILL_PRESET
    next.lambSpit = true
    next.sideTable = true
    next.includeSlab = true
    next.includeHood = true
    next.fireboxWidthCm = Math.max(next.fireboxWidthCm, preset.fireboxWidthCm ?? 130)
    next.fireboxDepthCm = Math.max(next.fireboxDepthCm, preset.fireboxDepthCm ?? 60)
    next.fireboxHeightCm = Math.max(next.fireboxHeightCm, preset.fireboxHeightCm ?? 55)
    next.widthCm = Math.max(next.widthCm, preset.widthCm ?? 180)
    next.depthCm = Math.max(next.depthCm, preset.depthCm ?? 90)
    if (!(next.sideTableWidthCm > 0)) next.sideTableWidthCm = preset.sideTableWidthCm ?? DEFAULT_TABLE_W
    if (!(next.sideTableHeightCm > 0)) next.sideTableHeightCm = preset.sideTableHeightCm ?? DEFAULT_TABLE_H
    if (!(next.slabThicknessCm > 0)) next.slabThicknessCm = preset.slabThicknessCm ?? DEFAULT_SLAB_T
    next.chamotteThicknessCm = Math.max(next.chamotteThicknessCm, preset.chamotteThicknessCm ?? 5)
    next.chimneyOuterCm = Math.max(next.chimneyOuterCm, preset.chimneyOuterCm ?? 45)
  } else if (enablingTable) {
    next.sideTable = true
    if (!(next.sideTableWidthCm > 0)) next.sideTableWidthCm = DEFAULT_TABLE_W
    if (!(next.sideTableHeightCm > 0)) next.sideTableHeightCm = DEFAULT_TABLE_H
    next.includeSlab = true
    if (!(next.slabThicknessCm > 0)) next.slabThicknessCm = DEFAULT_SLAB_T
  }

  // Veće ložište (ručno) → proširi tijelo da stane zidovi oko otvora
  const minBodyW = next.fireboxWidthCm + 2 * next.brickLengthCm
  const minBodyD = next.fireboxDepthCm + next.brickWidthCm + 8
  next.widthCm = Math.max(next.widthCm, minBodyW)
  next.depthCm = Math.max(next.depthCm, minBodyD)

  return next
}

/** Efektivne dimenzije sklopa (auto 0 → podrazumijevane). */
export function resolveFireplaceLayout(p: FireplaceParams): FireplaceLayout {
  const lambSpit = !!p.lambSpit
  const sideTable = !!(p.sideTable || lambSpit)
  const sideTableWidthCm = sideTable
    ? p.sideTableWidthCm > 0
      ? p.sideTableWidthCm
      : DEFAULT_TABLE_W
    : 0
  const sideTableHeightCm =
    sideTable && p.sideTableHeightCm > 0 ? p.sideTableHeightCm : sideTable ? DEFAULT_TABLE_H : 0
  const includeSlab = !!(p.includeSlab || lambSpit || sideTable)
  const overallWidthCm = p.widthCm + sideTableWidthCm
  const overallDepthCm = p.depthCm
  const slabThicknessCm = includeSlab
    ? p.slabThicknessCm > 0
      ? p.slabThicknessCm
      : DEFAULT_SLAB_T
    : 0
  const slabLengthCm = includeSlab
    ? p.slabLengthCm > 0
      ? p.slabLengthCm
      : overallWidthCm + 2 * SLAB_OVERHANG_CM
    : 0
  const slabWidthCm = includeSlab
    ? p.slabWidthCm > 0
      ? p.slabWidthCm
      : overallDepthCm + 2 * SLAB_OVERHANG_CM
    : 0

  return {
    bodyWidthCm: p.widthCm,
    bodyDepthCm: p.depthCm,
    bodyHeightCm: p.heightCm,
    fireboxWidthCm: p.fireboxWidthCm,
    fireboxHeightCm: p.fireboxHeightCm,
    fireboxDepthCm: p.fireboxDepthCm,
    sideTable,
    sideTableWidthCm,
    sideTableHeightCm,
    includeSlab,
    slabLengthCm,
    slabWidthCm,
    slabThicknessCm,
    overallWidthCm,
    overallDepthCm,
    lambSpit,
    includeHood: !!p.includeHood,
    chimneyHeightCm: p.chimneyHeightCm,
    chimneyOuterCm: p.chimneyOuterCm,
    chimneyInnerCm: p.chimneyInnerCm,
    chamotteThicknessCm: p.chamotteThicknessCm,
  }
}

export function calcFireplace(p: FireplaceParams): ModuleResult {
  const layout = resolveFireplaceLayout(p)
  const outerCourses = courses(p.heightCm, p.brickHeightCm, p.jointCm)
  const frontBricks = bricksPerLayerFace(p.widthCm, p.brickLengthCm, p.jointCm)
  const sideBricks = bricksPerLayerFace(p.depthCm, p.brickLengthCm, p.jointCm)

  // Omotač: prednja + zadnja + 2 boka, minus preklapanje uglova (4 ugla po redu)
  const bricksPerCourseShell = frontBricks * 2 + sideBricks * 2 - 4
  const shellBricks = Math.max(0, bricksPerCourseShell * outerCourses)

  // Otvor ložišta — oduzmi cigle s prednje strane u zoni ložišta
  const fireboxCourses = courses(p.fireboxHeightCm, p.brickHeightCm, p.jointCm)
  const fireboxFrontBricks = bricksPerLayerFace(p.fireboxWidthCm, p.brickLengthCm, p.jointCm)
  const openingDeduction = fireboxFrontBricks * fireboxCourses

  const bodyBricksClean = Math.max(0, shellBricks - openingDeduction)

  // Šamotna obloga ložišta (unutrašnje 3 strane + pod) — jedan red nabavke
  const chamottePitchL = p.brickLengthCm
  const chW = bricksPerLayerFace(p.fireboxWidthCm, chamottePitchL, p.jointCm)
  const chD = bricksPerLayerFace(p.fireboxDepthCm, chamottePitchL, p.jointCm)
  const chH = courses(p.fireboxHeightCm, p.brickHeightCm, p.jointCm)
  const chamotteClean =
    chW * chD + // pod
    chH * chW + // leđa
    chH * chD * 2 // bokovi

  // Dimnjak — kvadratni omotač
  const chimCourses = courses(p.chimneyHeightCm, p.brickHeightCm, p.jointCm)
  const chimOuterPerSide = bricksPerLayerFace(p.chimneyOuterCm, p.brickLengthCm, p.jointCm)
  const chimPerCourse = Math.max(0, chimOuterPerSide * 4 - 4)
  const chimneyBricks = chimPerCourse * chimCourses

  // Nadvratnik ložišta — 1 red cigli iznad otvora
  const lintelBricks = fireboxFrontBricks

  // Napa (opcionalno)
  const hoodBricks = p.includeHood ? ceilPieces(frontBricks * sideBricks * 0.35 * 4) : 0

  // Bočni stolić — zidovi + prednja obloga ispod radne plohe
  let tableBricks = 0
  if (layout.sideTable && layout.sideTableWidthCm > 0) {
    const tableCourses = courses(layout.sideTableHeightCm, p.brickHeightCm, p.jointCm)
    const tableFront = bricksPerLayerFace(layout.sideTableWidthCm, p.brickLengthCm, p.jointCm)
    const tableDepth = bricksPerLayerFace(
      Math.max(20, layout.bodyDepthCm * 0.75),
      p.brickLengthCm,
      p.jointCm,
    )
    // U-oblik: prednja + 2 boka (bez zadnje uz tijelo)
    tableBricks = Math.max(0, tableCourses * (tableFront + tableDepth * 2 - 2))
  }

  const totalBodyClean =
    bodyBricksClean + chimneyBricks + lintelBricks + hoodBricks + tableBricks
  const bodyWaste = withWaste(totalBodyClean, p.wastePercent)
  const chamotteWaste = withWaste(chamotteClean, p.wastePercent)

  // Realan malter: ~22% volumena cigle (fuga), ne mikroskopski 0,01
  const brickVolM3 =
    (p.brickLengthCm * p.brickWidthCm * p.brickHeightCm) / 1_000_000
  const mortarM3Clean = Math.max(0.05, bodyWaste.cleanQty * brickVolM3 * 0.22)
  const mortarWaste = withWaste(mortarM3Clean, p.wastePercent)

  // Vatrostalni malter za šamot (m³)
  const fireMortarM3Clean = Math.max(
    chamotteWaste.cleanQty > 0 ? 0.02 : 0,
    chamotteWaste.cleanQty * brickVolM3 * 0.18,
  )
  const fireMortarWaste = withWaste(fireMortarM3Clean, p.wastePercent)

  const materials: MaterialLine[] = []

  if (layout.includeSlab && layout.slabLengthCm > 0 && layout.slabWidthCm > 0) {
    const slabM3Clean =
      (layout.slabLengthCm / 100) *
      (layout.slabWidthCm / 100) *
      (layout.slabThicknessCm / 100)
    const slabWaste = withWaste(slabM3Clean, p.wastePercent)
    const slabTotalM3 = roundTo(slabWaste.totalQty, 3)
    materials.push({
      id: 'slab-concrete',
      name: 'Beton — donja ploča',
      unit: 'm³',
      cleanQty: roundTo(slabWaste.cleanQty, 3),
      wasteQty: roundTo(slabWaste.wasteQty, 3),
      totalQty: slabTotalM3,
      wastePercent: p.wastePercent,
      note: appendConcreteBagsNote(
        `Ploča ${roundTo(layout.slabLengthCm)}×${roundTo(layout.slabWidthCm)}×${roundTo(layout.slabThicknessCm)} cm`,
        slabTotalM3,
      ),
    })

    const meshM2Clean = (layout.slabLengthCm / 100) * (layout.slabWidthCm / 100)
    const meshWaste = withWaste(meshM2Clean, p.wastePercent)
    materials.push({
      id: 'slab-mesh',
      name: 'Armaturna mreža Q188 / Q257',
      unit: 'm²',
      cleanQty: roundTo(meshWaste.cleanQty, 2),
      wasteQty: roundTo(meshWaste.wasteQty, 2),
      totalQty: roundTo(Math.max(meshWaste.totalQty, 0.5), 2),
      wastePercent: p.wastePercent,
      note: `Pokrov ploče ${roundTo(layout.slabLengthCm)}×${roundTo(layout.slabWidthCm)} cm`,
    })
  }

  materials.push({
    id: 'bricks',
    name: brickLabel(p.brickLengthCm, p.brickWidthCm, p.brickHeightCm),
    unit: 'kom',
    cleanQty: ceilPieces(bodyWaste.cleanQty),
    wasteQty: ceilPieces(bodyWaste.wasteQty),
    totalQty: ceilPieces(bodyWaste.totalQty),
    wastePercent: p.wastePercent,
    note: [
      'Tijelo',
      'dimnjak',
      p.includeHood ? 'napa' : null,
      'nadvratnik',
      layout.sideTable ? 'bočni stolić' : null,
      `lom ${p.wastePercent}%`,
    ]
      .filter(Boolean)
      .join(' + '),
  })

  materials.push({
    id: 'chamotte-bricks',
    name: `Šamotna cigla / ploče (obloga ${p.chamotteThicknessCm} cm)`,
    unit: 'kom',
    cleanQty: ceilPieces(chamotteWaste.cleanQty),
    wasteQty: ceilPieces(chamotteWaste.wasteQty),
    totalQty: ceilPieces(chamotteWaste.totalQty),
    wastePercent: p.wastePercent,
    note: `Pod + bokovi + leđa ložišta ${roundTo(p.fireboxWidthCm)}×${roundTo(p.fireboxDepthCm)}×${roundTo(p.fireboxHeightCm)} cm`,
  })

  materials.push({
    id: 'mortar',
    name: `Malter / vezivo (fuga ${p.jointCm} cm)`,
    unit: 'm³',
    cleanQty: roundTo(mortarWaste.cleanQty, 3),
    wasteQty: roundTo(mortarWaste.wasteQty, 3),
    totalQty: roundTo(mortarWaste.totalQty, 3),
    wastePercent: p.wastePercent,
    note: 'Obični malter za ciglu/blok (~22% volumena cigle)',
  })

  if (fireMortarWaste.cleanQty > 0) {
    materials.push({
      id: 'fire-mortar',
      name: 'Vatrostalni malter (šamot)',
      unit: 'm³',
      cleanQty: roundTo(fireMortarWaste.cleanQty, 3),
      wasteQty: roundTo(fireMortarWaste.wasteQty, 3),
      totalQty: roundTo(fireMortarWaste.totalQty, 3),
      wastePercent: p.wastePercent,
      note: 'Za oblogu ložišta',
    })
  }

  materials.push({
    id: 'lintel',
    name: 'Nadvratnik / prečka ložišta',
    unit: 'kom',
    cleanQty: 1,
    wasteQty: 0,
    totalQty: 1,
    wastePercent: 0,
    note: `Dužina ≈ ${roundTo(p.fireboxWidthCm + 2 * p.brickLengthCm)} cm`,
  })

  materials.push({
    id: 'chimney-cap',
    name: 'Kapa / završetak dimnjaka',
    unit: 'kom',
    cleanQty: 1,
    wasteQty: 0,
    totalQty: 1,
    wastePercent: 0,
    note: `Presjek ≈ ${roundTo(p.chimneyOuterCm * 1.15)} cm`,
  })

  if (layout.lambSpit) {
    materials.push({
      id: 'spit-supports',
      name: 'Čelični nosači za ražanj',
      unit: 'kom',
      cleanQty: 2,
      wasteQty: 0,
      totalQty: 2,
      wastePercent: 0,
      note: `Za ložište ${roundTo(p.fireboxWidthCm)} cm · pečenje janjeta`,
    })
    materials.push({
      id: 'grill-grate',
      name: 'Čelična rešetka / ražanj',
      unit: 'kom',
      cleanQty: 1,
      wasteQty: 0,
      totalQty: 1,
      wastePercent: 0,
      note: `Širina ≈ ${roundTo(p.fireboxWidthCm - 4)} cm`,
    })
  }

  if (layout.sideTable) {
    materials.push({
      id: 'table-top',
      name: 'Radna ploha bočnog stolića',
      unit: 'kom',
      cleanQty: 1,
      wasteQty: 0,
      totalQty: 1,
      wastePercent: 0,
      note: `${roundTo(layout.sideTableWidthCm)}×${roundTo(layout.bodyDepthCm)} cm · visina ${roundTo(layout.sideTableHeightCm)} cm`,
    })
  }

  const cutList: CutListItem[] = [
    {
      id: 'cut-lintel',
      label: 'Nadvratnik',
      lengthCm: roundTo(p.fireboxWidthCm + 2 * p.brickLengthCm),
      count: 1,
      fromStockCm: roundTo(p.fireboxWidthCm + 2 * p.brickLengthCm),
      note: 'Čelična ili betonska prečka',
    },
    {
      id: 'cut-chimney',
      label: 'Dimnjak — vanjski omotač',
      lengthCm: roundTo(p.chimneyHeightCm),
      count: 1,
      fromStockCm: roundTo(p.chimneyHeightCm),
      note: `Presjek ${p.chimneyOuterCm}×${p.chimneyOuterCm} cm, otvor ${p.chimneyInnerCm} cm`,
    },
  ]

  if (layout.lambSpit) {
    cutList.push({
      id: 'cut-spit',
      label: 'Ražanj / nosači',
      lengthCm: roundTo(p.fireboxWidthCm + 20),
      count: 2,
      fromStockCm: roundTo(p.fireboxWidthCm + 20),
      note: 'Čelični profili nosača',
    })
  }

  if (layout.includeSlab) {
    cutList.push({
      id: 'cut-slab',
      label: 'Donja betonska ploča',
      lengthCm: roundTo(layout.slabLengthCm),
      count: 1,
      fromStockCm: roundTo(layout.slabWidthCm),
      note: `Debljina ${roundTo(layout.slabThicknessCm)} cm`,
    })
  }

  return {
    materials,
    cutList,
    summary: [
      `Tijelo: ${roundTo(p.widthCm)} × ${roundTo(p.depthCm)} × ${roundTo(p.heightCm)} cm`,
      `Ložište: ${roundTo(p.fireboxWidthCm)} × ${roundTo(p.fireboxDepthCm)} × ${roundTo(p.fireboxHeightCm)} cm`,
      layout.sideTable
        ? `Bočni stolić: ${roundTo(layout.sideTableWidthCm)} cm · sklop ${roundTo(layout.overallWidthCm)} cm`
        : `Sklop širina: ${roundTo(layout.overallWidthCm)} cm`,
      layout.includeSlab
        ? `Ploča: ${roundTo(layout.slabLengthCm)} × ${roundTo(layout.slabWidthCm)} × ${roundTo(layout.slabThicknessCm)} cm`
        : `Redova cigli (tijelo): ${outerCourses}`,
      layout.lambSpit ? 'Režim: pečenje janjeta / ražanj' : `Lom/otpad: ${p.wastePercent}%`,
    ],
    extras: {
      outerCourses,
      bodyBricksClean: ceilPieces(bodyBricksClean),
      chimneyBricks,
      hoodBricks,
      tableBricks: ceilPieces(tableBricks),
      chamotteClean: ceilPieces(chamotteClean),
      mortarM3: roundTo(mortarWaste.totalQty, 3),
      slabM3: layout.includeSlab
        ? roundTo(
            (layout.slabLengthCm / 100) *
              (layout.slabWidthCm / 100) *
              (layout.slabThicknessCm / 100) *
              (1 + p.wastePercent / 100),
            3,
          )
        : 0,
      overallWidthCm: layout.overallWidthCm,
      overallDepthCm: layout.overallDepthCm,
      lambSpit: layout.lambSpit ? 1 : 0,
      sideTable: layout.sideTable ? 1 : 0,
    },
  }
}

export function fireplaceGeometry(p: FireplaceParams) {
  const layout = resolveFireplaceLayout(p)
  return {
    widthCm: layout.bodyWidthCm,
    depthCm: layout.bodyDepthCm,
    heightCm: layout.bodyHeightCm,
    fireboxWidthCm: layout.fireboxWidthCm,
    fireboxHeightCm: layout.fireboxHeightCm,
    fireboxDepthCm: layout.fireboxDepthCm,
    chimneyHeightCm: layout.chimneyHeightCm,
    chimneyOuterCm: layout.chimneyOuterCm,
    chimneyInnerCm: layout.chimneyInnerCm,
    includeHood: layout.includeHood,
    chamotteThicknessCm: layout.chamotteThicknessCm,
    lambSpit: layout.lambSpit,
    sideTable: layout.sideTable,
    sideTableWidthCm: layout.sideTableWidthCm,
    sideTableHeightCm: layout.sideTableHeightCm,
    includeSlab: layout.includeSlab,
    slabLengthCm: layout.slabLengthCm,
    slabWidthCm: layout.slabWidthCm,
    slabThicknessCm: layout.slabThicknessCm,
    overallWidthCm: layout.overallWidthCm,
    overallDepthCm: layout.overallDepthCm,
  }
}
