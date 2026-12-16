import type { CutListItem, GateFenceParams, MaterialLine, ModuleResult } from '../types/project'
import { appendConcreteBagsNote } from './concreteBags'
import { pipeLabel, piecesPerStock, slatLabel, stocksForPieces } from './labels'
import { roundTo, withPurchase, withWaste } from './waste'

const CLEARANCE_CM = 1.5
const MID_GAP_CM = 1.5

function leafCount(mode: GateFenceParams['mode']): number {
  if (mode === 'double') return 2
  return 1
}

export function openingWidth(p: GateFenceParams): number {
  if (p.mode === 'sliding') return Math.max(0, p.widthCm)
  return Math.max(0, p.widthCm - 2 * p.postSizeCm)
}

export function effectiveRailLength(p: GateFenceParams): number {
  if (p.railLengthCm > 0) return p.railLengthCm
  return roundTo(openingWidth(p) * 2)
}

export function leafWidth(p: GateFenceParams): number {
  const opening = openingWidth(p)
  if (p.mode === 'fence') return opening
  if (p.mode === 'sliding') {
    // Krilo ≈ otvor + preklop na stub (~postSize)
    return opening + p.postSizeCm * 0.5
  }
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

/** Podrazumijevana širina posebnog / pješačkog ulaza (cm). */
export const DEFAULT_SIDE_ENTRANCE_WIDTH_CM = 90

/** true ako tekst traži poseban / zaseban / pješački / bočni ulaz uz kapiju. */
export function detectSideEntranceIntent(text: string): boolean {
  const t = text.toLowerCase()
  return (
    /poseban\s+ulaz|zaseban\s+ulaz|zasebn\w*\s+ulaz|neovisan\s+ulaz|neovisn\w*\s+ulaz/i.test(t) ||
    /bočn\w*\s+ulaz|bocn\w*\s+ulaz|pješačk\w*\s+(?:ulaz|kapij)|pjesack\w*\s+(?:ulaz|kapij)/i.test(
      t,
    ) ||
    /(?:ulaz|kapij)\w*\s+(?:za\s+)?(?:pješake|pjesake)/i.test(t) ||
    /zasebn\w*\s+(?:pješačk\w*|pjesack\w*)\s+kapij/i.test(t)
  )
}

export function effectiveSideEntranceWidthCm(p: GateFenceParams): number {
  if (!p.sideEntrance) return 0
  return p.sideEntranceWidthCm > 0 ? p.sideEntranceWidthCm : DEFAULT_SIDE_ENTRANCE_WIDTH_CM
}

/** Svijetli otvor posebnog ulaza (cm); 0 ako isključen. */
export function sideEntranceOpeningCm(p: GateFenceParams): number {
  return effectiveSideEntranceWidthCm(p)
}

/** Širina krila posebnog ulaza (cm). */
export function sideEntranceLeafWidth(p: GateFenceParams): number {
  const opening = sideEntranceOpeningCm(p)
  if (opening <= 0) return 0
  return Math.max(0, opening - CLEARANCE_CM * 2)
}

export function sideEntrancePostCount(p: GateFenceParams): number {
  return p.sideEntrance ? 2 : 0
}

function sideInnerSlatCount(p: GateFenceParams): number {
  const lw = sideEntranceLeafWidth(p)
  if (lw <= 0) return 0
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

function sideSlatLength(p: GateFenceParams): number {
  if (p.slatOrientation === 'vertical') {
    return Math.max(0, p.heightCm - 2 * p.frameProfileCm)
  }
  return Math.max(0, sideEntranceLeafWidth(p) - 2 * p.frameProfileCm)
}

/** Šarke na posebnom ulazu (klizna glavna nema šarki). */
export function sideEntranceHingeCount(p: GateFenceParams): number {
  if (!p.sideEntrance) return 0
  return Math.max(3, p.hingeCountPerLeaf || 3)
}

export function mainPostCount(p: GateFenceParams): number {
  if (p.mode === 'sliding') return 2 // prihvatni + krajnji/vodilica stub
  if (p.mode !== 'fence') return 2
  const opening = openingWidth(p)
  const intermediate = opening > 250 ? Math.floor(opening / 250) : 0
  return 2 + intermediate
}

export function postCount(p: GateFenceParams): number {
  return mainPostCount(p) + sideEntrancePostCount(p)
}

export function jointCount(
  p: GateFenceParams,
  slatsPerLeaf: number,
  hinges: number,
  sideSlats = 0,
  sideHinges = 0,
): number {
  const leaves = leafCount(p.mode)
  const frameJoints = leaves * 4 * 2
  const slatJoints = leaves * slatsPerLeaf * 2
  const hingeFasteners = hinges * 4
  const wheelFasteners = p.mode === 'sliding' ? p.wheelCount * 4 : 0
  const sideFrameJoints = p.sideEntrance ? 4 * 2 : 0
  const sideSlatJoints = sideSlats * 2
  const sideHingeFasteners = sideHinges * 4
  return (
    frameJoints +
    slatJoints +
    hingeFasteners +
    wheelFasteners +
    sideFrameJoints +
    sideSlatJoints +
    sideHingeFasteners
  )
}

const DEFAULT_STRIP_WIDTH_CM = 35
const DEFAULT_STRIP_DEPTH_CM = 35
const DEFAULT_POST_EMBED_CM = 50
const POST_FOOTING_MARGIN_CM = 10
const MIN_POST_FOOTING_CM = 30

export function effectiveStripWidthCm(p: GateFenceParams): number {
  return p.stripWidthCm > 0 ? p.stripWidthCm : DEFAULT_STRIP_WIDTH_CM
}

export function effectiveStripDepthCm(p: GateFenceParams): number {
  return p.stripDepthCm > 0 ? p.stripDepthCm : DEFAULT_STRIP_DEPTH_CM
}

export function effectivePostFootingWidthCm(p: GateFenceParams): number {
  if (p.postFootingWidthCm > 0) return p.postFootingWidthCm
  return Math.max(MIN_POST_FOOTING_CM, roundTo(p.postSizeCm + POST_FOOTING_MARGIN_CM))
}

export function effectivePostFootingLengthCm(p: GateFenceParams): number {
  if (p.postFootingLengthCm > 0) return p.postFootingLengthCm
  return effectivePostFootingWidthCm(p)
}

export function effectivePostEmbedDepthCm(p: GateFenceParams): number {
  return p.postEmbedDepthCm > 0 ? p.postEmbedDepthCm : DEFAULT_POST_EMBED_CM
}

/** Dužina betonske trake ispod šine (cm); 0 ako nema klizne šine. */
export function foundationStripLengthCm(p: GateFenceParams): number {
  if (p.mode !== 'sliding') return 0
  return effectiveRailLength(p)
}

export function concreteVolumeM3(p: GateFenceParams, posts: number): number {
  const stripLenM = foundationStripLengthCm(p) / 100
  const stripVol =
    stripLenM * (effectiveStripWidthCm(p) / 100) * (effectiveStripDepthCm(p) / 100)
  const fw = effectivePostFootingWidthCm(p) / 100
  const fl = effectivePostFootingLengthCm(p) / 100
  const embedM = effectivePostEmbedDepthCm(p) / 100
  const postVol = posts * fw * fl * embedM
  return stripVol + postVol
}

export function concreteFoundationNote(p: GateFenceParams, posts: number): string {
  const parts: string[] = []
  const stripLen = foundationStripLengthCm(p)
  if (stripLen > 0) {
    parts.push(
      `Traka ${roundTo(effectiveStripWidthCm(p))}×${roundTo(effectiveStripDepthCm(p))} cm · L=${roundTo(stripLen)} cm`,
    )
  }
  const fw = roundTo(effectivePostFootingWidthCm(p))
  const fl = roundTo(effectivePostFootingLengthCm(p))
  const embed = roundTo(effectivePostEmbedDepthCm(p))
  parts.push(`stubovi ${posts}× ${fw}×${fl}×${embed} cm`)
  return parts.join(' · ')
}

function modeLabel(mode: GateFenceParams['mode']): string {
  switch (mode) {
    case 'single':
      return 'Jednokrilna kapija'
    case 'double':
      return 'Dvokrilna kapija'
    case 'fence':
      return 'Ograda'
    case 'sliding':
      return 'Klizna kapija'
    default: {
      const _e: never = mode
      return _e
    }
  }
}

export function calcGateFence(p: GateFenceParams): ModuleResult {
  const leaves = leafCount(p.mode)
  const posts = postCount(p)
  const mainPosts = mainPostCount(p)
  const sidePosts = sideEntrancePostCount(p)
  const postLen = p.heightCm + (p.mode === 'sliding' ? 20 : 0) // stubovi malo više od krila
  const lw = leafWidth(p)
  const slatsPerLeaf = innerSlatCount(p)
  const slatLen = slatLength(p)
  const slatPieces = slatsPerLeaf * leaves
  const frameH = 2 * leaves
  const frameV = 2 * leaves
  const hinges = p.mode === 'fence' || p.mode === 'sliding' ? 0 : p.hingeCountPerLeaf * leaves
  const sideW = sideEntranceLeafWidth(p)
  const sideOpening = sideEntranceOpeningCm(p)
  const sideSlats = sideInnerSlatCount(p)
  const sideSlatLen = sideSlatLength(p)
  const sideHinges = sideEntranceHingeCount(p)
  const sideFrameH = p.sideEntrance ? 2 : 0
  const sideFrameV = p.sideEntrance ? 2 : 0
  const joints = jointCount(p, slatsPerLeaf, hinges, sideSlats, sideHinges)
  const railLen = effectiveRailLength(p)
  const wall = Math.max(0.5, p.wallThicknessMm)
  const fillWall = Math.max(0.5, p.fillWallThicknessMm)

  const postName = pipeLabel(p.postSizeCm, p.postThicknessCm, wall)
  const frameName = pipeLabel(p.frameProfileCm, p.frameThicknessCm, wall)
  const fillName = pipeLabel(p.slatWidthCm, p.slatThicknessCm, fillWall)
  const slatFlatName = slatLabel(p.slatWidthCm, p.slatThicknessCm)

  // Nabavka = broj šipki iz kroja (packing), ne dupli red „kom + šipka”
  // Poseban ulaz dijeli iste profile → isti nabavni redovi, packing sabira dužine.
  const postBars = stocksForPieces(posts, postLen, p.stockLengthCm)
  const frameBars =
    stocksForPieces(frameH, lw, p.stockLengthCm) +
    stocksForPieces(frameV, p.heightCm, p.stockLengthCm) +
    (sideFrameH > 0 ? stocksForPieces(sideFrameH, sideW, p.stockLengthCm) : 0) +
    (sideFrameV > 0 ? stocksForPieces(sideFrameV, p.heightCm, p.stockLengthCm) : 0)
  const slatBars =
    stocksForPieces(slatPieces, slatLen, p.stockLengthCm) +
    (sideSlats > 0 ? stocksForPieces(sideSlats, sideSlatLen, p.stockLengthCm) : 0)

  // Šipke: Čisto = packing; Ukupno = isti broj (ostatak na šipci = rezerva, ne +1 zbog %)
  const postBuy = withPurchase(postBars, p.wastePercent)
  postBuy.totalQty = postBars > 0 ? postBars : 0
  const frameBuy = withPurchase(frameBars, p.wastePercent)
  frameBuy.totalQty = frameBars > 0 ? frameBars : 0
  const slatBuy = withPurchase(slatBars, p.wastePercent)
  slatBuy.totalQty = slatBars > 0 ? slatBars : 0

  const paintAreaM2 =
    posts * 4 * (p.postSizeCm / 100) * (postLen / 100) +
    ((frameH * lw + frameV * p.heightCm) / 100) * 4 * (p.frameProfileCm / 100) +
    slatPieces * (slatLen / 100) * (p.slatWidthCm / 100) * 2 +
    (sideFrameH * sideW + sideFrameV * p.heightCm) / 100 * 4 * (p.frameProfileCm / 100) +
    sideSlats * (sideSlatLen / 100) * (p.slatWidthCm / 100) * 2
  const paint = withWaste(paintAreaM2, p.wastePercent)

  const materials: MaterialLine[] = [
    {
      id: 'post-stock',
      name: `${postName} — šipke ${p.stockLengthCm} cm`,
      unit: 'šipka',
      cleanQty: postBuy.cleanQty,
      wasteQty: postBuy.wasteQty,
      totalQty: postBuy.totalQty,
      wastePercent: p.wastePercent,
      note: p.sideEntrance
        ? `${mainPosts}× stub kapije + ${sidePosts}× stub ulaza · L=${roundTo(postLen)} cm · nabavka ${postBuy.totalQty}`
        : `${posts}× stub L=${roundTo(postLen)} cm · ${piecesPerStock(postLen, p.stockLengthCm)} kom/šipka · nabavka ${postBuy.totalQty}`,
    },
    {
      id: 'frame-bars',
      name: `${frameName} — šipke ${p.stockLengthCm} cm`,
      unit: 'šipka',
      cleanQty: frameBuy.cleanQty,
      wasteQty: frameBuy.wasteQty,
      totalQty: frameBuy.totalQty,
      wastePercent: p.wastePercent,
      note: p.sideEntrance
        ? `Ram kapije ${frameH}×H+${frameV}×V + ulaz ${sideFrameH}×H+${sideFrameV}×V · nabavka ${frameBuy.totalQty}`
        : `Ram: ${frameH}×H + ${frameV}×V · nabavka ${frameBuy.totalQty} šipki`,
    },
    {
      id: 'slats',
      name: `${p.slatWidthCm <= 3 ? fillName : slatFlatName} — šipke ${p.stockLengthCm} cm`,
      unit: 'šipka',
      cleanQty: slatBuy.cleanQty,
      wasteQty: slatBuy.wasteQty,
      totalQty: slatBuy.totalQty,
      wastePercent: p.wastePercent,
      note: p.sideEntrance
        ? `${slatPieces}+${sideSlats} ispuna (kapija+ulaz) · nabavka ${slatBuy.totalQty}`
        : `${slatPieces} ispuna (${p.slatOrientation === 'vertical' ? 'vertikalno' : 'horizontalno'}) · nabavka ${slatBuy.totalQty}`,
    },
  ]

  if (p.mode === 'sliding') {
    const railBuy = withPurchase(1, p.wastePercent)
    materials.push(
      {
        id: 'rail',
        name: `Šina / vodilica (čelik) ${roundTo(railLen)} cm`,
        unit: 'kom',
        cleanQty: railBuy.cleanQty,
        wasteQty: railBuy.wasteQty,
        totalQty: railBuy.totalQty,
        wastePercent: p.wastePercent,
        note: `Tačno ${railBuy.exactTotal} kom · nabavka ${railBuy.totalQty} · ≈ 2× otvor`,
      },
      {
        id: 'wheels',
        name: 'Točkići na ležajevima',
        unit: 'kom',
        cleanQty: Math.max(2, p.wheelCount),
        wasteQty: 0,
        totalQty: Math.max(2, p.wheelCount),
        wastePercent: 0,
        note: 'Ispod donjeg profila',
      },
      {
        id: 'guide',
        name: `Gornja vodilica / prihvatnik ${pipeLabel(4, 4, wall)}`,
        unit: 'kom',
        cleanQty: 1,
        wasteQty: 0,
        totalQty: 1,
        wastePercent: 0,
        note: 'Na stubu prihvata',
      },
      {
        id: 'electro',
        name: 'Elektro materijal / pribor (okvirno)',
        unit: 'komplet',
        cleanQty: 1,
        wasteQty: 0,
        totalQty: 1,
        note: 'Kablovi, osigurači, tipkala — po potrebi',
      },
    )
  }

  const totalHinges = hinges + sideHinges
  if (totalHinges > 0) {
    materials.push({
      id: 'hinges',
      name: 'Šarke (teške)',
      unit: 'kom',
      cleanQty: totalHinges,
      wasteQty: 0,
      totalQty: totalHinges,
      wastePercent: 0,
      note: p.sideEntrance
        ? hinges > 0
          ? `${hinges} na krilu + ${sideHinges} na posebnom ulazu`
          : `${sideHinges} na posebnom / pješačkom ulazu`
        : `${p.hingeCountPerLeaf} po krilu`,
    })
  }

  const concreteClean = concreteVolumeM3(p, posts)
  if (concreteClean > 0) {
    const concrete = withWaste(concreteClean, p.wastePercent)
    const totalM3 = roundTo(concrete.totalQty, 3)
    materials.push({
      id: 'concrete',
      name: 'Beton — traka šine i temelji stubova',
      unit: 'm³',
      cleanQty: roundTo(concrete.cleanQty, 3),
      wasteQty: roundTo(concrete.wasteQty, 3),
      totalQty: totalM3,
      wastePercent: p.wastePercent,
      note: appendConcreteBagsNote(concreteFoundationNote(p, posts), totalM3),
    })
  }

  const jointBuy = withPurchase(joints, p.wastePercent)
  materials.push({
    id: 'joints',
    name: 'Vijci / spojevi',
    unit: 'kom',
    cleanQty: jointBuy.cleanQty,
    wasteQty: jointBuy.wasteQty,
    totalQty: jointBuy.totalQty,
    wastePercent: p.wastePercent,
    note: `Tačno ${jointBuy.exactTotal} · nabavka ${jointBuy.totalQty}`,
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
      label: `${p.slatWidthCm <= 3 ? fillName : slatFlatName} — ispuna`,
      lengthCm: roundTo(slatLen),
      count: slatPieces,
      fromStockCm: p.stockLengthCm,
      perStock: piecesPerStock(slatLen, p.stockLengthCm),
    })
  }

  if (p.sideEntrance && sideW > 0) {
    cutList.push(
      {
        id: 'cut-side-frame-h',
        label: `${frameName} — ulaz horizontalni`,
        lengthCm: roundTo(sideW),
        count: sideFrameH,
        fromStockCm: p.stockLengthCm,
        perStock: piecesPerStock(sideW, p.stockLengthCm),
        note: 'Poseban / pješački ulaz',
      },
      {
        id: 'cut-side-frame-v',
        label: `${frameName} — ulaz vertikalni`,
        lengthCm: roundTo(p.heightCm),
        count: sideFrameV,
        fromStockCm: p.stockLengthCm,
        perStock: piecesPerStock(p.heightCm, p.stockLengthCm),
        note: 'Poseban / pješački ulaz',
      },
    )
    if (sideSlats > 0) {
      cutList.push({
        id: 'cut-side-slats',
        label: `${p.slatWidthCm <= 3 ? fillName : slatFlatName} — ulaz ispuna`,
        lengthCm: roundTo(sideSlatLen),
        count: sideSlats,
        fromStockCm: p.stockLengthCm,
        perStock: piecesPerStock(sideSlatLen, p.stockLengthCm),
        note: 'Poseban / pješački ulaz',
      })
    }
  }

  if (p.mode === 'sliding') {
    cutList.push({
      id: 'cut-rail',
      label: 'Šina',
      lengthCm: roundTo(railLen),
      count: 1,
      fromStockCm: roundTo(railLen),
      note: 'Čelična šina na betonu',
    })
  }

  const summary = [
    `${modeLabel(p.mode)}: otvor/širina ${roundTo(p.widthCm)} × visina ${roundTo(p.heightCm)} cm`,
    p.mode === 'sliding'
      ? `Krilo ${roundTo(lw)} cm · šina ${roundTo(railLen)} cm · točkići ${p.wheelCount}`
      : `Otvor ${roundTo(openingWidth(p))} cm · krilo ${roundTo(lw)} cm`,
    `Ispuna: ${slatPieces} · stubovi: ${posts} · otpad ${p.wastePercent}%`,
    `Ram ${frameName} · ispuna ${p.slatWidthCm <= 3 ? fillName : slatFlatName}`,
  ]
  if (p.sideEntrance) {
    summary.push(
      `Poseban ulaz: otvor ${roundTo(sideOpening)} × ${roundTo(p.heightCm)} cm · krilo ${roundTo(sideW)} cm · ${sidePosts} stubova · šarke ${sideHinges}`,
    )
  }

  return {
    materials,
    cutList,
    summary,
    extras: {
      leafWidthCm: roundTo(lw),
      openingWidthCm: roundTo(openingWidth(p)),
      slatsPerLeaf,
      leaves,
      posts,
      mainPosts,
      sideEntrance: p.sideEntrance ? 1 : 0,
      sideEntranceWidthCm: roundTo(sideOpening),
      sideEntranceLeafWidthCm: roundTo(sideW),
      sideEntrancePosts: sidePosts,
      sideEntranceSlats: sideSlats,
      sideEntranceHinges: sideHinges,
      clearanceCm: p.mode === 'sliding' ? 0 : CLEARANCE_CM,
      midGapCm: p.mode === 'double' ? MID_GAP_CM : 0,
      railLengthCm: roundTo(railLen),
      wheelCount: p.wheelCount,
      paintAreaM2: roundTo(paintAreaM2, 2),
      hinges: totalHinges,
      joints,
      wallThicknessMm: wall,
      fillWallThicknessMm: fillWall,
      concreteVolumeM3: roundTo(concreteClean, 3),
    },
  }
}

export function gateFenceGeometry(p: GateFenceParams) {
  const leaves = leafCount(p.mode)
  const opening = openingWidth(p)
  const lw = leafWidth(p)
  const sideOpening = sideEntranceOpeningCm(p)
  const sideLeaf = sideEntranceLeafWidth(p)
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
    fillWallThicknessMm: p.fillWallThicknessMm,
    mode: p.mode,
    leaves,
    posts: postCount(p),
    mainPosts: mainPostCount(p),
    openingWidthCm: opening,
    leafWidthCm: lw,
    midGapCm: p.mode === 'double' ? MID_GAP_CM : 0,
    clearanceCm: p.mode === 'sliding' ? 0 : CLEARANCE_CM,
    slatsPerLeaf: innerSlatCount(p),
    slatLengthCm: slatLength(p),
    railLengthCm: effectiveRailLength(p),
    wheelCount: Math.max(2, p.wheelCount),
    sideEntrance: p.sideEntrance,
    sideEntranceWidthCm: sideOpening,
    sideEntranceLeafWidthCm: sideLeaf,
    sideEntrancePosts: sideEntrancePostCount(p),
    sideEntranceSlats: sideInnerSlatCount(p),
    sideEntranceHinges: sideEntranceHingeCount(p),
  }
}
