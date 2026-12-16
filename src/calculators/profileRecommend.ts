import type { GateFenceParams, GateLeafMode } from '../types/project'
import { roundTo } from './waste'

export type ProfileTier = 'L' | 'M' | 'H' | 'XH'

export interface ProfileRecommendation {
  tier: ProfileTier
  tierLabel: string
  reason: string
  /** Vrijednosti za GateFenceParams (cm / mm). */
  values: Pick<
    GateFenceParams,
    | 'postSizeCm'
    | 'postThicknessCm'
    | 'wallThicknessMm'
    | 'frameProfileCm'
    | 'frameThicknessCm'
    | 'slatWidthCm'
    | 'slatThicknessCm'
    | 'fillWallThicknessMm'
    | 'slatGapCm'
    | 'railLengthCm'
    | 'wheelCount'
    | 'hingeCountPerLeaf'
    | 'stockLengthCm'
  >
}

/** mm → cm za naše parametre profila. */
function mm(n: number): number {
  return roundTo(n / 10, 2)
}

/**
 * Deterministička preporuka profila prema tipu i dimenzijama.
 * Pravilo: veći otvor / visina → jači profil i deblja stijenka.
 */
export function recommendGateProfiles(
  mode: GateLeafMode,
  widthCm: number,
  heightCm: number,
): ProfileRecommendation {
  const w = Math.max(50, widthCm)
  const h = Math.max(50, heightCm)
  const area = (w * h) / 10000 // m² aproksimacija

  let tier: ProfileTier
  if (w <= 280 && h <= 140 && area <= 3.5) tier = 'L'
  else if (w <= 420 && h <= 170 && area <= 6.5) tier = 'M'
  else if (w <= 550 && h <= 200 && area <= 10) tier = 'H'
  else tier = 'XH'

  const tierLabel =
    tier === 'L'
      ? 'Laka / standard'
      : tier === 'M'
        ? 'Srednja / standard-plus'
        : tier === 'H'
          ? 'Teška'
          : 'Ekstra teška'

  // Krilo + protivteg ≈ 1,35–1,40 × otvor (ne 2×); XH malo duži rep
  const railFactor = tier === 'XH' ? 1.4 : tier === 'H' ? 1.38 : 1.4
  const railLengthCm = roundTo(w * railFactor)
  const wheelCount = tier === 'L' || tier === 'M' ? 2 : tier === 'H' ? 3 : 4
  const hinges = mode === 'double' ? 3 : mode === 'single' ? 3 : 0

  const byTier: Record<
    ProfileTier,
    Omit<ProfileRecommendation['values'], 'railLengthCm' | 'wheelCount' | 'hingeCountPerLeaf' | 'stockLengthCm'>
  > = {
    L: {
      postSizeCm: mm(60),
      postThicknessCm: mm(60),
      wallThicknessMm: 2,
      frameProfileCm: mm(40),
      frameThicknessCm: mm(40),
      slatWidthCm: mm(20),
      slatThicknessCm: mm(20),
      fillWallThicknessMm: 1.5,
      slatGapCm: 10,
    },
    M: {
      postSizeCm: mm(80),
      postThicknessCm: mm(80),
      wallThicknessMm: 2,
      frameProfileCm: mm(60),
      frameThicknessCm: mm(40),
      slatWidthCm: mm(20),
      slatThicknessCm: mm(20),
      fillWallThicknessMm: 1.5,
      slatGapCm: 8,
    },
    H: {
      postSizeCm: mm(100),
      postThicknessCm: mm(100),
      wallThicknessMm: 3,
      frameProfileCm: mm(80),
      frameThicknessCm: mm(40),
      slatWidthCm: mm(25),
      slatThicknessCm: mm(25),
      fillWallThicknessMm: 2,
      slatGapCm: 8,
    },
    XH: {
      postSizeCm: mm(120),
      postThicknessCm: mm(120),
      wallThicknessMm: 3,
      frameProfileCm: mm(80),
      frameThicknessCm: mm(60),
      slatWidthCm: mm(30),
      slatThicknessCm: mm(30),
      fillWallThicknessMm: 2,
      slatGapCm: 6,
    },
  }

  // Ograda: lakši ram, isti stubovi po tieru
  const base = { ...byTier[tier] }
  if (mode === 'fence') {
    base.frameProfileCm = Math.min(base.frameProfileCm, mm(40))
    base.frameThicknessCm = Math.min(base.frameThicknessCm, mm(40))
    base.slatGapCm = Math.max(6, base.slatGapCm - 2)
  }

  // Klizna: uvijek metalna ispuna tipa cijevi, šina i točkići
  if (mode === 'sliding') {
    // M tier je tipičan za 400×150
    if (tier === 'L') {
      base.frameProfileCm = mm(50)
      base.frameThicknessCm = mm(30)
    }
  }

  const reason =
    mode === 'sliding'
      ? `Klizna kapija ${roundTo(w)}×${roundTo(h)} cm → klasa ${tier} (${tierLabel}): jači stub/ram pri većem otvoru; šina ≈ ${railFactor}× otvor (krilo+rep), točkići ${wheelCount}.`
      : mode === 'fence'
        ? `Ograda ${roundTo(w)}×${roundTo(h)} cm → klasa ${tier}: stubovi i ispuna usklađeni s dužinom i visinom.`
        : `Kapija ${roundTo(w)}×${roundTo(h)} cm → klasa ${tier} (${tierLabel}): profil i stijenka prema površini/otvoru.`

  return {
    tier,
    tierLabel,
    reason,
    values: {
      ...base,
      railLengthCm: mode === 'sliding' ? railLengthCm : 0,
      wheelCount: mode === 'sliding' ? wheelCount : 2,
      hingeCountPerLeaf: hinges,
      stockLengthCm: w > 500 || h > 200 ? 600 : 600,
    },
  }
}

/** Primijeni preporuku na postojeće parametre (zadrži mode, orijentaciju, otpad, dimenzije). */
export function applyProfileRecommendation(
  current: GateFenceParams,
  rec?: ProfileRecommendation,
): GateFenceParams {
  const r = rec ?? recommendGateProfiles(current.mode, current.widthCm, current.heightCm)
  return {
    ...current,
    ...r.values,
  }
}

/** Da li trenutni profili odgovaraju auto-preporuci (tolerancija 0.05 cm / 0.05 mm). */
export function profilesMatchRecommendation(p: GateFenceParams): boolean {
  const rec = recommendGateProfiles(p.mode, p.widthCm, p.heightCm).values
  const keys = Object.keys(rec) as Array<keyof typeof rec>
  return keys.every((k) => {
    const a = p[k]
    const b = rec[k]
    if (typeof a !== 'number' || typeof b !== 'number') return a === b
    return Math.abs(a - b) < 0.06
  })
}
