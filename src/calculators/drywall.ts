import type { CutListItem, MaterialLine, PaintingParams } from '../types/project'
import { DRYWALL_OPENING_PRESET } from '../types/project'
import { stocksForPieces } from './labels'
import { ceilPieces, roundTo, withPurchase, withWaste } from './waste'

export const UD_PROFILE_LABEL = 'UD 28×27 mm'
export const CD_PROFILE_LABEL = 'CD 60×27 mm'
export const DEFAULT_BOARD_AREA_M2 = 2.4
export const JOINT_COMPOUND_KG_PER_M2 = 0.35
export const SCREWS_PER_M2 = 18
export const DOWELS_PER_UD_M = 3

/** Detekcija namjere suve gradnje / zatvaranja otvora iz teksta. */
export function detectDrywallIntent(text: string): boolean {
  const t = text.toLowerCase().normalize('NFC')
  return /rigips|gips[\s-]?karton|gips[\s-]?plo[cč]|gkp|drywall|pregradni[\s-]?zid|zatvaranj[ea]\s+otvor|zatvori(ti)?\s+(otvor|rup|vrata)|rupa\s+u\s+zidu|zakucaj.*otvor|gipsane?\s+plo/i.test(
    t,
  )
}

export function drywallBoardAreaM2(p: PaintingParams): number {
  const w = Math.max(1, p.drywallBoardWidthCm) / 100
  const h = Math.max(1, p.drywallBoardHeightCm) / 100
  return roundTo(w * h, 3)
}

export function drywallOpeningAreaM2(p: PaintingParams): number {
  return roundTo(
    (Math.max(1, p.drywallWidthCm) / 100) * (Math.max(1, p.drywallHeightCm) / 100),
    3,
  )
}

/** Broj vertikalnih CD profila (uključujući rubove). */
export function drywallCdCount(widthCm: number, spacingCm: number): number {
  const w = Math.max(1, widthCm)
  const sp = Math.max(20, spacingCm)
  return Math.max(2, Math.floor(w / sp) + 1)
}

export function applyDrywallDefaults(
  base: PaintingParams,
  patch: Partial<PaintingParams> = {},
): PaintingParams {
  return {
    ...base,
    ...DRYWALL_OPENING_PRESET,
    ...patch,
    drywallEnabled: true,
    drywallSides: patch.drywallSides === 2 ? 2 : patch.drywallSides === 1 ? 1 : base.drywallSides === 2 ? 2 : 1,
  }
}

export interface DrywallCalcBundle {
  materials: MaterialLine[]
  cutList: CutListItem[]
  summary: string[]
  extras: Record<string, number | string>
}

/**
 * Specifikacija + kroj za GKP + UD/CD potkonstrukciju (jedan red po stavci).
 */
export function calcDrywall(p: PaintingParams): DrywallCalcBundle {
  const W = Math.max(1, p.drywallWidthCm)
  const H = Math.max(1, p.drywallHeightCm)
  const sides = p.drywallSides === 2 ? 2 : 1
  const spacing = Math.max(20, p.drywallCdSpacingCm || 40)
  const stock = Math.max(100, p.drywallStockCm || 300)
  const boardArea = drywallBoardAreaM2(p)
  const openArea = drywallOpeningAreaM2(p)
  const coverM2Clean = openArea * sides
  const coverWaste = withWaste(coverM2Clean, p.wastePercent)
  const boardsClean = coverM2Clean / boardArea
  const boardsBuy = withPurchase(boardsClean, p.wastePercent)

  const cdN = drywallCdCount(W, spacing)
  // UD okvir: 2× horizontalno + 2× vertikalno
  const udH = 2
  const udV = 2
  const udPieces: { label: string; lengthCm: number; count: number }[] = [
    { label: `${UD_PROFILE_LABEL} — horizontalni`, lengthCm: roundTo(W), count: udH },
    { label: `${UD_PROFILE_LABEL} — vertikalni`, lengthCm: roundTo(H), count: udV },
  ]
  const cdPieces: { label: string; lengthCm: number; count: number }[] = [
    { label: `${CD_PROFILE_LABEL} — stubić`, lengthCm: roundTo(H), count: cdN },
  ]
  // Jedna horizontalna ukruta na ~½ H
  if (W >= 60) {
    cdPieces.push({
      label: `${CD_PROFILE_LABEL} — ukruta`,
      lengthCm: roundTo(Math.max(20, W - 4)),
      count: 1,
    })
  }

  const udLenClean =
    udPieces.reduce((s, x) => s + x.lengthCm * x.count, 0) / 100
  const cdLenClean =
    cdPieces.reduce((s, x) => s + x.lengthCm * x.count, 0) / 100
  const udBars =
    stocksForPieces(udH, W, stock) + stocksForPieces(udV, H, stock)
  const cdBars =
    stocksForPieces(cdN, H, stock) +
    (cdPieces.length > 1 ? stocksForPieces(1, cdPieces[1].lengthCm, stock) : 0)

  const sealM = withWaste(udLenClean, 5)
  // Spojevi: obod + spojevi ploča (aproks. 1,2 × obod po strani)
  const jointTapeMClean = sides * (2 * (W + H) / 100) * 1.2
  const jointTape = withWaste(jointTapeMClean, p.wastePercent)
  const compoundKgClean = coverM2Clean * JOINT_COMPOUND_KG_PER_M2
  const compound = withWaste(compoundKgClean, p.wastePercent)
  const compoundBags = Math.max(1, ceilPieces(compound.totalQty / 25))
  const screwsClean = coverM2Clean * SCREWS_PER_M2
  const screws = withPurchase(screwsClean, p.wastePercent)
  const dowelsClean = udLenClean * DOWELS_PER_UD_M
  const dowels = withPurchase(dowelsClean, p.wastePercent)

  const boardCleanQty = roundTo(boardsBuy.cleanQty, 2)
  const boardExact = roundTo(boardsBuy.exactTotal, 2)
  const boardWasteQty = roundTo(Math.max(0, boardExact - boardCleanQty), 2)
  const boardsTotal = Math.max(1, ceilPieces(boardExact), ceilPieces(boardCleanQty))
  const materials: MaterialLine[] = [
    {
      id: 'gkp-boards',
      name: `Gips-kartonske ploče ${roundTo(p.drywallBoardWidthCm)}×${roundTo(p.drywallBoardHeightCm)} cm`,
      unit: 'kom',
      cleanQty: boardCleanQty,
      wasteQty: boardWasteQty,
      totalQty: boardsTotal,
      wastePercent: p.wastePercent,
      note: `${sides === 2 ? 'Obostrano' : 'Jednostrano'} · pokrov ${roundTo(coverWaste.totalQty, 2)} m² · ploča ${boardArea} m² · otvor ${roundTo(W)}×${roundTo(H)} cm`,
    },
    {
      id: 'ud-profiles',
      name: `${UD_PROFILE_LABEL} — šipke ${stock} cm`,
      unit: 'šipka',
      cleanQty: udBars,
      wasteQty: 0,
      totalQty: udBars,
      wastePercent: p.wastePercent,
      note: `Okvir UD · L≈${roundTo(udLenClean, 2)} m · nabavka ${udBars}`,
    },
    {
      id: 'cd-profiles',
      name: `${CD_PROFILE_LABEL} — šipke ${stock} cm`,
      unit: 'šipka',
      cleanQty: cdBars,
      wasteQty: 0,
      totalQty: cdBars,
      wastePercent: p.wastePercent,
      note: `${cdN}× stubić na ${roundTo(spacing)} cm · L≈${roundTo(cdLenClean, 2)} m · nabavka ${cdBars}`,
    },
    {
      id: 'ud-seal-tape',
      name: 'Zaptivna traka za UD profile',
      unit: 'm',
      cleanQty: roundTo(sealM.cleanQty, 2),
      wasteQty: roundTo(sealM.wasteQty, 2),
      totalQty: roundTo(sealM.totalQty, 2),
      wastePercent: 5,
      note: 'Ispod UD na zid / pod / plafon',
    },
    {
      id: 'joint-tape',
      name: 'Bandaž traka / mrežica za spojeve',
      unit: 'm',
      cleanQty: roundTo(jointTape.cleanQty, 2),
      wasteQty: roundTo(jointTape.wasteQty, 2),
      totalQty: roundTo(jointTape.totalQty, 2),
      wastePercent: p.wastePercent,
      note: 'Spojevi ploča + spoj sa starim zidom',
    },
    {
      id: 'joint-compound',
      name: 'Glet masa / ispuna za spojeve',
      unit: 'kg',
      cleanQty: roundTo(compound.cleanQty, 2),
      wasteQty: roundTo(compound.wasteQty, 2),
      totalQty: roundTo(compound.totalQty, 2),
      wastePercent: p.wastePercent,
      note: `≈ ${compoundBags} vreća (25 kg) · ${JOINT_COMPOUND_KG_PER_M2} kg/m²`,
    },
    {
      id: 'drywall-dowels',
      name: 'Tiple za UD / fiksaciju na zid',
      unit: 'kom',
      cleanQty: dowels.cleanQty,
      wasteQty: dowels.wasteQty,
      totalQty: dowels.totalQty,
      wastePercent: p.wastePercent,
      note: `≈ ${DOWELS_PER_UD_M}/m UD · nabavka ${dowels.totalQty}`,
    },
    {
      id: 'drywall-screws',
      name: 'Vijci za rigips (TN / fleš)',
      unit: 'kom',
      cleanQty: screws.cleanQty,
      wasteQty: screws.wasteQty,
      totalQty: screws.totalQty,
      wastePercent: p.wastePercent,
      note: `≈ ${SCREWS_PER_M2}/m² ploče · nabavka ${screws.totalQty}`,
    },
  ]

  const cutList: CutListItem[] = [
    ...udPieces.map((x, i) => ({
      id: `cut-ud-${i}`,
      label: x.label,
      lengthCm: x.lengthCm,
      count: x.count,
      fromStockCm: stock,
      perStock: Math.max(1, Math.floor(stock / x.lengthCm + 1e-9)),
      note: 'Potkonstrukcija UD',
    })),
    ...cdPieces.map((x, i) => ({
      id: `cut-cd-${i}`,
      label: x.label,
      lengthCm: x.lengthCm,
      count: x.count,
      fromStockCm: stock,
      perStock: Math.max(1, Math.floor(stock / x.lengthCm + 1e-9)),
      note: 'Potkonstrukcija CD',
    })),
    {
      id: 'cut-gkp',
      label: `GKP ploča ${roundTo(p.drywallBoardWidthCm)}×${roundTo(p.drywallBoardHeightCm)}`,
      lengthCm: roundTo(p.drywallBoardHeightCm),
      count: boardsTotal,
      fromStockCm: roundTo(p.drywallBoardHeightCm),
      note: `${boardArea} m²/ploča · pokrov ${roundTo(coverM2Clean, 2)} m²`,
    },
  ]

  return {
    materials,
    cutList,
    summary: [
      `Suva gradnja: otvor/pregrada ${roundTo(W)}×${roundTo(H)} cm · ${sides === 2 ? 'obostrano' : 'jednostrano'}`,
      `GKP ${boardsTotal} kom (${boardArea} m²) · CD razmak ${roundTo(spacing)} cm · ${cdN} stubića`,
      `UD ${udBars} šipki · CD ${cdBars} šipki (stock ${stock} cm)`,
    ],
    extras: {
      drywallCoverM2: roundTo(coverM2Clean, 2),
      drywallBoards: boardsTotal,
      drywallCdCount: cdN,
      drywallUdBars: udBars,
      drywallCdBars: cdBars,
      drywallSides: sides,
    },
  }
}
