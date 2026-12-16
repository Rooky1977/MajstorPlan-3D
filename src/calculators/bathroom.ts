/**
 * SSOT modul Kupatilo — voda, kanalizacija, keramika, raspored.
 * Potpuno izolovan od kapije / kamina / farbanja / elektro.
 */

import type { BathroomParams, CutListItem, MaterialLine, ModuleResult } from '../types/project'
import { piecesPerStock } from './labels'
import { roundTo, withPurchase, withWaste } from './waste'

const PIPE_STOCK_CM = 400
const TILE_WASTE = 0.12
const ADHESIVE_KG_PER_M2 = 4.5
const GROUT_KG_PER_M2 = 0.35
const HYDRO_KG_PER_M2 = 1.8
const PRIMER_KG_PER_M2 = 0.2
const MIN_CLEAR_WC_CM = 60
const MIN_CLEAR_SINK_CM = 70
const MIN_PASSAGE_CM = 75
const FALL_PCT = 2 // cm/m ≈ 2%

export interface BathroomFixtureBox {
  id: string
  label: string
  xCm: number
  yCm: number
  wCm: number
  dCm: number
}

export interface BathroomLayout {
  lengthCm: number
  widthCm: number
  heightCm: number
  stackPosCm: number
  fixtures: BathroomFixtureBox[]
  wcToStackM: number
  fallCmPerM: number
  wetHeightCm: number
  summary: string[]
}

export function detectBathroomIntent(text: string): boolean {
  const t = text.toLowerCase()
  // Bez golih „bojler/veš” — to često pripada elektro; kupatilo traži prostor/mokre elemente.
  return /kupatil|kupaonic|tuš|tus\b|kada|umivaon|wc\b|vodokot|kanaliz|hidroizol|pločic|plocic|sifon|kanalica/i.test(
    t,
  )
}

/** Deterministički CAD raspored: kada gore, umivaonik desno, WC dolje-desno, veš lijevo. */
export function resolveBathroomLayout(p: BathroomParams): BathroomLayout {
  const L = Math.max(130, p.lengthCm)
  const W = Math.max(180, p.widthCm)
  const H = Math.max(220, p.heightCm)
  const isTub = p.wetZone === 'bathtub'
  const stackDefault = isTub ? Math.min(L - 8, Math.round(L * 0.92)) : 30
  const stack = Math.max(20, Math.min(L - 8, p.stackPosCm > 0 ? p.stackPosCm : stackDefault))

  const wetW = isTub ? Math.max(110, L - 8) : Math.min(90, L - 10)
  const wetD = isTub
    ? Math.min(72, Math.max(60, Math.round(W * 0.31)))
    : Math.min(100, Math.max(80, W - 100))

  const wetX = p.layoutWetXCm > 0 ? p.layoutWetXCm : isTub ? 4 : Math.max(5, Math.min(stack - 5, L - wetW - 5))
  const wetY = p.layoutWetYCm > 0 ? p.layoutWetYCm : 4

  const sinkW = 50
  const sinkD = 48
  const sinkX = p.layoutSinkXCm > 0 ? p.layoutSinkXCm : L - sinkW - 4
  const sinkY = p.layoutSinkYCm > 0 ? p.layoutSinkYCm : wetY + wetD + 8

  const wcW = 40
  const wcD = 55
  const wcX = p.layoutWcXCm > 0 ? p.layoutWcXCm : L - wcW - 6
  const wcY = p.layoutWcYCm > 0 ? p.layoutWcYCm : Math.max(sinkY + sinkD + 12, W - wcD - 6)

  const fixtures: BathroomFixtureBox[] = [
    {
      id: 'wet',
      label: isTub ? 'Kada' : 'Tuš walk-in',
      xCm: wetX,
      yCm: wetY,
      wCm: wetW,
      dCm: wetD,
    },
    {
      id: 'wc',
      label: p.wcType === 'wallHung' ? 'WC ugradbeni' : 'WC klasični',
      xCm: wcX,
      yCm: wcY,
      wCm: wcW,
      dCm: wcD,
    },
  ]
  if (p.sinkCabinet) {
    fixtures.push({
      id: 'sink',
      label: 'Umivaonik + ormarić',
      xCm: sinkX,
      yCm: sinkY,
      wCm: sinkW,
      dCm: sinkD,
    })
  }
  if (p.boiler) {
    fixtures.push({
      id: 'boiler',
      label: 'Bojler',
      xCm: Math.max(5, Math.min(L - 40, stack - 18)),
      yCm: Math.min(W - 40, wetY + wetD + 5),
      wCm: 35,
      dCm: 35,
    })
  }
  if (p.washingMachine) {
    const washerX = 6
    const washerY = Math.min(W - 70, Math.max(wetY + wetD + 12, sinkY))
    fixtures.push({
      id: 'washer',
      label: 'Veš mašina',
      xCm: washerX,
      yCm: washerY,
      wCm: 60,
      dCm: 60,
    })
  }
  if (p.towelRadiator) {
    fixtures.push({
      id: 'towel',
      label: 'Ljestve radijator',
      xCm: L - 14,
      yCm: Math.min(W - 60, Math.max(wetY + wetD + 20, 80)),
      wCm: 10,
      dCm: 50,
    })
  }

  const wcToStackM = roundTo(Math.abs(wcX + wcW / 2 - stack) / 100, 2)
  const summary = [
    `Najbolji prijedlog izgleda: CAD tlocrt ${roundTo(L)}×${roundTo(W)} cm · vertikala na ${roundTo(stack)} cm`,
    `Kada/tuš uz zadnji zid · umivaonik desno · WC dolje-desno · veš lijevo (ako je uključena)`,
    `Prostor ispred WC ≥ ${MIN_CLEAR_WC_CM} cm · umivaonik ≥ ${MIN_CLEAR_SINK_CM} cm · prolaz ≥ ${MIN_PASSAGE_CM} cm`,
    `Pad kanalizacije ≈ ${FALL_PCT}% (${FALL_PCT} cm/m) · trasa WC→vertikala ${wcToStackM} m`,
    `Mokra zona hidroizolacije do ${Math.min(H, 200)} cm visine`,
  ]

  return {
    lengthCm: L,
    widthCm: W,
    heightCm: H,
    stackPosCm: stack,
    fixtures,
    wcToStackM,
    fallCmPerM: FALL_PCT,
    wetHeightCm: Math.min(H, 200),
    summary,
  }
}

export function applyBathroomLayoutPreset(p: BathroomParams): BathroomParams {
  const layout = resolveBathroomLayout({
    ...p,
    layoutWcXCm: 0,
    layoutWcYCm: 0,
    layoutSinkXCm: 0,
    layoutSinkYCm: 0,
    layoutWetXCm: 0,
    layoutWetYCm: 0,
  })
  const wet = layout.fixtures.find((f) => f.id === 'wet')!
  const wc = layout.fixtures.find((f) => f.id === 'wc')!
  const sink = layout.fixtures.find((f) => f.id === 'sink')
  return {
    ...p,
    layoutWetXCm: wet.xCm,
    layoutWetYCm: wet.yCm,
    layoutWcXCm: wc.xCm,
    layoutWcYCm: wc.yCm,
    layoutSinkXCm: sink?.xCm ?? 0,
    layoutSinkYCm: sink?.yCm ?? 0,
  }
}

function bags25(kg: number): number {
  if (!(kg > 0)) return 0
  return Math.max(1, Math.round(kg / 25))
}

export function calcBathroom(p: BathroomParams): ModuleResult {
  const layout = resolveBathroomLayout(p)
  const waste = Math.max(0, p.wastePercent)
  const floorM2 = (layout.lengthCm / 100) * (layout.widthCm / 100)
  const wallM2 =
    (2 * (layout.lengthCm + layout.widthCm) * layout.heightCm) / 10000 - 1.5 // vrata/prozori okvirno
  const wetWallM2 = (layout.wetHeightCm / 100) * 3.2 // 3 strane tuš/kada zone
  const tileFloor = withWaste(floorM2, TILE_WASTE * 100)
  const tileWall = withWaste(Math.max(0, wallM2 * 0.85), TILE_WASTE * 100)
  const tileTotalM2 = roundTo(tileFloor.totalQty + tileWall.totalQty, 2)

  // Trase vode (m): hladna+topla do mokrih tačaka
  const points = 2 + (p.sinkCabinet ? 1 : 0) + (p.boiler ? 1 : 0) + (p.washingMachine ? 1 : 0)
  const hotColdM = roundTo(points * 2.4 + layout.wcToStackM * 1.2, 1)
  const d20M = roundTo(hotColdM * 0.65, 1)
  const d25M = roundTo(hotColdM * 0.35, 1)
  const pieces20 = Math.max(1, Math.ceil((d20M * 100) / PIPE_STOCK_CM))
  const pieces25 = Math.max(1, Math.ceil((d25M * 100) / PIPE_STOCK_CM))
  // Šipke: Ukupno = packing iz kroja; ostatak = rezerva — ne +1 zbog % otpada
  const buy20 = { cleanQty: pieces20, wasteQty: 0, totalQty: pieces20 }
  const buy25 = { cleanQty: pieces25, wasteQty: 0, totalQty: pieces25 }

  const elbows90 = points * 4
  const elbows45 = points * 2
  const tees = Math.max(2, points)
  const adapters = points * 2
  const angleValves = (p.sinkCabinet ? 2 : 0) + (p.washingMachine ? 2 : 0) + (p.boiler ? 2 : 0) + 2
  const insulationM = roundTo(d20M + d25M, 1)

  // Kanalizacija
  const pvc110M = roundTo(Math.max(1.2, layout.wcToStackM + 0.8), 1)
  const drainPoints =
    1 + (p.sinkCabinet ? 1 : 0) + (p.washingMachine ? 1 : 0) + (p.wetZone ? 1 : 0)
  const pvc50M = roundTo(drainPoints * 1.6 + 1.2, 1)
  const elbows87 = drainPoints * 2
  const elbows45Pvc = drainPoints * 3
  const reducers = 1
  const branches = Math.max(1, drainPoints - 1)

  const hydroArea = roundTo(floorM2 + wetWallM2, 2)
  const hydroKg = withWaste(hydroArea * HYDRO_KG_PER_M2, waste)
  const primerKg = withWaste(hydroArea * PRIMER_KG_PER_M2, waste)
  const tapeM = roundTo(layout.lengthCm / 100 + layout.widthCm / 100 + 8, 1)
  const adhesiveKg = withWaste(tileTotalM2 * ADHESIVE_KG_PER_M2, waste)
  const groutKg = withWaste(tileTotalM2 * GROUT_KG_PER_M2, waste)

  const materials: MaterialLine[] = [
    {
      id: 'ppr-20',
      name: `PPR / Alupex Ø20 mm — šipke ${PIPE_STOCK_CM} cm`,
      unit: 'šipka',
      cleanQty: buy20.cleanQty,
      wasteQty: buy20.wasteQty,
      totalQty: buy20.totalQty,
      wastePercent: waste,
      note: `≈ ${d20M} m · ${piecesPerStock(PIPE_STOCK_CM, PIPE_STOCK_CM)} m/šipka · nabavka ${buy20.totalQty}`,
    },
    {
      id: 'ppr-25',
      name: `PPR / Alupex Ø25 mm — šipke ${PIPE_STOCK_CM} cm`,
      unit: 'šipka',
      cleanQty: buy25.cleanQty,
      wasteQty: buy25.wasteQty,
      totalQty: buy25.totalQty,
      wastePercent: waste,
      note: `≈ ${d25M} m · nabavka ${buy25.totalQty}`,
    },
    {
      id: 'elbow-90',
      name: 'Koljeno PPR 90°',
      unit: 'kom',
      ...qty(elbows90, waste),
      note: 'Hladna/topla razvod',
    },
    {
      id: 'elbow-45',
      name: 'Koljeno PPR 45°',
      unit: 'kom',
      ...qty(elbows45, waste),
    },
    {
      id: 'tee-ppr',
      name: 'T-komad PPR',
      unit: 'kom',
      ...qty(tees, waste),
    },
    {
      id: 'adapter-half',
      name: 'Prelaz PPR ↔ navoj 1/2"',
      unit: 'kom',
      ...qty(Math.ceil(adapters * 0.7), waste),
    },
    {
      id: 'adapter-three-quarter',
      name: 'Prelaz PPR ↔ navoj 3/4"',
      unit: 'kom',
      ...qty(Math.max(2, Math.floor(adapters * 0.3)), waste),
    },
    {
      id: 'angle-valve',
      name: 'Ugaoni ventil',
      unit: 'kom',
      cleanQty: angleValves,
      wasteQty: 0,
      totalQty: angleValves,
      note: 'Umivaonik / bojler / veš / WC',
    },
    {
      id: 'ball-valve',
      name: 'Glavni kuglasti ventil',
      unit: 'kom',
      cleanQty: 1,
      wasteQty: 0,
      totalQty: 1,
      note: 'Ulaz hladne vode',
    },
    {
      id: 'pipe-insulation',
      name: 'Izolacija za cijevi (topla/hladna)',
      unit: 'm',
      ...qty(insulationM, waste),
    },
    {
      id: 'pvc-110',
      name: 'PVC / HT Ø110 mm (WC)',
      unit: 'm',
      ...qty(pvc110M, waste),
      note: `Trasa do vertikale ≈ ${layout.wcToStackM} m · pad ${FALL_PCT}%`,
    },
    {
      id: 'pvc-50',
      name: 'PVC / HT Ø50 mm (tuš/umivaonik/veš)',
      unit: 'm',
      ...qty(pvc50M, waste),
    },
    {
      id: 'pvc-elbow-87',
      name: 'Koljeno PVC 87°',
      unit: 'kom',
      ...qty(elbows87, waste),
      note: 'Izbjegavati oštra 90° na horizontali',
    },
    {
      id: 'pvc-elbow-45',
      name: 'Koljeno PVC 45°',
      unit: 'kom',
      ...qty(elbows45Pvc, waste),
    },
    {
      id: 'pvc-reducer',
      name: 'Redukcija 110/50',
      unit: 'kom',
      cleanQty: reducers,
      wasteQty: 0,
      totalQty: reducers,
    },
    {
      id: 'pvc-branch',
      name: 'Račva / T-komad PVC',
      unit: 'kom',
      ...qty(branches, waste),
    },
    {
      id: 'drain-fixture',
      name: p.drainType === 'channel' ? 'Linijska kanalica' : 'Podni sifon',
      unit: 'kom',
      cleanQty: 1,
      wasteQty: 0,
      totalQty: 1,
      note: 'Tuš / mokra zona',
    },
    {
      id: 'primer',
      name: 'Prajmer za hidroizolaciju',
      unit: 'kg',
      cleanQty: roundTo(primerKg.cleanQty, 1),
      wasteQty: roundTo(primerKg.wasteQty, 1),
      totalQty: roundTo(primerKg.totalQty, 1),
      wastePercent: waste,
    },
    {
      id: 'hydro',
      name: 'Tečna hidroizolacija (2 premaza)',
      unit: 'kg',
      cleanQty: roundTo(hydroKg.cleanQty, 1),
      wasteQty: roundTo(hydroKg.wasteQty, 1),
      totalQty: roundTo(hydroKg.totalQty, 1),
      wastePercent: waste,
      note: `Pod + mokra zona do ${layout.wetHeightCm} cm · ≈ ${hydroArea} m²`,
    },
    {
      id: 'seal-tape',
      name: 'Brtvena traka / manžetne',
      unit: 'm',
      ...qty(tapeM, waste),
      note: 'Uglovi + prolazi cijevi',
    },
    {
      id: 'tiles-floor',
      name: 'Podne pločice',
      unit: 'm²',
      cleanQty: roundTo(tileFloor.cleanQty, 2),
      wasteQty: roundTo(tileFloor.wasteQty, 2),
      totalQty: roundTo(tileFloor.totalQty, 2),
      wastePercent: TILE_WASTE * 100,
      note: `Neto ${roundTo(floorM2, 2)} m² + ${TILE_WASTE * 100}% otpad`,
    },
    {
      id: 'tiles-wall',
      name: 'Zidne pločice',
      unit: 'm²',
      cleanQty: roundTo(tileWall.cleanQty, 2),
      wasteQty: roundTo(tileWall.wasteQty, 2),
      totalQty: roundTo(tileWall.totalQty, 2),
      wastePercent: TILE_WASTE * 100,
      note: `+ ${TILE_WASTE * 100}% otpad`,
    },
    {
      id: 'tile-adhesive',
      name: 'Fleksibilno ljepilo za pločice',
      unit: 'kg',
      cleanQty: roundTo(adhesiveKg.cleanQty, 1),
      wasteQty: roundTo(adhesiveKg.wasteQty, 1),
      totalQty: roundTo(adhesiveKg.totalQty, 1),
      wastePercent: waste,
      note: `≈ ${bags25(adhesiveKg.totalQty)} vreća (25 kg)`,
    },
    {
      id: 'grout',
      name: 'Masa za fugovanje',
      unit: 'kg',
      cleanQty: roundTo(groutKg.cleanQty, 1),
      wasteQty: roundTo(groutKg.wasteQty, 1),
      totalQty: roundTo(groutKg.totalQty, 1),
      wastePercent: waste,
    },
    {
      id: 'silicone',
      name: 'Sanitarni silikon',
      unit: 'kom',
      cleanQty: 3,
      wasteQty: 0,
      totalQty: 3,
      note: 'Uglovi / sanitarije',
    },
  ]

  if (p.floorHeating) {
    materials.push({
      id: 'floor-heat',
      name: 'Podno grijanje — cijev / mat (okvirno)',
      unit: 'm²',
      cleanQty: roundTo(floorM2, 2),
      wasteQty: 0,
      totalQty: roundTo(floorM2, 2),
      note: 'Opciono · usklađeno s hidroizolacijom',
    })
  }

  const cutList: CutListItem[] = [
    {
      id: 'cut-ppr-20',
      label: 'PPR Ø20',
      lengthCm: PIPE_STOCK_CM,
      count: pieces20,
      fromStockCm: PIPE_STOCK_CM,
      perStock: 1,
      note: `Ukupno ≈ ${d20M} m`,
    },
    {
      id: 'cut-ppr-25',
      label: 'PPR Ø25',
      lengthCm: PIPE_STOCK_CM,
      count: pieces25,
      fromStockCm: PIPE_STOCK_CM,
      perStock: 1,
      note: `Ukupno ≈ ${d25M} m`,
    },
    {
      id: 'cut-pvc-110',
      label: 'PVC Ø110',
      lengthCm: roundTo(pvc110M * 100),
      count: 1,
      fromStockCm: roundTo(pvc110M * 100),
    },
    {
      id: 'cut-pvc-50',
      label: 'PVC Ø50',
      lengthCm: roundTo(pvc50M * 100),
      count: 1,
      fromStockCm: roundTo(pvc50M * 100),
    },
  ]

  return {
    materials,
    cutList,
    summary: [
      `Kupatilo ${layout.lengthCm}×${layout.widthCm}×${layout.heightCm} cm`,
      ...layout.summary,
      `Pločice ukupno ≈ ${tileTotalM2} m² · ljepilo ≈ ${bags25(adhesiveKg.totalQty)} vreća (25 kg)`,
    ],
    extras: {
      floorM2: roundTo(floorM2, 2),
      tileTotalM2,
      d20M,
      d25M,
      pvc110M,
      pvc50M,
      wcToStackM: layout.wcToStackM,
      fallCmPerM: FALL_PCT,
      wetHeightCm: layout.wetHeightCm,
      adhesiveBags25: bags25(adhesiveKg.totalQty),
      elbows90,
      elbows87,
      pieces20,
      pieces25,
    },
  }
}

function qty(n: number, waste: number) {
  const q = withPurchase(n, waste)
  return {
    cleanQty: q.cleanQty,
    wasteQty: q.wasteQty,
    totalQty: q.totalQty,
    wastePercent: waste,
  }
}

export function bathroomGeometry(p: BathroomParams) {
  const layout = resolveBathroomLayout(p)
  return {
    lengthCm: layout.lengthCm,
    widthCm: layout.widthCm,
    heightCm: layout.heightCm,
    stackPosCm: layout.stackPosCm,
    fixtures: layout.fixtures,
    doorPosCm: p.doorPosCm,
    doorWidthCm: p.doorWidthCm,
    windowWidthCm: p.windowWidthCm,
    windowPosCm: p.windowPosCm,
    wetZone: p.wetZone,
    drainType: p.drainType,
  }
}
