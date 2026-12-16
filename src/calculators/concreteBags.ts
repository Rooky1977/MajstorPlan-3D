import { roundTo } from './waste'

/** Zaokruži vreće: 0,55×50 → 28; 0,31×65 → 20; 0,04×70 → 3. */
function bagsFromRate(volumeM3: number, bagsPerM3: number): number {
  if (!(volumeM3 > 0)) return 0
  return Math.max(1, Math.round(volumeM3 * bagsPerM3))
}

/** Vreća 25 kg — orijentacioni broj po 1 m³ (nabavka sa rezervom u Ukupno m³). */
export const BAG_KG = 25

/** Beton: ~50 vreća od 25 kg po 1 m³. */
export const CONCRETE_BAGS_PER_M3 = 50

/** Obični zidarski malter: ~60–65 vreća / m³ (koristimo 65). */
export const ORDINARY_MORTAR_BAGS_PER_M3 = 65

/** Vatrostalni malter (šamot): ~65–70 vreća / m³ (koristimo 70). */
export const FIRE_MORTAR_BAGS_PER_M3 = 70

/** Okvirna potrošnja cementa za ručno miješanje (kg/m³). */
export const CEMENT_KG_PER_M3 = 280

/**
 * Iznad ovog volumena napomena stavlja ručno miješanje (cement+agregat) na prvo mjesto;
 * ispod — gotove vreće betona 25 kg.
 */
export const CONCRETE_HAND_MIX_THRESHOLD_M3 = 0.4

/** Okvirna masa agregata (šljunak+pijesak) po 1 m³ betona (t). */
export const AGGREGATE_T_PER_M3 = 1.55

/** @deprecated koristi CONCRETE_BAGS_PER_M3 — zadržano radi starih importa. */
export const READY_MIX_BAG_KG = BAG_KG
/** @deprecated */
export const READY_MIX_YIELD_M3_PER_25KG = 1 / CONCRETE_BAGS_PER_M3
/** @deprecated */
export const MORTAR_BAG_KG = BAG_KG
/** @deprecated */
export const MORTAR_YIELD_M3_PER_25KG = 1 / ORDINARY_MORTAR_BAGS_PER_M3
/** @deprecated */
export const FIRE_MORTAR_YIELD_M3_PER_25KG = 1 / FIRE_MORTAR_BAGS_PER_M3

export type MortarBagKind = 'ordinary' | 'refractory'

export interface ConcreteBagEstimate {
  volumeM3: number
  readyMixBags25: number
  cementBags25: number
  cementBags50: number
  /** Agregat (t) za ručno miješanje. */
  aggregateT: number
  /** true = volumen > 0,40 m³ → prioritet cement+agregat. */
  preferHandMix: boolean
}

export interface MortarBagEstimate {
  volumeM3: number
  bags25: number
  kind: MortarBagKind
}

function safeVolume(totalM3: number): number {
  return Math.max(0, Number.isFinite(totalM3) ? totalM3 : 0)
}

function fmtComma(n: number, digits: number): string {
  return roundTo(n, digits).toFixed(digits).replace('.', ',')
}

/**
 * Orijentacioni preračun betona (Ukupno m³) u vreće 25 kg (~50 / m³).
 * Nije nabavni red — samo napomena uz postojeću m³ stavku.
 */
export function estimateConcreteBags(totalM3: number): ConcreteBagEstimate {
  const volumeM3 = safeVolume(totalM3)
  const readyMixBags25 = bagsFromRate(volumeM3, CONCRETE_BAGS_PER_M3)
  const cementKg = volumeM3 * CEMENT_KG_PER_M3
  const cementBags25 = volumeM3 > 0 ? Math.max(1, Math.round(cementKg / 25)) : 0
  const cementBags50 = volumeM3 > 0 ? Math.max(1, Math.round(cementKg / 50)) : 0
  const aggregateT = volumeM3 > 0 ? roundTo(volumeM3 * AGGREGATE_T_PER_M3, 2) : 0
  const preferHandMix = volumeM3 > CONCRETE_HAND_MIX_THRESHOLD_M3
  return {
    volumeM3,
    readyMixBags25,
    cementBags25,
    cementBags50,
    aggregateT,
    preferHandMix,
  }
}

/**
 * Napomena nabavke betona (jedan red m³ — bez drugog reda vreća):
 * - > 0,40 m³: cement+agregat prvo, gotove vreće kao alternativa
 * - ≤ 0,40 m³: gotove vreće 25 kg prvo
 */
export function concreteBagsNote(totalM3: number): string {
  const e = estimateConcreteBags(totalM3)
  if (!(e.volumeM3 > 0)) return ''
  const hand = `≈ ${e.cementBags25} vreća cementa (${BAG_KG} kg) + ~${fmtComma(e.aggregateT, 2)} t agregata`
  const ready = `≈ ${e.readyMixBags25} gotove vreće betona od ${BAG_KG} kg`
  if (e.preferHandMix) {
    return `${hand} · ili ${ready}`
  }
  return `${ready} · (alternativa: ${hand})`
}

/** Spoji osnovnu napomenu dimenzija s orijentacionim vrećama. */
export function appendConcreteBagsNote(baseNote: string, totalM3: number): string {
  const bags = concreteBagsNote(totalM3)
  if (!bags) return baseNote
  if (!baseNote) return bags
  return `${baseNote} · ${bags}`
}

export function estimateMortarBags(
  totalM3: number,
  kind: MortarBagKind = 'ordinary',
): MortarBagEstimate {
  const volumeM3 = safeVolume(totalM3)
  const rate = kind === 'refractory' ? FIRE_MORTAR_BAGS_PER_M3 : ORDINARY_MORTAR_BAGS_PER_M3
  const bags25 = bagsFromRate(volumeM3, rate)
  return { volumeM3, bags25, kind }
}

export function mortarBagsNote(
  totalM3: number,
  kind: MortarBagKind = 'ordinary',
): string {
  const e = estimateMortarBags(totalM3, kind)
  if (!(e.volumeM3 > 0)) return ''
  const kindLabel = kind === 'refractory' ? 'vatrostalni malter' : 'obični malter'
  return [
    `≈ ${e.bags25} vreća (${BAG_KG} kg)`,
    `${kindLabel}, okvirno za ${roundTo(e.volumeM3, 3)} m³`,
  ].join(' · ')
}

export function appendMortarBagsNote(
  baseNote: string,
  totalM3: number,
  kind: MortarBagKind = 'ordinary',
): string {
  const bags = mortarBagsNote(totalM3, kind)
  if (!bags) return baseNote
  if (!baseNote) return bags
  return `${baseNote} · ${bags}`
}
