import { ceilPieces, roundTo } from './waste'

/** Tipičan prinos suhe mješavine u vreći 25 kg ≈ 0,0125 m³ (okvirno). */
export const READY_MIX_BAG_KG = 25
export const READY_MIX_YIELD_M3_PER_25KG = 0.0125

/** Okvirna potrošnja cementa za sitni beton / temelje (kg/m³). */
export const CEMENT_KG_PER_M3 = 280

export interface ConcreteBagEstimate {
  volumeM3: number
  readyMixBags25: number
  cementBags25: number
  cementBags50: number
}

/**
 * Orijentacioni preračun zapremine betona (Ukupno m³) u vreće.
 * Nije nabavni red — samo pomoćni brojevi (zavise od proizvođača i terena).
 */
export function estimateConcreteBags(totalM3: number): ConcreteBagEstimate {
  const volumeM3 = Math.max(0, Number.isFinite(totalM3) ? totalM3 : 0)
  const readyMixBags25 =
    volumeM3 > 0 ? ceilPieces(volumeM3 / READY_MIX_YIELD_M3_PER_25KG) : 0
  const cementKg = volumeM3 * CEMENT_KG_PER_M3
  const cementBags25 = volumeM3 > 0 ? ceilPieces(cementKg / 25) : 0
  const cementBags50 = volumeM3 > 0 ? ceilPieces(cementKg / 50) : 0
  return { volumeM3, readyMixBags25, cementBags25, cementBags50 }
}

/**
 * Napomena uz beton: okvirne vreće gotove mješavine + cement (25/50 kg).
 */
export function concreteBagsNote(totalM3: number): string {
  const e = estimateConcreteBags(totalM3)
  if (!(e.volumeM3 > 0)) return ''
  return [
    `≈ ${e.readyMixBags25}× vreća gotovog betona ${READY_MIX_BAG_KG} kg`,
    `ili cement ≈ ${e.cementBags25}×25 kg / ${e.cementBags50}×50 kg`,
    `(okvirno za ${roundTo(e.volumeM3, 3)} m³ — zavisi od deklaracije proizvođača i dubine/debljine iskopa na terenu)`,
  ].join(' · ')
}

/** Spoji osnovnu napomenu dimenzija s orijentacionim vrećama. */
export function appendConcreteBagsNote(baseNote: string, totalM3: number): string {
  const bags = concreteBagsNote(totalM3)
  if (!bags) return baseNote
  if (!baseNote) return bags
  return `${baseNote} · ${bags}`
}
