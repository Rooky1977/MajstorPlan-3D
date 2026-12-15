/**
 * OPCIONI modul — primarni rad je precizan unos parametara u formama.
 * Parsiranje teksta je lokalno/determinističko; eksterni LLM nije potreban
 * i nije uključen po defaultu.
 */

import type { GateFenceParams, ModuleId } from '../types/project'

export interface ParseResult {
  moduleHint?: ModuleId
  patches: {
    gateFence?: Partial<GateFenceParams>
  }
  notes: string[]
  usedExternalLlm: false
}

const WIDTH_RE = /(?:širina|sirina)\s*[:=]?\s*(\d+(?:[.,]\d+)?)\s*cm/i
const HEIGHT_RE = /(?:visina)\s*[:=]?\s*(\d+(?:[.,]\d+)?)\s*cm/i
const DOUBLE_RE = /dvokril/i
const SINGLE_RE = /jednokril/i
const FENCE_RE = /ograd/i

function num(s: string): number {
  return Number(s.replace(',', '.'))
}

/**
 * Lokalni fallback parser — izvlači osnovne dimenzije iz slobodnog teksta.
 * Ne zove mrežu i ne koristi AI.
 */
export function parseProjectHintLocally(text: string): ParseResult {
  const notes: string[] = []
  const gateFence: Partial<GateFenceParams> = {}
  let moduleHint: ModuleId | undefined

  if (FENCE_RE.test(text) || /kapij/i.test(text)) {
    moduleHint = 'gateFence'
  } else if (/kamin|roštilj|rostilj/i.test(text)) {
    moduleHint = 'fireplace'
  } else if (/kreč|krec|farb|boj/i.test(text)) {
    moduleHint = 'painting'
  }

  const w = text.match(WIDTH_RE)
  const h = text.match(HEIGHT_RE)
  if (w) {
    gateFence.widthCm = num(w[1])
    notes.push(`Prepoznata širina: ${gateFence.widthCm} cm`)
  }
  if (h) {
    gateFence.heightCm = num(h[1])
    notes.push(`Prepoznata visina: ${gateFence.heightCm} cm`)
  }
  if (DOUBLE_RE.test(text)) {
    gateFence.mode = 'double'
    notes.push('Prepoznat režim: dvokrilna')
  } else if (SINGLE_RE.test(text)) {
    gateFence.mode = 'single'
    notes.push('Prepoznat režim: jednokrilna')
  } else if (FENCE_RE.test(text)) {
    gateFence.mode = 'fence'
    notes.push('Prepoznat režim: ograda')
  }

  if (notes.length === 0) {
    notes.push('Nije prepoznat pouzdan parametar — koristite ručni unos.')
  }

  return {
    moduleHint,
    patches: Object.keys(gateFence).length ? { gateFence } : {},
    notes,
    usedExternalLlm: false,
  }
}

/**
 * Mjesto za opcionalni eksterni LLM poziv.
 * NAMJERNO nije implementiran mrežni poziv — aplikacija radi 100% bez AI-ja.
 * Ako korisnik ručno uključi LLM, ovdje bi se dodao fetch + mapiranje na Partial params.
 */
export async function parseProjectHintOptionalLlm(
  text: string,
  options?: { enableExternalLlm?: boolean },
): Promise<ParseResult> {
  if (!options?.enableExternalLlm) {
    return parseProjectHintLocally(text)
  }

  // Eksterni LLM nije konfiguriran u produkciji ove verzije.
  const local = parseProjectHintLocally(text)
  local.notes.push(
    'Eksterni LLM nije aktivan (nema API ključa / nije uključen). Korišten lokalni parser.',
  )
  return local
}
