/**
 * OPCIONI modul — primarni rad je precizan unos parametara u formama.
 * Lokalni deterministički parser (BHS); eksterni LLM nije potreban.
 */

import type {
  FireplaceParams,
  GateFenceParams,
  ModuleId,
  PaintingParams,
} from '../types/project'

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

function detectModule(text: string): ModuleId | undefined {
  const t = text.toLowerCase()
  if (/kamin|ro[sš]tilj|lož[ií]šte|loziste|šamot|shamot|dimnjak|cigl|blok/.test(t)) {
    return 'fireplace'
  }
  if (/kre[cč]|farb|boj|plafon|prostorij|zidov|grund|podlog/.test(t)) {
    return 'painting'
  }
  if (/kapij|ograd|kril|letv|stub|profil|šark|shark/.test(t)) {
    return 'gateFence'
  }
  return undefined
}

/**
 * Lokalni parser — ključne riječi, dimenzije i namjere (bs/hr/sr).
 */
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

  const moduleHint = detectModule(raw)
  if (moduleHint === 'gateFence') notes.push('Modul: Kapija / Ograda')
  if (moduleHint === 'fireplace') notes.push('Modul: Zidani kamin / Roštilj')
  if (moduleHint === 'painting') notes.push('Modul: Krečenje / Farbanje')

  const gateFence: Partial<GateFenceParams> = {}
  const fireplace: Partial<FireplaceParams> = {}
  const painting: Partial<PaintingParams> = {}

  const widthCm = matchNum(raw, [
    /(?:širina|sirina|šir\.?|sir\.?)\s*[:=]?\s*(\d+(?:[.,]\d+)?)\s*cm/i,
    /(\d+(?:[.,]\d+)?)\s*cm\s*(?:širina|sirina)/i,
    /(\d+(?:[.,]\d+)?)\s*[x×]\s*\d+(?:[.,]\d+)?\s*cm/i,
  ])
  const heightCm = matchNum(raw, [
    /(?:visina|vis\.?)\s*[:=]?\s*(\d+(?:[.,]\d+)?)\s*cm/i,
    /(\d+(?:[.,]\d+)?)\s*cm\s*(?:visina|visoko)/i,
    /\d+(?:[.,]\d+)?\s*[x×]\s*(\d+(?:[.,]\d+)?)\s*cm/i,
  ])
  const depthCm = matchNum(raw, [
    /(?:dubina|dub\.?)\s*[:=]?\s*(\d+(?:[.,]\d+)?)\s*cm/i,
    /(\d+(?:[.,]\d+)?)\s*cm\s*(?:dubina)/i,
  ])
  const waste = matchNum(raw, [
    /(?:otpad|rezerva|lom)\s*[:=]?\s*(\d+(?:[.,]\d+)?)\s*%/i,
    /(\d+(?:[.,]\d+)?)\s*%\s*(?:otpada|rezerve|loma)/i,
  ])

  // Kapija / ograda
  if (/dvokril/i.test(raw)) {
    gateFence.mode = 'double'
    notes.push('Režim: dvokrilna kapija')
  } else if (/jednokril/i.test(raw)) {
    gateFence.mode = 'single'
    notes.push('Režim: jednokrilna kapija')
  } else if (/ograd/i.test(raw) && !/kapij/i.test(raw)) {
    gateFence.mode = 'fence'
    notes.push('Režim: ograda')
  }

  if (widthCm !== undefined && (moduleHint === 'gateFence' || moduleHint === undefined)) {
    gateFence.widthCm = widthCm
    notes.push(`Širina: ${widthCm} cm`)
  }
  if (heightCm !== undefined && (moduleHint === 'gateFence' || moduleHint === undefined)) {
    gateFence.heightCm = heightCm
    notes.push(`Visina: ${heightCm} cm`)
  }
  const stock = matchNum(raw, [
    /(?:šipka|sipka|profil)\s*(?:od|u prodaji|=|:)?\s*(\d+(?:[.,]\d+)?)\s*cm/i,
    /(\d+(?:[.,]\d+)?)\s*cm\s*(?:šipka|sipka)/i,
  ])
  if (stock !== undefined) {
    gateFence.stockLengthCm = stock
    notes.push(`Šipka u prodaji: ${stock} cm`)
  }
  const gap = matchNum(raw, [
    /(?:razmak|međuprostor|meduprostor)\s*[:=]?\s*(\d+(?:[.,]\d+)?)\s*cm/i,
  ])
  if (gap !== undefined) {
    gateFence.slatGapCm = gap
    notes.push(`Razmak letvi: ${gap} cm`)
  }

  // Kamin
  if (moduleHint === 'fireplace' || /kamin|ro[sš]tilj/i.test(raw)) {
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
    if (/bez\s+nap/i.test(raw)) {
      fireplace.includeHood = false
      notes.push('Napa: isključena')
    } else if (/sa\s+nap|uklju[cč]i\s+nap/i.test(raw)) {
      fireplace.includeHood = true
      notes.push('Napa: uključena')
    }
    const chim = matchNum(raw, [/(?:dimnjak)\s*[:=]?\s*(\d+(?:[.,]\d+)?)\s*cm/i])
    if (chim !== undefined) {
      fireplace.chimneyHeightCm = chim
      notes.push(`Dimnjak: ${chim} cm`)
    }
  }

  // Krečenje — metri
  const lengthM = matchNum(raw, [
    /(?:dužina|duzina|duljina)\s*[:=]?\s*(\d+(?:[.,]\d+)?)\s*m(?!²|2)/i,
  ])
  const widthM = matchNum(raw, [
    /(?:širina|sirina)\s*[:=]?\s*(\d+(?:[.,]\d+)?)\s*m(?!²|2)/i,
  ])
  const heightM = matchNum(raw, [
    /(?:visina)\s*[:=]?\s*(\d+(?:[.,]\d+)?)\s*m(?!²|2)/i,
  ])
  const coats = matchNum(raw, [
    /(\d+)\s*(?:ruke|ruku|sloja|slojeva)/i,
    /(?:ruke|slojevi)\s*[:=]?\s*(\d+)/i,
  ])
  const area = matchNum(raw, [
    /(\d+(?:[.,]\d+)?)\s*m(?:²|2)/i,
    /(?:kvadratura|površina|povrsina)\s*[:=]?\s*(\d+(?:[.,]\d+)?)/i,
  ])

  if (moduleHint === 'painting' || /kre[cč]|farb|boj/i.test(raw)) {
    if (lengthM !== undefined) {
      painting.roomLengthM = lengthM
      painting.useDirectArea = false
      notes.push(`Prostorija dužina: ${lengthM} m`)
    }
    if (widthM !== undefined) {
      painting.roomWidthM = widthM
      painting.useDirectArea = false
      notes.push(`Prostorija širina: ${widthM} m`)
    }
    if (heightM !== undefined) {
      painting.roomHeightM = heightM
      notes.push(`Prostorija visina: ${heightM} m`)
    }
    if (coats !== undefined) {
      painting.coats = Math.max(1, Math.round(coats))
      notes.push(`Broj ruku: ${painting.coats}`)
    }
    if (area !== undefined && lengthM === undefined) {
      painting.useDirectArea = true
      painting.wallAreaM2 = area
      notes.push(`Direktna kvadratura zidova: ${area} m²`)
    }
    if (/bez\s+plafon/i.test(raw)) {
      painting.paintCeiling = false
      notes.push('Plafon: ne farbati')
    } else if (/sa\s+plafon|i\s+plafon/i.test(raw)) {
      painting.paintCeiling = true
      notes.push('Plafon: uključen')
    }
    if (/bez\s+grund|bez\s+podlog/i.test(raw)) {
      painting.usePrimer = false
      notes.push('Grund: isključen')
    }
  }

  if (waste !== undefined) {
    if (moduleHint === 'fireplace') fireplace.wastePercent = waste
    else if (moduleHint === 'painting') painting.wastePercent = waste
    else gateFence.wastePercent = waste
    notes.push(`Otpad/rezerva: ${waste}%`)
  }

  const patches: ParseResult['patches'] = {}
  if (Object.keys(gateFence).length) patches.gateFence = gateFence
  if (Object.keys(fireplace).length) patches.fireplace = fireplace
  if (Object.keys(painting).length) patches.painting = painting

  if (notes.length === 0 || (notes.length === 1 && notes[0].startsWith('Modul:'))) {
    notes.push('Nije prepoznat pouzdan parametar — koristite ručni unos u formi.')
  } else {
    notes.push('Provjerite vrijednosti u formi; ručni unos ima prednost.')
  }

  return {
    moduleHint,
    patches,
    notes,
    usedExternalLlm: false,
  }
}

export async function parseProjectHintOptionalLlm(
  text: string,
  options?: { enableExternalLlm?: boolean },
): Promise<ParseResult> {
  const local = parseProjectHintLocally(text)
  if (!options?.enableExternalLlm) return local
  local.notes.push(
    'Eksterni LLM nije aktivan (nema API ključa / nije uključen). Korišten lokalni parser.',
  )
  return local
}
