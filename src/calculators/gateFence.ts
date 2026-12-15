import type { CutListItem, GateFenceParams, MaterialLine, ModuleResult } from '../types/project'
import { pipeLabel, piecesPerStock, slatLabel, stocksForPieces } from './labels'
import { ceilPieces, roundTo, withWaste } from './waste'

const CLEARANCE_CM = 1.5 // zazor stub ↔ krilo (po strani)
const MID_GAP_CM = 1.5 // razmak između krila

function leafCount(mode: GateFenceParams['mode']): number {
  return mode === 'double' ? 2 : 1
}

export function openingWidth(p: GateFenceParams): number {
  return Math.max(0, p.widthCm - 2 * p.postSizeCm)
}

export function leafWidth(p: GateFenceParams): number {
  const opening = openingWidth(p)
  if (p.mode === 'fence') return opening
  const leaves = leafCount(p.mode)
  const mid = p.mode === 'double' ? MID_GAP_CM : 0
  const usable = Math.max(0, opening - CLEARANCE_CM * 2 - mid)
  return usable / leaves
}

function innerSlatCount(p: GateFenceParams): number {
  const lw = leafWidth(p)
  if (p.slatOrientation === 'vertical') {
    const innerW = Math.max(0, lw - 2 * p.frameProfileCm)
    const pitch = p.slatWidthCm + p.slatGapCm
    if (pitch <= 0 || innerW <= 0) return 0
    return Math.max(0, Math.floor((innerW + p.slatGapCm) / pitch))
  }
  const innerH = Math.max(0, p.heightCm - 2 * p.frameProfileCm)
  const pitch = p.slatWidthCm + p.slatGapCm
  if (pitch <= 0 || innerH <= 0) return 0
  return Math.max(0, Math.floor((innerH + p.slatGapCm) / pitch))
}

function slatLength(p: GateFenceParams): number {
  if (p.slatOrientation === 'vertical') {
    return Math.max(0, p.heightCm - 2 * p.frameProfileCm)
  }
  return Math.max(0, leafWidth(p) - 2 * p.frameProfileCm)
}

export function postCount(p: GateFenceParams): number {
  if (p.mode !== 'fence') return 2
  const opening = openingWidth(p)
  const span = 250
  const intermediate = opening > span ? Math.floor(opening / span) : 0
  return 2 + intermediate
}

/**
 * Spojevi: 4 ugla okvira × 2 vijka + 2 vijka po letvi + 4 vijka po šarki.
 * Deterministički, bez “okvirne” naduvane procjene.
 */
export function jointCount(p: GateFenceParams, slatsPerLeaf: number, hinges: number): number {
  const leaves = leafCount(p.mode)
  const frameJoints = leaves * 4 * 2
  const slatJoints = leaves * slatsPerLeaf * 2
  const hingeFasteners = hinges * 4
  return frameJoints + slatJoints + hingeFasteners
}

export function calcGateFence(p: GateFenceParams): ModuleResult {
  const leaves = leafCount(p.mode)
  const posts = postCount(p)
  const postLen = p.heightCm
  const lw = leafWidth(p)
  const slatsPerLeaf = innerSlatCount(p)
  const slatLen = slatLength(p)
  const slatPieces = slatsPerLeaf * leaves
  const frameH = 2 * leaves // horizontalni
  const frameV = 2 * leaves // vertikalni
  const hinges = p.mode === 'fence' ? 0 : p.hingeCountPerLeaf * leaves
  const joints = jointCount(p, slatsPerLeaf, hinges)

  const wall = Math.max(0.5, p.wallThicknessMm)
  const postName = pipeLabel(p.postSizeCm, p.postThicknessCm, wall)
  const frameName = pipeLabel(p.frameProfileCm, p.frameThicknessCm, wall)
  const slatName = slatLabel(p.slatWidthCm, p.slatThicknessCm)

  const postStocksClean = stocksForPieces(posts, postLen, p.stockLengthCm)
  const postStocksWaste = withWaste(postStocksClean, p.wastePercent)
  const postStocksTotal = ceilPieces(postStocksWaste.totalQty)

  const frameHStocksClean = stocksForPieces(frameH, lw, p.stockLengthCm)
  const frameVStocksClean = stocksForPieces(frameV, p.heightCm, p.stockLengthCm)
  const frameStocksClean = frameHStocksClean + frameVStocksClean
  const frameStocksWaste = withWaste(frameStocksClean, p.wastePercent)
  const frameStocksTotal = ceilPieces(frameStocksWaste.totalQty)

  const slatStocksClean = stocksForPieces(slatPieces, slatLen, p.stockLengthCm)
  const slatStocksWaste = withWaste(slatStocksClean, p.wastePercent)
  const slatStocksTotal = ceilPieces(slatStocksWaste.totalQty)

  // Površina zaštite: stubovi 4 strane + okvir 4 strane + letve 2 lica
  const paintAreaM2 =
    posts * 4 * (p.postSizeCm / 100) * (postLen / 100) +
    (frameH * lw + frameV * p.heightCm) / 100 * 4 * (p.frameProfileCm / 100) +
    slatPieces * (slatLen / 100) * (p.slatWidthCm / 100) * 2
  const paint = withWaste(paintAreaM2, p.wastePercent)

  const materials: MaterialLine[] = [
    {
      id: 'posts',
      name: postName,
      unit: 'kom',
      cleanQty: posts,
      wasteQty: 0,
      totalQty: posts,
      wastePercent: 0,
      note: `Stubovi · L=${roundTo(postLen)} cm · nabavka šipki ispod`,
    },
    {
      id: 'post-stock',
      name: `${postName} — šipke ${p.stockLengthCm} cm`,
      unit: 'šipka',
      cleanQty: postStocksClean,
      wasteQty: Math.max(0, postStocksTotal - postStocksClean),
      totalQty: postStocksTotal,
      wastePercent: p.wastePercent,
      note: `${piecesPerStock(postLen, p.stockLengthCm)} kom/šipka`,
    },
    {
      id: 'frame-bars',
      name: `${frameName} — šipke ${p.stockLengthCm} cm`,
      unit: 'šipka',
      cleanQty: frameStocksClean,
      wasteQty: Math.max(0, frameStocksTotal - frameStocksClean),
      totalQty: frameStocksTotal,
      wastePercent: p.wastePercent,
      note: `Okvir krila · čisto ${frameStocksClean} šipki`,
    },
    {
      id: 'slats',
      name: `${slatName} — šipke ${p.stockLengthCm} cm`,
      unit: 'šipka',
      cleanQty: slatStocksClean,
      wasteQty: Math.max(0, slatStocksTotal - slatStocksClean),
      totalQty: slatStocksTotal,
      wastePercent: p.wastePercent,
      note: `${slatPieces} letvi (${p.slatOrientation === 'vertical' ? 'vertikalno' : 'horizontalno'})`,
    },
  ]

  if (hinges > 0) {
    materials.push({
      id: 'hinges',
      name: 'Šarke (teške)',
      unit: 'kom',
      cleanQty: hinges,
      wasteQty: 0,
      totalQty: hinges,
      wastePercent: 0,
      note: `${p.hingeCountPerLeaf} po krilu`,
    })
  }

  const jointWaste = ceilPieces(joints * (p.wastePercent / 100))
  materials.push({
    id: 'joints',
    name: 'Vijci / spojevi',
    unit: 'kom',
    cleanQty: joints,
    wasteQty: jointWaste,
    totalQty: joints + jointWaste,
    wastePercent: p.wastePercent,
    note: 'Uglovi okvira + letve + šarke',
  })

  materials.push({
    id: 'paint-area',
    name: 'Površina za farbanje / antikorozivnu zaštitu',
    unit: 'm²',
    cleanQty: roundTo(paint.cleanQty, 2),
    wasteQty: roundTo(paint.wasteQty, 2),
    totalQty: roundTo(paint.totalQty, 2),
    wastePercent: p.wastePercent,
  })

  const cutList: CutListItem[] = [
    {
      id: 'cut-posts',
      label: `${postName} — stub`,
      lengthCm: roundTo(postLen),
      count: posts,
      fromStockCm: p.stockLengthCm,
      perStock: piecesPerStock(postLen, p.stockLengthCm),
    },
    {
      id: 'cut-frame-h',
      label: `${frameName} — horizontalni`,
      lengthCm: roundTo(lw),
      count: frameH,
      fromStockCm: p.stockLengthCm,
      perStock: piecesPerStock(lw, p.stockLengthCm),
    },
    {
      id: 'cut-frame-v',
      label: `${frameName} — vertikalni`,
      lengthCm: roundTo(p.heightCm),
      count: frameV,
      fromStockCm: p.stockLengthCm,
      perStock: piecesPerStock(p.heightCm, p.stockLengthCm),
    },
  ]

  if (slatPieces > 0) {
    cutList.push({
      id: 'cut-slats',
      label: `${slatName} — ispuna`,
      lengthCm: roundTo(slatLen),
      count: slatPieces,
      fromStockCm: p.stockLengthCm,
      perStock: piecesPerStock(slatLen, p.stockLengthCm),
      note: p.slatOrientation === 'vertical' ? 'Vertikalne letve' : 'Horizontalne letve',
    })
  }

  const modeLabel =
    p.mode === 'single' ? 'Jednokrilna kapija' : p.mode === 'double' ? 'Dvokrilna kapija' : 'Ograda'

  return {
    materials,
    cutList,
    summary: [
      `${modeLabel}: ${roundTo(p.widthCm)} × ${roundTo(p.heightCm)} cm`,
      `Otvor ${roundTo(openingWidth(p))} cm · krilo ${roundTo(lw)} cm · zazor ${CLEARANCE_CM} cm`,
      `Letvi: ${slatPieces} (${slatsPerLeaf}/krilo) · stubovi: ${posts}`,
      `Otpad/rezerva: ${p.wastePercent}% · stijenka profila: ${wall} mm`,
    ],
    extras: {
      leafWidthCm: roundTo(lw),
      openingWidthCm: roundTo(openingWidth(p)),
      slatsPerLeaf,
      leaves,
      posts,
      clearanceCm: CLEARANCE_CM,
      midGapCm: p.mode === 'double' ? MID_GAP_CM : 0,
      paintAreaM2: roundTo(paintAreaM2, 2),
      hinges,
      joints,
      wallThicknessMm: wall,
    },
  }
}

export function gateFenceGeometry(p: GateFenceParams) {
  const leaves = leafCount(p.mode)
  const opening = openingWidth(p)
  const lw = leafWidth(p)
  return {
    widthCm: p.widthCm,
    heightCm: p.heightCm,
    postSizeCm: p.postSizeCm,
    postThicknessCm: p.postThicknessCm,
    frameProfileCm: p.frameProfileCm,
    frameThicknessCm: p.frameThicknessCm,
    slatWidthCm: p.slatWidthCm,
    slatThicknessCm: p.slatThicknessCm,
    slatGapCm: p.slatGapCm,
    slatOrientation: p.slatOrientation,
    wallThicknessMm: p.wallThicknessMm,
    mode: p.mode,
    leaves,
    posts: postCount(p),
    openingWidthCm: opening,
    leafWidthCm: lw,
    midGapCm: p.mode === 'double' ? MID_GAP_CM : 0,
    clearanceCm: CLEARANCE_CM,
    slatsPerLeaf: innerSlatCount(p),
    slatLengthCm: slatLength(p),
  }
}
