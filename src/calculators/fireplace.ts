import type {
  CutListItem,
  FireplaceParams,
  FireplacePurpose,
  MaterialLine,
  ModuleResult,
} from '../types/project'

export type { FireplacePurpose }
import {
  LAMB_GRILL_PRESET,
  OUTDOOR_GRILL_PRESET,
  PECENJARA_PRESET,
  SIDE_TABLE_PRESET,
} from '../types/project'
import { appendConcreteBagsNote, appendMortarBagsNote } from './concreteBags'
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
  /** Pečenjara CAD (pepeo / pizza / drva / dvižna / damper). */
  pecenjara: boolean
  baseHeightCm: number
  hoodHeightCm: number
  wallThicknessCm: number
  ashDrawerWCm: number
  ashDrawerHCm: number
  pizzaWCm: number
  pizzaHCm: number
  woodWCm: number
  woodHCm: number
  ventWCm: number
  ventHCm: number
}

const SLAB_OVERHANG_CM = 10
const DEFAULT_TABLE_W = 100
const DEFAULT_TABLE_H = 90
const DEFAULT_SLAB_T = 15

/** Prepoznaj namjenu iz teksta (janje, roštilj, stolić, kamin, pečenjara). */
export function detectFireplacePurpose(text: string): FireplacePurpose | null {
  const t = text.toLowerCase().normalize('NFC')
  if (/pe[cč]enjar|šamotn(ih|a)\s+opek|dvi[zž]n|predal\s*pepel|prostor\s+za\s+drva/.test(t))
    return 'pečenjara'
  if (/janj|ra[zž]anj/.test(t)) return 'lambSpit'
  if (/pe[cč]enj/.test(t) && !/pe[cč]enjar/.test(t)) return 'lambSpit'
  if (/ro[sš]tilj|vanjsk|ve[cć]i\s*ro|bbq|grill/.test(t)) return 'outdoorGrill'
  if (/stoli[cć]|priprem|radn[ia]\s*(dio|deo|povr)/.test(t)) return 'sideTable'
  if (/kamin|lož|loziste|šamot|dimnjak/.test(t)) return 'standard'
  return null
}

export function fireplacePurposeLabel(purpose: FireplacePurpose): string {
  switch (purpose) {
    case 'pečenjara':
      return 'Pečenjara iz šamotnih opeka'
    case 'lambSpit':
      return 'Pečenje janjeta / ražanj'
    case 'outdoorGrill':
      return 'Vanjski / veći roštilj'
    case 'sideTable':
      return 'Kamin + bočni stolić'
    case 'standard':
      return 'Standardni zidani kamin'
    default: {
      const _e: never = purpose
      return _e
    }
  }
}

/**
 * Primijeni majstorski preset po namjeni — korisnik ne mora unositi gabarite.
 * Cigle/fuga/otpad se zadržavaju iz current.
 */
export function applyFireplacePurpose(
  current: FireplaceParams,
  purpose: FireplacePurpose,
): FireplaceParams {
  const keep = {
    brickLengthCm: current.brickLengthCm,
    brickWidthCm: current.brickWidthCm,
    brickHeightCm: current.brickHeightCm,
    jointCm: current.jointCm,
    wastePercent: current.wastePercent,
  }
  switch (purpose) {
    case 'pečenjara':
      return fitBodyAroundFirebox({ ...current, ...PECENJARA_PRESET, ...keep })
    case 'lambSpit':
      return fitBodyAroundFirebox({ ...current, ...LAMB_GRILL_PRESET, ...keep })
    case 'outdoorGrill':
      return fitBodyAroundFirebox({ ...current, ...OUTDOOR_GRILL_PRESET, ...keep })
    case 'sideTable':
      return fitBodyAroundFirebox({
        ...current,
        ...SIDE_TABLE_PRESET,
        ...keep,
        sideTable: true,
        includeSlab: true,
      })
    case 'standard':
      return {
        ...current,
        ...keep,
        pecenjara: false,
        widthCm: 140,
        depthCm: 70,
        heightCm: 160,
        fireboxWidthCm: 60,
        fireboxHeightCm: 50,
        fireboxDepthCm: 40,
        chamotteThicknessCm: 4,
        chimneyHeightCm: 250,
        chimneyOuterCm: 40,
        chimneyInnerCm: 20,
        includeHood: true,
        lambSpit: false,
        sideTable: false,
        sideTableWidthCm: 0,
        sideTableHeightCm: 0,
        includeSlab: false,
        slabLengthCm: 0,
        slabWidthCm: 0,
        slabThicknessCm: 0,
      }
    default: {
      const _e: never = purpose
      return _e
    }
  }
}

function fitBodyAroundFirebox(p: FireplaceParams): FireplaceParams {
  const minBodyW = p.fireboxWidthCm + 2 * p.brickLengthCm
  const minBodyD = p.fireboxDepthCm + p.brickWidthCm + 8
  return {
    ...p,
    widthCm: Math.max(p.widthCm, minBodyW),
    depthCm: Math.max(p.depthCm, minBodyD),
  }
}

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
    const base = applyFireplacePurpose(current, 'lambSpit')
    return fitBodyAroundFirebox({
      ...base,
      widthCm: Math.max(base.widthCm, patch.widthCm ?? 0),
      depthCm: Math.max(base.depthCm, patch.depthCm ?? 0),
      heightCm: Math.max(base.heightCm, patch.heightCm ?? 0),
      fireboxWidthCm: Math.max(base.fireboxWidthCm, patch.fireboxWidthCm ?? 0),
      fireboxDepthCm: Math.max(base.fireboxDepthCm, patch.fireboxDepthCm ?? 0),
      fireboxHeightCm: Math.max(base.fireboxHeightCm, patch.fireboxHeightCm ?? 0),
      sideTableWidthCm: Math.max(base.sideTableWidthCm, patch.sideTableWidthCm ?? 0),
      chimneyHeightCm: Math.max(base.chimneyHeightCm, patch.chimneyHeightCm ?? 0),
      wastePercent: patch.wastePercent ?? base.wastePercent,
    })
  }
  if (enablingTable) {
    const purpose: FireplacePurpose = next.lambSpit ? 'lambSpit' : 'sideTable'
    const base = applyFireplacePurpose({ ...current, ...patch, sideTable: true }, purpose)
    return fitBodyAroundFirebox({
      ...base,
      widthCm: Math.max(base.widthCm, patch.widthCm ?? 0),
      depthCm: Math.max(base.depthCm, patch.depthCm ?? 0),
      sideTableWidthCm: Math.max(base.sideTableWidthCm, patch.sideTableWidthCm ?? 0),
      wastePercent: patch.wastePercent ?? base.wastePercent,
    })
  }

  return fitBodyAroundFirebox(next)
}

/** Jasno ispiši automatske parametre (sažetak / napomena). */
export function describeAutoFireplaceParams(p: FireplaceParams): string[] {
  const layout = resolveFireplaceLayout(p)
  const lines: string[] = []
  if (layout.lambSpit) lines.push(`Namjena: ${fireplacePurposeLabel('lambSpit')}`)
  else if (layout.sideTable && p.fireboxWidthCm >= 95) lines.push(`Namjena: ${fireplacePurposeLabel('outdoorGrill')}`)
  else if (layout.sideTable) lines.push(`Namjena: ${fireplacePurposeLabel('sideTable')}`)
  else lines.push(`Namjena: ${fireplacePurposeLabel('standard')}`)

  lines.push(
    `Automatski parametri: ložište ${roundTo(layout.fireboxWidthCm)}×${roundTo(layout.fireboxDepthCm)}×${roundTo(layout.fireboxHeightCm)} cm · tijelo ${roundTo(layout.bodyWidthCm)}×${roundTo(layout.bodyDepthCm)}×${roundTo(layout.bodyHeightCm)} cm`,
  )
  if (layout.sideTable) {
    lines.push(
      `Bočni stolić: ${roundTo(layout.sideTableWidthCm)}×~${roundTo(layout.bodyDepthCm)} cm · visina plohe ${roundTo(layout.sideTableHeightCm)} cm`,
    )
  }
  if (layout.includeSlab) {
    lines.push(
      `Donja ploča: ${roundTo(layout.slabLengthCm)}×${roundTo(layout.slabWidthCm)}×${roundTo(layout.slabThicknessCm)} cm (auto ako 0 u formi)`,
    )
  }
  lines.push(
    `Dimnjak: H=${roundTo(layout.chimneyHeightCm)} cm · ${roundTo(layout.chimneyOuterCm)}×${roundTo(layout.chimneyOuterCm)} / otvor ${roundTo(layout.chimneyInnerCm)} cm`,
  )
  return lines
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

  const pecenjara = !!p.pecenjara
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
    pecenjara,
    baseHeightCm: pecenjara ? 100 : Math.min(80, Math.round(p.heightCm * 0.35)),
    hoodHeightCm: p.includeHood ? (pecenjara ? 50 : 25) : 0,
    wallThicknessCm: pecenjara ? 24 : Math.max(12, p.brickLengthCm),
    ashDrawerWCm: pecenjara ? 80 : 0,
    ashDrawerHCm: pecenjara ? 30 : 0,
    pizzaWCm: pecenjara ? 40 : 0,
    pizzaHCm: pecenjara ? 20 : 0,
    woodWCm: pecenjara ? 60 : 0,
    woodHCm: pecenjara ? 80 : 0,
    ventWCm: pecenjara ? 10 : 0,
    ventHCm: pecenjara ? 20 : 0,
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
      totalQty: roundTo(Math.max(meshWaste.totalQty, meshWaste.cleanQty, 0.5), 2),
      wastePercent: p.wastePercent,
      note: `Pokrov ploče ${roundTo(layout.slabLengthCm)}×${roundTo(layout.slabWidthCm)} cm`,
    })
  }

  // Čisto + otpad = tačan zbir; Ukupno = nabavka (ceil kom) — bez kontradikcije
  const bricksClean = roundTo(bodyWaste.cleanQty, 2)
  const bricksExact = roundTo(bodyWaste.totalQty, 2)
  const bricksWasteQty = roundTo(Math.max(0, bricksExact - bricksClean), 2)
  materials.push({
    id: 'bricks',
    name: brickLabel(p.brickLengthCm, p.brickWidthCm, p.brickHeightCm),
    unit: 'kom',
    cleanQty: bricksClean,
    wasteQty: bricksWasteQty,
    totalQty: Math.max(ceilPieces(bricksExact), ceilPieces(bricksClean)),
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

  const chamClean = roundTo(chamotteWaste.cleanQty, 2)
  const chamExact = roundTo(chamotteWaste.totalQty, 2)
  const chamWasteQty = roundTo(Math.max(0, chamExact - chamClean), 2)
  materials.push({
    id: 'chamotte-bricks',
    name: `Šamotna cigla / ploče (obloga ${p.chamotteThicknessCm} cm)`,
    unit: 'kom',
    cleanQty: chamClean,
    wasteQty: chamWasteQty,
    totalQty: Math.max(ceilPieces(chamExact), ceilPieces(chamClean)),
    wastePercent: p.wastePercent,
    note: `Pod + bokovi + leđa ložišta ${roundTo(p.fireboxWidthCm)}×${roundTo(p.fireboxDepthCm)}×${roundTo(p.fireboxHeightCm)} cm`,
  })

  const mortarTotalM3 = roundTo(mortarWaste.totalQty, 3)
  materials.push({
    id: 'mortar',
    name: `Malter / vezivo (fuga ${p.jointCm} cm)`,
    unit: 'm³',
    cleanQty: roundTo(mortarWaste.cleanQty, 3),
    wasteQty: roundTo(mortarWaste.wasteQty, 3),
    totalQty: mortarTotalM3,
    wastePercent: p.wastePercent,
    note: appendMortarBagsNote(
      'Obični malter za ciglu/blok (~22% volumena cigle)',
      mortarTotalM3,
      'ordinary',
    ),
  })

  if (fireMortarWaste.cleanQty > 0) {
    const fireMortarTotalM3 = roundTo(fireMortarWaste.totalQty, 3)
    materials.push({
      id: 'fire-mortar',
      name: 'Vatrostalni malter (šamot)',
      unit: 'm³',
      cleanQty: roundTo(fireMortarWaste.cleanQty, 3),
      wasteQty: roundTo(fireMortarWaste.wasteQty, 3),
      totalQty: fireMortarTotalM3,
      wastePercent: p.wastePercent,
      note: appendMortarBagsNote('Za oblogu ložišta', fireMortarTotalM3, 'refractory'),
    })
  }

  const lintelBearingCm = p.brickLengthCm
  const lintelLenCm = roundTo(layout.fireboxWidthCm + 2 * lintelBearingCm)
  materials.push({
    id: 'lintel',
    name: `Nadvratnik / prečka ${lintelLenCm} cm`,
    unit: 'kom',
    cleanQty: 1,
    wasteQty: 0,
    totalQty: 1,
    wastePercent: 0,
    note: `Otvor ložišta ${roundTo(layout.fireboxWidthCm)} cm + 2× oslonac ${roundTo(lintelBearingCm)} cm`,
  })

  const capOuterCm = roundTo(layout.chimneyOuterCm * 1.15, 0)
  materials.push({
    id: 'chimney-cap',
    name: `Kapa / završetak dimnjaka ${capOuterCm}×${capOuterCm} cm`,
    unit: 'kom',
    cleanQty: 1,
    wasteQty: 0,
    totalQty: 1,
    wastePercent: 0,
    note: `Dimnjak ${roundTo(layout.chimneyOuterCm)}×${roundTo(layout.chimneyOuterCm)} cm · otvor ${roundTo(layout.chimneyInnerCm)} cm`,
  })

  if (layout.lambSpit) {
    const spitSpanCm = roundTo(layout.fireboxWidthCm + 20)
    const grateW = roundTo(Math.max(20, layout.fireboxWidthCm - 4))
    const grateD = roundTo(Math.max(20, layout.fireboxDepthCm - 4))
    materials.push({
      id: 'spit-supports',
      name: `Čelični nosači za ražanj (${spitSpanCm} cm)`,
      unit: 'kom',
      cleanQty: 2,
      wasteQty: 0,
      totalQty: 2,
      wastePercent: 0,
      note: `2× nosač · raspon ložišta ${roundTo(layout.fireboxWidthCm)} cm · pečenje janjeta`,
    })
    materials.push({
      id: 'grill-grate',
      name: `Čelična rešetka / ražanj ${grateW}×${grateD} cm`,
      unit: 'kom',
      cleanQty: 1,
      wasteQty: 0,
      totalQty: 1,
      wastePercent: 0,
      note: `U ložište ${roundTo(layout.fireboxWidthCm)}×${roundTo(layout.fireboxDepthCm)} cm`,
    })
  }

  if (layout.pecenjara) {
    materials.push({
      id: 'lift-doors',
      name: `Kovinska dvižna vrata ${roundTo(layout.fireboxWidthCm)}×${roundTo(layout.fireboxHeightCm)} cm`,
      unit: 'komplet',
      cleanQty: 1,
      wasteQty: 0,
      totalQty: 1,
      wastePercent: 0,
      note: 'Prednji otvor ložišta pečenjare',
    })
    materials.push({
      id: 'damper',
      name: 'Željezna premicna loputa (damper) u napi',
      unit: 'kom',
      cleanQty: 1,
      wasteQty: 0,
      totalQty: 1,
      wastePercent: 0,
      note: 'Regulacija dima u kapici / dimnjaku',
    })
    materials.push({
      id: 'hearth-plate',
      name: `Kujna šporetova šač / pod ložišta ${roundTo(layout.fireboxWidthCm)}×${roundTo(layout.fireboxDepthCm)} cm`,
      unit: 'kom',
      cleanQty: 1,
      wasteQty: 0,
      totalQty: 1,
      wastePercent: 0,
      note: 'Vatrostalni pod kurišča',
    })
    materials.push({
      id: 'ash-drawer',
      name: `Predal pepeo ${roundTo(layout.ashDrawerWCm)}×${roundTo(layout.ashDrawerHCm)} cm`,
      unit: 'kom',
      cleanQty: 1,
      wasteQty: 0,
      totalQty: 1,
      wastePercent: 0,
      note: `Ispod · zračnik ${roundTo(layout.ventWCm)}×${roundTo(layout.ventHCm)} cm`,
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
      label: `Nadvratnik ${lintelLenCm} cm`,
      lengthCm: lintelLenCm,
      count: 1,
      fromStockCm: lintelLenCm,
      note: `Otvor ${roundTo(layout.fireboxWidthCm)} + 2×${roundTo(lintelBearingCm)} oslonac`,
    },
    {
      id: 'cut-chimney',
      label: 'Dimnjak — vanjski omotač',
      lengthCm: roundTo(layout.chimneyHeightCm),
      count: 1,
      fromStockCm: roundTo(layout.chimneyHeightCm),
      note: `Presjek ${roundTo(layout.chimneyOuterCm)}×${roundTo(layout.chimneyOuterCm)} cm, otvor ${roundTo(layout.chimneyInnerCm)} cm`,
    },
    {
      id: 'cut-chimney-cap',
      label: `Kapa dimnjaka ${capOuterCm}×${capOuterCm} cm`,
      lengthCm: capOuterCm,
      count: 1,
      fromStockCm: capOuterCm,
      note: 'Završni element / kapa',
    },
  ]

  if (layout.lambSpit) {
    const spitSpanCm = roundTo(layout.fireboxWidthCm + 20)
    const grateW = roundTo(Math.max(20, layout.fireboxWidthCm - 4))
    cutList.push(
      {
        id: 'cut-spit',
        label: `Nosači ražnja ${spitSpanCm} cm`,
        lengthCm: spitSpanCm,
        count: 2,
        fromStockCm: spitSpanCm,
        note: 'Čelični profili nosača',
      },
      {
        id: 'cut-grate',
        label: `Rešetka / ražanj ${grateW} cm`,
        lengthCm: grateW,
        count: 1,
        fromStockCm: grateW,
        note: `Dubina ≈ ${roundTo(Math.max(20, layout.fireboxDepthCm - 4))} cm`,
      },
    )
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

  const autoLines = describeAutoFireplaceParams(p)
  return {
    materials,
    cutList,
    summary: [
      ...autoLines,
      `Sklop: ${roundTo(layout.overallWidthCm)} × ${roundTo(layout.overallDepthCm)} cm · lom ${p.wastePercent}%`,
      `Redova cigli (tijelo): ${outerCourses}`,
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
      autoParams: autoLines.join(' | '),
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
