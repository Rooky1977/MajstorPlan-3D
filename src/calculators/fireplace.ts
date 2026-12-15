import type { CutListItem, FireplaceParams, MaterialLine, ModuleResult } from '../types/project'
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

export function calcFireplace(p: FireplaceParams): ModuleResult {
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

  // Šamotna obloga ložišta (unutrašnje 3 strane + pod)
  const chamottePitchL = p.brickLengthCm // šamotne "ploče" računamo kao cigle face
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

  // Nadvratnik ložišta — 1 red cigli iznad otvora + armirani nadvratnik (1 element)
  const lintelBricks = fireboxFrontBricks

  // Napa (opcionalno) — dodatni redovi iznad tijela, trokutasta aproksimacija ≈ 60% volumena piramide
  const hoodBricks = p.includeHood
    ? ceilPieces(frontBricks * sideBricks * 0.35 * 4)
    : 0

  const totalBodyClean = bodyBricksClean + chimneyBricks + lintelBricks + hoodBricks
  const bodyWaste = withWaste(totalBodyClean, p.wastePercent)
  const chamotteWaste = withWaste(chamotteClean, p.wastePercent)

  // Malter: fuga ≈ 0.015–0.02 m³ / 1000 cigli (praktična formula)
  const mortarM3Clean = (bodyWaste.cleanQty / 1000) * 0.018 + (chamotteWaste.cleanQty / 1000) * 0.012
  const mortarWaste = withWaste(mortarM3Clean, p.wastePercent)

  // Šamotne ploče — alternativa: površina ložišta / površina ploče 40×20 cm
  const fireboxAreaM2 =
    (p.fireboxWidthCm * p.fireboxDepthCm +
      p.fireboxHeightCm * p.fireboxWidthCm +
      2 * p.fireboxHeightCm * p.fireboxDepthCm) /
    10000
  const plateAreaM2 = 0.4 * 0.2
  const platesClean = ceilPieces(fireboxAreaM2 / plateAreaM2)
  const platesWaste = withWaste(platesClean, p.wastePercent)

  const materials: MaterialLine[] = [
    {
      id: 'bricks',
      name: brickLabel(p.brickLengthCm, p.brickWidthCm, p.brickHeightCm),
      unit: 'kom',
      cleanQty: ceilPieces(bodyWaste.cleanQty),
      wasteQty: ceilPieces(bodyWaste.wasteQty),
      totalQty: ceilPieces(bodyWaste.totalQty),
      wastePercent: p.wastePercent,
      note: `Tijelo + dimnjak${p.includeHood ? ' + napa' : ''} + nadvratnik · lom ${p.wastePercent}%`,
    },
    {
      id: 'chamotte-bricks',
      name: `Šamotna cigla (obloga ${p.chamotteThicknessCm} cm)`,
      unit: 'kom',
      cleanQty: ceilPieces(chamotteWaste.cleanQty),
      wasteQty: ceilPieces(chamotteWaste.wasteQty),
      totalQty: ceilPieces(chamotteWaste.totalQty),
      wastePercent: p.wastePercent,
      note: 'Pod + bokovi + leđa ložišta',
    },
    {
      id: 'chamotte-plates',
      name: 'Šamotna ploča 40×20 cm (alternativa)',
      unit: 'kom',
      cleanQty: platesClean,
      wasteQty: ceilPieces(platesWaste.wasteQty),
      totalQty: ceilPieces(platesWaste.totalQty),
      wastePercent: p.wastePercent,
      note: 'Umjesto šamotnih cigli za oblogu',
    },
    {
      id: 'mortar',
      name: `Malter / fuga (${p.jointCm} cm)`,
      unit: 'm³',
      cleanQty: roundTo(mortarWaste.cleanQty, 3),
      wasteQty: roundTo(mortarWaste.wasteQty, 3),
      totalQty: roundTo(mortarWaste.totalQty, 3),
      wastePercent: p.wastePercent,
      note: '0.018 m³ / 1000 cigli + 0.012 m³ / 1000 šamota',
    },
    {
      id: 'lintel',
      name: 'Nadvratnik / prečka ložišta',
      unit: 'kom',
      cleanQty: 1,
      wasteQty: 0,
      totalQty: 1,
      wastePercent: 0,
      note: `Dužina ≈ ${roundTo(p.fireboxWidthCm + 2 * p.brickLengthCm)} cm`,
    },
  ]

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

  return {
    materials,
    cutList,
    summary: [
      `Tijelo: ${roundTo(p.widthCm)} × ${roundTo(p.depthCm)} × ${roundTo(p.heightCm)} cm`,
      `Ložište: ${roundTo(p.fireboxWidthCm)} × ${roundTo(p.fireboxDepthCm)} × ${roundTo(p.fireboxHeightCm)} cm`,
      `Redova cigli (tijelo): ${outerCourses} · dimnjak: ${chimCourses} cm visine`,
      `Lom/otpad: ${p.wastePercent}%`,
    ],
    extras: {
      outerCourses,
      bodyBricksClean: ceilPieces(bodyBricksClean),
      chimneyBricks,
      hoodBricks,
      chamotteClean: ceilPieces(chamotteClean),
      mortarM3: roundTo(mortarWaste.totalQty, 3),
    },
  }
}

export function fireplaceGeometry(p: FireplaceParams) {
  return {
    widthCm: p.widthCm,
    depthCm: p.depthCm,
    heightCm: p.heightCm,
    fireboxWidthCm: p.fireboxWidthCm,
    fireboxHeightCm: p.fireboxHeightCm,
    fireboxDepthCm: p.fireboxDepthCm,
    chimneyHeightCm: p.chimneyHeightCm,
    chimneyOuterCm: p.chimneyOuterCm,
    chimneyInnerCm: p.chimneyInnerCm,
    includeHood: p.includeHood,
    chamotteThicknessCm: p.chamotteThicknessCm,
  }
}
