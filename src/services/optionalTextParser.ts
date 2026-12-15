/**
 * OPCIONI lokalni parser (BHS) — bez AI. Nikad ne blokira ručni unos.
 */

import type {
  FireplaceParams,
  GateFenceParams,
  ModuleId,
  PaintingParams,
} from '../types/project'
import { DEFAULT_SLIDING_GATE } from '../types/project'

export interface ParseResult {
  moduleHint?: ModuleId
  patches: {
    gateFence?: Partial<GateFenceParams>
    fireplace?: Partial<FireplaceParams>
    painting?: Partial<PaintingParams>
  }
  notes: string[]
  usedExternalLlm: false
}

function num(s: string): number {
  return Number(s.replace(',', '.'))
}

function matchNum(text: string, patterns: RegExp[]): number | undefined {
  for (const re of patterns) {
    const m = text.match(re)
    if (m?.[1]) return num(m[1])
  }
  return undefined
}

/** "400x150", "400×150 cm", "4x1.5 m" → cm */
function parsePairCm(text: string): { w?: number; h?: number } {
  const mCm = text.match(/(\d+(?:[.,]\d+)?)\s*[x×]\s*(\d+(?:[.,]\d+)?)\s*cm/i)
  if (mCm) return { w: num(mCm[1]), h: num(mCm[2]) }
  const mBare = text.match(/(?:kapij[ae]?|ograd[ae]?|klizn\w*)\s+(\d+(?:[.,]\d+)?)\s*[x×]\s*(\d+(?:[.,]\d+)?)/i)
  if (mBare) {
    let w = num(mBare[1])
    let h = num(mBare[2])
    // ako izgleda kao metri (npr. 4x1.5)
    if (w <= 12 && h <= 5) {
      w *= 100
      h *= 100
    }
    return { w, h }
  }
  const mM = text.match(/(\d+(?:[.,]\d+)?)\s*[x×]\s*(\d+(?:[.,]\d+)?)\s*m(?![²2])/i)
  if (mM) return { w: num(mM[1]) * 100, h: num(mM[2]) * 100 }
  return {}
}

function detectModule(text: string): ModuleId | undefined {
  const t = text.toLowerCase()
  if (/kamin|ro[sš]tilj|lož|loziste|šamot|shamot|dimnjak|cigl/.test(t)) return 'fireplace'
  if (/kre[cč]|farb|boj|plafon|prostorij|zidov|grund|podlog/.test(t)) return 'painting'
  if (/klizn|kapij|ograd|kril|letv|stub|profil|šark|shark|šina|sina|točki|tocki/.test(t)) {
    return 'gateFence'
  }
  return undefined
}

export function parseProjectHintLocally(text: string): ParseResult {
  const raw = text.trim()
  const notes: string[] = []
  if (!raw) {
    return {
      patches: {},
      notes: ['Unesite tekst ili koristite ručne parametre u formi.'],
      usedExternalLlm: false,
    }
  }

  let moduleHint = detectModule(raw)
  const gateFence: Partial<GateFenceParams> = {}
  const fireplace: Partial<FireplaceParams> = {}
  const painting: Partial<PaintingParams> = {}

  const isSliding = /klizn/i.test(raw)
  const isDouble = /dvokril/i.test(raw)
  const isSingle = /jednokril/i.test(raw)
  const isFence = /ograd/i.test(raw) && !/kapij/i.test(raw)

  if (isSliding || isDouble || isSingle || isFence || /kapij/i.test(raw)) {
    moduleHint = 'gateFence'
  }

  if (moduleHint === 'gateFence') notes.push('Modul: Kapija / Ograda')
  if (moduleHint === 'fireplace') notes.push('Modul: Zidani kamin / Roštilj')
  if (moduleHint === 'painting') notes.push('Modul: Krečenje / Farbanje')

  // Tip kapije — klizna IMA prioritet
  if (isSliding) {
    Object.assign(gateFence, DEFAULT_SLIDING_GATE)
    gateFence.mode = 'sliding'
    notes.push('Režim: klizna kapija (primijenjeni PRO defaulti: ram 60×40, ispuna 20×20, šina ≈2× otvor)')
  } else if (isDouble) {
    gateFence.mode = 'double'
    notes.push('Režim: dvokrilna kapija')
  } else if (isSingle) {
    gateFence.mode = 'single'
    notes.push('Režim: jednokrilna kapija')
  } else if (isFence) {
    gateFence.mode = 'fence'
    notes.push('Režim: ograda')
  }

  const pair = parsePairCm(raw)
  const widthCm =
    pair.w ??
    matchNum(raw, [
      /(?:širina|sirina|otvor)\s*[:=]?\s*(\d+(?:[.,]\d+)?)\s*cm/i,
      /(\d+(?:[.,]\d+)?)\s*cm\s*(?:širina|sirina|otvor)/i,
    ])
  const heightCm =
    pair.h ??
    matchNum(raw, [
      /(?:visina)\s*[:=]?\s*(\d+(?:[.,]\d+)?)\s*cm/i,
      /(\d+(?:[.,]\d+)?)\s*cm\s*(?:visina)/i,
    ])

  // Dimenzije u metrima bez "cm"
  const widthM = matchNum(raw, [/(?:širina|sirina|otvor)\s*[:=]?\s*(\d+(?:[.,]\d+)?)\s*m(?![²2])/i])
  const heightMGate = matchNum(raw, [/(?:visina)\s*[:=]?\s*(\d+(?:[.,]\d+)?)\s*m(?![²2])/i])

  if (widthCm !== undefined) {
    gateFence.widthCm = widthCm
    notes.push(`Širina/otvor: ${widthCm} cm`)
  } else if (widthM !== undefined && moduleHint === 'gateFence') {
    gateFence.widthCm = widthM * 100
    notes.push(`Širina/otvor: ${gateFence.widthCm} cm (iz metara)`)
  }
  if (heightCm !== undefined) {
    gateFence.heightCm = heightCm
    notes.push(`Visina: ${heightCm} cm`)
  } else if (heightMGate !== undefined && moduleHint === 'gateFence') {
    gateFence.heightCm = heightMGate * 100
    notes.push(`Visina: ${gateFence.heightCm} cm (iz metara)`)
  }

  if (isSliding && gateFence.widthCm) {
    gateFence.railLengthCm = round2(gateFence.widthCm * 2)
    notes.push(`Šina/beton: ${gateFence.railLengthCm} cm (2× otvor)`)
  }

  const rail = matchNum(raw, [
    /(?:šina|sina|traka|šina\/traka)\s*[:=]?\s*(\d+(?:[.,]\d+)?)\s*cm/i,
    /(\d+(?:[.,]\d+)?)\s*cm\s*(?:šina|sina|traka)/i,
  ])
  if (rail !== undefined) {
    gateFence.railLengthCm = rail
    notes.push(`Šina: ${rail} cm`)
  }

  const wheels = matchNum(raw, [
    /(\d+)\s*(?:točki[cć]a|tockica|točka|tocka|kotač|kotac)/i,
    /(?:točki[cć]i|tockici)\s*[:=]?\s*(\d+)/i,
  ])
  if (wheels !== undefined) {
    gateFence.wheelCount = Math.max(2, Math.round(wheels))
    notes.push(`Točkići: ${gateFence.wheelCount}`)
  }

  // Profili "60x40", "ram 60x40", "ispuna 20x20"
  const ram = raw.match(/(?:ram|okvir|profil)\s*[:=]?\s*(\d+(?:[.,]\d+)?)\s*[x×]\s*(\d+(?:[.,]\d+)?)/i)
  if (ram) {
    let a = num(ram[1])
    let b = num(ram[2])
    if (a > 15) {
      a /= 10
      b /= 10
    } // mm → cm
    gateFence.frameProfileCm = a
    gateFence.frameThicknessCm = b
    notes.push(`Ram: ${a * 10}×${b * 10} mm`)
  }
  const fill = raw.match(/(?:ispuna|letv\w*|rešetk\w*|resetk\w*)\s*[:=]?\s*(\d+(?:[.,]\d+)?)\s*[x×]\s*(\d+(?:[.,]\d+)?)/i)
  if (fill) {
    let a = num(fill[1])
    let b = num(fill[2])
    if (a > 15) {
      a /= 10
      b /= 10
    }
    gateFence.slatWidthCm = a
    gateFence.slatThicknessCm = b
    notes.push(`Ispuna: ${a * 10}×${b * 10} mm`)
  }

  const wallMm = matchNum(raw, [
    /(?:stijenka|stijenke|debljina)\s*[:=]?\s*(\d+(?:[.,]\d+)?)\s*mm/i,
    /(\d+(?:[.,]\d+)?)\s*mm\s*(?:stijenka|stijenke)/i,
  ])
  if (wallMm !== undefined) {
    gateFence.wallThicknessMm = wallMm
    gateFence.fillWallThicknessMm = wallMm
    notes.push(`Stijenka: ${wallMm} mm`)
  }

  const gap = matchNum(raw, [
    /(?:razmak|korak|međuprostor|meduprostor)\s*[:=]?\s*(\d+(?:[.,]\d+)?)\s*cm/i,
  ])
  if (gap !== undefined) {
    gateFence.slatGapCm = gap
    notes.push(`Razmak/korak: ${gap} cm`)
  }

  if (/horizontal/i.test(raw)) {
    gateFence.slatOrientation = 'horizontal'
    notes.push('Ispuna: horizontalna')
  } else if (/vertikal/i.test(raw)) {
    gateFence.slatOrientation = 'vertical'
    notes.push('Ispuna: vertikalna')
  }

  const stock = matchNum(raw, [
    /(?:šipka|sipka)\s*(?:od|u prodaji|=|:)?\s*(\d+(?:[.,]\d+)?)\s*cm/i,
  ])
  if (stock !== undefined) {
    gateFence.stockLengthCm = stock
    notes.push(`Šipka u prodaji: ${stock} cm`)
  }

  const waste = matchNum(raw, [
    /(?:otpad|rezerva|lom)\s*[:=]?\s*(\d+(?:[.,]\d+)?)\s*%/i,
    /(\d+(?:[.,]\d+)?)\s*%\s*(?:otpada|rezerve|loma)/i,
  ])

  // Kamin
  const depthCm = matchNum(raw, [/(?:dubina)\s*[:=]?\s*(\d+(?:[.,]\d+)?)\s*cm/i])
  if (moduleHint === 'fireplace' || /kamin|ro[sš]tilj/i.test(raw)) {
    moduleHint = 'fireplace'
    if (widthCm !== undefined) {
      fireplace.widthCm = widthCm
      notes.push(`Kamin širina: ${widthCm} cm`)
    }
    if (heightCm !== undefined) {
      fireplace.heightCm = heightCm
      notes.push(`Kamin visina: ${heightCm} cm`)
    }
    if (depthCm !== undefined) {
      fireplace.depthCm = depthCm
      notes.push(`Kamin dubina: ${depthCm} cm`)
    }
  }

  // Krečenje
  if (moduleHint === 'painting' || /kre[cč]|farb|boj/i.test(raw)) {
    moduleHint = 'painting'
    const lengthM = matchNum(raw, [/(?:dužina|duzina|duljina)\s*[:=]?\s*(\d+(?:[.,]\d+)?)\s*m/i])
    const widthMRoom = matchNum(raw, [/(?:širina|sirina)\s*[:=]?\s*(\d+(?:[.,]\d+)?)\s*m/i])
    const heightM = matchNum(raw, [/(?:visina)\s*[:=]?\s*(\d+(?:[.,]\d+)?)\s*m/i])
    const coats = matchNum(raw, [/(\d+)\s*(?:ruke|ruku|sloja)/i])
    if (lengthM !== undefined) {
      painting.roomLengthM = lengthM
      painting.useDirectArea = false
      notes.push(`Dužina: ${lengthM} m`)
    }
    if (widthMRoom !== undefined) {
      painting.roomWidthM = widthMRoom
      notes.push(`Širina prostorije: ${widthMRoom} m`)
    }
    if (heightM !== undefined) {
      painting.roomHeightM = heightM
      notes.push(`Visina: ${heightM} m`)
    }
    if (coats !== undefined) {
      painting.coats = Math.max(1, Math.round(coats))
      notes.push(`Ruke: ${painting.coats}`)
    }
  }

  if (waste !== undefined) {
    if (moduleHint === 'fireplace') fireplace.wastePercent = waste
    else if (moduleHint === 'painting') painting.wastePercent = waste
    else gateFence.wastePercent = waste
    notes.push(`Otpad/rezerva: ${waste}%`)
  }

  // Ako je samo "klizna kapija" bez dimenzija — i dalje primijeni tip
  if (isSliding && !notes.some((n) => n.startsWith('Režim: klizna'))) {
    notes.unshift('Režim: klizna kapija')
  }

  const patches: ParseResult['patches'] = {}
  if (Object.keys(gateFence).length) patches.gateFence = gateFence
  if (Object.keys(fireplace).length) patches.fireplace = fireplace
  if (Object.keys(painting).length) patches.painting = painting

  const appliedSomething =
    Object.keys(gateFence).length + Object.keys(fireplace).length + Object.keys(painting).length > 0

  if (!appliedSomething) {
    notes.push('Nije prepoznat pouzdan parametar — koristite ručni unos u formi.')
  } else {
    notes.push('Primijenjeno na formu i 3D scenu. Ručni unos može dodatno korigovati vrijednosti.')
  }

  return { moduleHint, patches, notes, usedExternalLlm: false }
}

function round2(n: number): number {
  return Math.round(n * 100) / 100
}

export async function parseProjectHintOptionalLlm(
  text: string,
  options?: { enableExternalLlm?: boolean },
): Promise<ParseResult> {
  const local = parseProjectHintLocally(text)
  if (!options?.enableExternalLlm) return local
  local.notes.push('Eksterni LLM nije aktivan. Korišten lokalni parser.')
  return local
}
