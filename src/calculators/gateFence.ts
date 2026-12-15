import type { CutListItem, GateFenceParams, MaterialLine, ModuleResult } from '../types/project'
import { ceilPieces, roundTo, stockBarsNeeded, withWaste } from './waste'

function leafCount(mode: GateFenceParams['mode']): number {
  if (mode === 'double') return 2
  return 1
}

function openingWidth(p: GateFenceParams): number {
  // Dvije bočne stube uvijek; širina otvora = ukupna širina − stubovi
  return Math.max(0, p.widthCm - 2 * p.postSizeCm)
}

function leafWidth(p: GateFenceParams): number {
  const leaves = leafCount(p.mode)
  const opening = openingWidth(p)
  if (p.mode === 'fence') return opening
  // Mali razmak između krila (1 cm) kod dvokrilne
  const midGap = p.mode === 'double' ? 1 : 0
  return Math.max(0, (opening - midGap) / leaves)
}

function framePerimeterPerLeaf(p: GateFenceParams): number {
  const w = leafWidth(p)
  const h = p.heightCm
  // Vanjski okvir: 2×(širina + visina)
  return 2 * (w + h)
}

function innerSlatCount(p: GateFenceParams): number {
  const innerW = Math.max(0, leafWidth(p) - 2 * p.frameProfileCm)
  const pitch = p.slatWidthCm + p.slatGapCm
  if (pitch <= 0 || innerW <= 0) return 0
  // Koliko letvi staje u unutrašnji prostor (bez preklapanja sa okvirom)
  return Math.max(0, Math.floor((innerW + p.slatGapCm) / pitch))
}

function slatLength(p: GateFenceParams): number {
  return Math.max(0, p.heightCm - 2 * p.frameProfileCm)
}

/** Broj stubova: 2 bočna + međustubovi kod ograde (~svakih 250 cm otvora). */
export function postCount(p: GateFenceParams): number {
  if (p.mode !== 'fence') return 2
  const opening = openingWidth(p)
  const span = 250
  const intermediate = opening > span ? Math.floor(opening / span) : 0
  return 2 + intermediate
}

export function calcGateFence(p: GateFenceParams): ModuleResult {
  const leaves = leafCount(p.mode)
  const posts = postCount(p)
  const postLength = p.heightCm
  const frameTotal = framePerimeterPerLeaf(p) * leaves
  const slatsPerLeaf = innerSlatCount(p)
  const slatTotalLength = slatsPerLeaf * slatLength(p) * leaves
  const hinges = p.mode === 'fence' ? 0 : p.hingeCountPerLeaf * leaves
  // Gruba procjena tiplova/spojeva: 4 ugla okvira + 2 po letvi
  const joints = leaves * (4 + slatsPerLeaf * 2)

  const paintAreaM2 =
    // stubovi (4 strane)
    (posts * 4 * (p.postSizeCm / 100) * (postLength / 100)) +
    // okviri (približno 4 strane profila)
    (frameTotal / 100) * 4 * (p.frameProfileCm / 100) +
    // letve (2 lica)
    (slatsPerLeaf * leaves * (slatLength(p) / 100) * (p.slatWidthCm / 100) * 2)

  const frameWithWaste = withWaste(frameTotal, p.wastePercent)
  const slatWithWaste = withWaste(slatTotalLength, p.wastePercent)
  const postWithWaste = withWaste(posts * postLength, p.wastePercent)

  const frameBars = stockBarsNeeded(frameWithWaste.totalQty, p.stockLengthCm)
  const slatBars = stockBarsNeeded(slatWithWaste.totalQty, p.stockLengthCm)
  const postBars = stockBarsNeeded(postWithWaste.totalQty, p.stockLengthCm)

  const materials: MaterialLine[] = [
    {
      id: 'posts',
      name: `Stubovi ${p.postSizeCm}×${p.postThicknessCm} cm`,
      unit: 'kom',
      cleanQty: posts,
      wasteQty: 0,
      totalQty: posts,
      note: `Dužina ${roundTo(postLength)} cm`,
    },
    {
      id: 'frame-bars',
      name: `Profil okvira ${p.frameProfileCm}×${p.frameThicknessCm} cm`,
      unit: 'šipka',
      ...(() => {
        const clean = stockBarsNeeded(frameTotal, p.stockLengthCm)
        const total = frameBars
        return { cleanQty: clean, wasteQty: Math.max(0, total - clean), totalQty: total }
      })(),
      note: `Čista dužina ${roundTo(frameTotal)} cm · sa otpadom ${roundTo(frameWithWaste.totalQty)} cm · šipka ${p.stockLengthCm} cm`,
    },
    {
      id: 'slats',
      name: `Ispuna / letve ${p.slatWidthCm}×${p.slatThicknessCm} cm`,
      unit: 'šipka',
      ...(() => {
        const clean = stockBarsNeeded(slatTotalLength, p.stockLengthCm)
        const total = slatBars
        return { cleanQty: clean, wasteQty: Math.max(0, total - clean), totalQty: total }
      })(),
      note: `${slatsPerLeaf * leaves} letvi · čista dužina ${roundTo(slatTotalLength)} cm`,
    },
    {
      id: 'post-stock',
      name: 'Materijal stubova (šipke)',
      unit: 'šipka',
      cleanQty: stockBarsNeeded(posts * postLength, p.stockLengthCm),
      wasteQty: Math.max(0, postBars - stockBarsNeeded(posts * postLength, p.stockLengthCm)),
      totalQty: postBars,
      note: `Šipka ${p.stockLengthCm} cm`,
    },
  ]

  if (hinges > 0) {
    materials.push({
      id: 'hinges',
      name: 'Šarke',
      unit: 'kom',
      cleanQty: hinges,
      wasteQty: 0,
      totalQty: hinges,
      note: `${p.hingeCountPerLeaf} po krilu`,
    })
  }

  materials.push({
    id: 'joints',
    name: 'Spojevi / tiplovi (okvirno)',
    unit: 'kom',
    cleanQty: joints,
    wasteQty: ceilPieces(joints * (p.wastePercent / 100)),
    totalQty: joints + ceilPieces(joints * (p.wastePercent / 100)),
  })

  const paint = withWaste(paintAreaM2, p.wastePercent)
  materials.push({
    id: 'paint-area',
    name: 'Površina za farbanje / zaštitu',
    unit: 'm²',
    cleanQty: roundTo(paint.cleanQty, 2),
    wasteQty: roundTo(paint.wasteQty, 2),
    totalQty: roundTo(paint.totalQty, 2),
  })

  const cutList: CutListItem[] = [
    {
      id: 'cut-posts',
      label: 'Stub',
      lengthCm: roundTo(postLength),
      count: posts,
      fromStockCm: p.stockLengthCm,
    },
    {
      id: 'cut-frame-h',
      label: 'Okvir — horizontalni',
      lengthCm: roundTo(leafWidth(p)),
      count: 2 * leaves,
      fromStockCm: p.stockLengthCm,
    },
    {
      id: 'cut-frame-v',
      label: 'Okvir — vertikalni',
      lengthCm: roundTo(p.heightCm),
      count: 2 * leaves,
      fromStockCm: p.stockLengthCm,
    },
  ]

  if (slatsPerLeaf > 0) {
    cutList.push({
      id: 'cut-slats',
      label: 'Letva / ispuna',
      lengthCm: roundTo(slatLength(p)),
      count: slatsPerLeaf * leaves,
      fromStockCm: p.stockLengthCm,
    })
  }

  const modeLabel =
    p.mode === 'single' ? 'Jednokrilna kapija' : p.mode === 'double' ? 'Dvokrilna kapija' : 'Ograda'

  return {
    materials,
    cutList,
    summary: [
      `${modeLabel}: ${roundTo(p.widthCm)} × ${roundTo(p.heightCm)} cm`,
      `Otvor: ${roundTo(openingWidth(p))} cm · širina krila: ${roundTo(leafWidth(p))} cm`,
      `Letvi po krilu/sekciji: ${slatsPerLeaf} · ukupno letvi: ${slatsPerLeaf * leaves}`,
      `Stubovi: ${posts} · otpad/rezerva: ${p.wastePercent}%`,
    ],
    extras: {
      leafWidthCm: roundTo(leafWidth(p)),
      openingWidthCm: roundTo(openingWidth(p)),
      slatsPerLeaf,
      leaves,
      posts,
      paintAreaM2: roundTo(paintAreaM2, 2),
      hinges,
      joints,
    },
  }
}

/** Geometrija za 3D — isti parametri kao kalkulator. */
export function gateFenceGeometry(p: GateFenceParams) {
  const leaves = leafCount(p.mode)
  const opening = openingWidth(p)
  const lw = leafWidth(p)
  const midGap = p.mode === 'double' ? 1 : 0
  const posts = postCount(p)
  return {
    widthCm: p.widthCm,
    heightCm: p.heightCm,
    postSizeCm: p.postSizeCm,
    frameProfileCm: p.frameProfileCm,
    slatWidthCm: p.slatWidthCm,
    slatGapCm: p.slatGapCm,
    mode: p.mode,
    leaves,
    posts,
    openingWidthCm: opening,
    leafWidthCm: lw,
    midGapCm: midGap,
    slatsPerLeaf: innerSlatCount(p),
    slatLengthCm: slatLength(p),
  }
}
