import type { CutListItem, MaterialLine, ModuleResult, PaintingParams } from '../types/project'
import { calcDrywall } from './drywall'
import { ceilLiters, ceilPieces, roundTo, withWaste } from './waste'

export function calcPaintingNetArea(p: PaintingParams): {
  wallsM2: number
  ceilingM2: number
  openingsM2: number
  netM2: number
} {
  let wallsM2: number
  let ceilingM2: number

  if (p.useDirectArea) {
    wallsM2 = Math.max(0, p.wallAreaM2)
    ceilingM2 = p.paintCeiling ? Math.max(0, p.ceilingAreaM2) : 0
  } else {
    const perimeter = 2 * (p.roomLengthM + p.roomWidthM)
    wallsM2 = perimeter * p.roomHeightM
    ceilingM2 = p.paintCeiling ? p.roomLengthM * p.roomWidthM : 0
  }

  const openingsM2 =
    p.doorCount * p.doorWidthM * p.doorHeightM +
    p.windowCount * p.windowWidthM * p.windowHeightM

  const netWalls = Math.max(0, wallsM2 - openingsM2)
  const netM2 = netWalls + ceilingM2

  return { wallsM2, ceilingM2, openingsM2, netM2 }
}

export function calcPainting(p: PaintingParams): ModuleResult {
  const area = calcPaintingNetArea(p)
  const paintCoverage = Math.max(0.1, p.coverageM2PerLiter)
  const primerCoverage = Math.max(0.1, p.primerCoverageM2PerLiter)
  const coats = Math.max(1, Math.floor(p.coats))

  const paintLitersClean = (area.netM2 * coats) / paintCoverage
  const paintWaste = withWaste(paintLitersClean, p.wastePercent)
  // Čisto + otpad = tačan zbir; Ukupno = nabavka (ceil na 0,1 l) — bez kontradikcije
  const paintClean = roundTo(paintWaste.cleanQty, 2)
  const paintExact = roundTo(paintWaste.totalQty, 2)
  const paintWasteQty = roundTo(Math.max(0, paintExact - paintClean), 2)
  const paintTotal = ceilLiters(paintExact)

  const primerLitersClean = p.usePrimer ? area.netM2 / primerCoverage : 0
  const primerWaste = withWaste(primerLitersClean, p.wastePercent)
  const primerClean = roundTo(primerWaste.cleanQty, 2)
  const primerExact = roundTo(primerWaste.totalQty, 2)
  const primerWasteQty = roundTo(Math.max(0, primerExact - primerClean), 2)
  const primerTotal = ceilLiters(primerExact)

  const foilM2 = withWaste(area.netM2 * 0.35, 5) // podna zaštita ≈ 35% net površine
  const foilClean = roundTo(foilM2.cleanQty, 2)
  const foilExact = roundTo(foilM2.totalQty, 2)
  const foilWasteQty = roundTo(Math.max(0, foilExact - foilClean), 2)
  const tapeRolls = Math.max(1, ceilPieces(p.tapeRollsEstimate))

  const materials: MaterialLine[] = [
    {
      id: 'paint',
      name: 'Boja / kreč (unutrašnja)',
      unit: 'l',
      cleanQty: paintClean,
      wasteQty: paintWasteQty,
      totalQty: Math.max(paintTotal, paintClean),
      wastePercent: p.wastePercent,
      note: `${coats} ruku · ${paintCoverage} m²/l · neto ${roundTo(area.netM2, 2)} m² · rezerva ${p.wastePercent}%`,
    },
  ]

  if (p.usePrimer) {
    materials.push({
      id: 'primer',
      name: 'Podloga / grund',
      unit: 'l',
      cleanQty: primerClean,
      wasteQty: primerWasteQty,
      totalQty: Math.max(primerTotal, primerClean),
      wastePercent: p.wastePercent,
      note: `${primerCoverage} m²/l · 1 sloj`,
    })
  }

  materials.push(
    {
      id: 'tape',
      name: 'Zaštitna traka (rola)',
      unit: 'rola',
      cleanQty: tapeRolls,
      wasteQty: 0,
      totalQty: tapeRolls,
      wastePercent: 0,
    },
    {
      id: 'foil',
      name: 'Zaštitna folija',
      unit: 'm²',
      cleanQty: foilClean,
      wasteQty: foilWasteQty,
      totalQty: foilExact,
      wastePercent: 5,
      note: '≈ 35% neto površine + 5% rezerve',
    },
  )

  const cutList: CutListItem[] = [
    {
      id: 'area-walls',
      label: 'Zidovi (bruto)',
      lengthCm: roundTo(area.wallsM2, 2),
      count: 1,
      fromStockCm: 0,
      note: 'm²',
    },
    {
      id: 'area-openings',
      label: 'Otvor (vrata+prozori)',
      lengthCm: roundTo(area.openingsM2, 2),
      count: 1,
      fromStockCm: 0,
      note: 'm² oduzeto',
    },
    {
      id: 'area-net',
      label: 'Neto površina za farbanje',
      lengthCm: roundTo(area.netM2, 2),
      count: coats,
      fromStockCm: 0,
      note: `m² × ${coats} ruku`,
    },
  ]

  const summary = [
    p.useDirectArea
      ? `Direktna kvadratura: zidovi ${roundTo(area.wallsM2, 2)} m²`
      : `Prostorija: ${roundTo(p.roomLengthM, 2)} × ${roundTo(p.roomWidthM, 2)} × ${roundTo(p.roomHeightM, 2)} m`,
    `Neto: ${roundTo(area.netM2, 2)} m² (otvori −${roundTo(area.openingsM2, 2)} m²)${p.paintCeiling ? ` · plafon ${roundTo(area.ceilingM2, 2)} m²` : ''}`,
    `Ruke: ${coats} · rezerva: ${p.wastePercent}%`,
  ]
  const extras: Record<string, number | string> = {
    netM2: roundTo(area.netM2, 2),
    wallsM2: roundTo(area.wallsM2, 2),
    ceilingM2: roundTo(area.ceilingM2, 2),
    openingsM2: roundTo(area.openingsM2, 2),
    paintLiters: paintTotal,
    primerLiters: primerTotal,
  }

  if (p.drywallEnabled) {
    const dw = calcDrywall(p)
    materials.push(...dw.materials)
    cutList.push(...dw.cutList)
    summary.push(...dw.summary)
    Object.assign(extras, dw.extras)
  }

  return {
    materials,
    cutList,
    summary,
    extras,
  }
}

export function paintingGeometry(p: PaintingParams) {
  if (p.useDirectArea) {
    // Aproksimacija sobe iz površine: pretpostavi kvadratni tlocrt
    const side = Math.sqrt(Math.max(1, p.ceilingAreaM2 || p.wallAreaM2 / 4))
    return {
      lengthM: side,
      widthM: side,
      heightM: 2.7,
      doorCount: p.doorCount,
      windowCount: p.windowCount,
      paintCeiling: p.paintCeiling,
    }
  }
  return {
    lengthM: p.roomLengthM,
    widthM: p.roomWidthM,
    heightM: p.roomHeightM,
    doorCount: p.doorCount,
    windowCount: p.windowCount,
    paintCeiling: p.paintCeiling,
  }
}
