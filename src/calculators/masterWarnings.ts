import type { ProjectState } from '../types/project'
import { resolveBathroomLayout } from './bathroom'
import { resolveElectricalCircuits } from './electrical'
import { effectivePostEmbedDepthCm, effectiveStripDepthCm } from './gateFence'
import { resolveFireplaceLayout } from './fireplace'
import { recommendGateProfiles } from './profileRecommend'
import { roundTo } from './waste'

export type WarningSeverity = 'warn' | 'info'

export interface MasterWarning {
  id: string
  severity: WarningSeverity
  message: string
}

/** Preporučeni minimum dubine trake (standard 25×30 cm). */
const MIN_STRIP_DEPTH_CM = 30
const MIN_POST_EMBED_CM = 60
const MIN_LAMB_FIREBOX_W_CM = 110
const MIN_LINTEL_BEARING_CM = 15

export function buildMasterWarnings(state: ProjectState): MasterWarning[] {
  if (state.moduleId === 'gateFence') return gateWarnings(state)
  if (state.moduleId === 'fireplace') return fireplaceWarnings(state)
  if (state.moduleId === 'painting') return paintingWarnings(state)
  if (state.moduleId === 'bathroom') return bathroomWarnings(state)
  if (state.moduleId === 'electrical') return electricalWarnings(state)
  return []
}

function bathroomWarnings(state: ProjectState): MasterWarning[] {
  const p = state.bathroom
  const layout = resolveBathroomLayout(p)
  const out: MasterWarning[] = []
  if (layout.fallCmPerM + 1e-9 < 1.5) {
    out.push({
      id: 'bath-fall-low',
      severity: 'warn',
      message: `Pad kanalizacije ${layout.fallCmPerM}% je ispod preporučenih 1,5–2% (1,5–2 cm/m za Ø50/Ø110).`,
    })
  } else {
    out.push({
      id: 'bath-fall-ok',
      severity: 'info',
      message: `Planirani pad kanalizacije ≈ ${layout.fallCmPerM} cm/m — držati min. 1,5–2% na Ø50/Ø110.`,
    })
  }
  if (layout.wcToStackM > 3.5) {
    out.push({
      id: 'bath-wc-run-long',
      severity: 'warn',
      message: `Trasa WC→vertikala ≈ ${layout.wcToStackM} m — preporučuje se odušak / provjetravanje ako nema bliske vertikale.`,
    })
  }
  if (layout.wetHeightCm + 1e-9 < 200) {
    out.push({
      id: 'bath-hydro-height',
      severity: 'warn',
      message: `Hidroizolacija tuš zone treba min. 200 cm visine (sada ${layout.wetHeightCm} cm) + manžetne oko cijevi.`,
    })
  } else {
    out.push({
      id: 'bath-sleeves',
      severity: 'warn',
      message:
        'Obavezne manžetne i brtvena traka u tuš zoni + 2 premaza hidroizolacije na podu i mokrim zidovima.',
    })
  }
  return out
}

function electricalWarnings(state: ProjectState): MasterWarning[] {
  const p = state.electrical
  const plan = resolveElectricalCircuits(p)
  const out: MasterWarning[] = []
  if (p.scope === 'bathroom' || p.socketsIp44 > 0) {
    out.push({
      id: 'elec-zones',
      severity: 'warn',
      message:
        'Kupatilo Zone 0/1/2: zabranjene obične utičnice blizu kade/tuša; obavezna FID 30 mA i galvansko izjednačavanje potencijala na metal / kanalicu.',
    })
  }
  if (plan.circuits.some((c) => c.dedicated)) {
    out.push({
      id: 'elec-dedicated',
      severity: 'info',
      message:
        'Potrošači preko ≈2 kW (bojler, veš, pećnica, klima, indukcija) moraju biti na zasebnim krugovima — već razdvojeno u specifikaciji.',
    })
  }
  out.push({
    id: 'elec-deep-boxes',
    severity: 'info',
    message: 'Preporuka: duboke dozne Ø60 mm radi lakšeg spajanja (WAGO) u zidu.',
  })
  return out
}

function paintingWarnings(state: ProjectState): MasterWarning[] {
  const p = state.painting
  if (!p.drywallEnabled) return []
  const out: MasterWarning[] = []
  const spacing = p.drywallCdSpacingCm || 40
  if (Math.abs(spacing - 40) > 1e-6) {
    out.push({
      id: 'drywall-cd-spacing',
      severity: 'warn',
      message: `Razmak CD profila je ${roundTo(spacing)} cm — preporuka za GKP je 40 cm (stabilnost i spojevi ploča).`,
    })
  }
  out.push({
    id: 'drywall-wall-joint',
    severity: 'warn',
    message:
      'Spoj GKP sa starim zidom: zaptivna traka na UD + bandaž/mrežica i glet — spriječava pukotine na spoju. CD stubići na 40 cm razmaka.',
  })
  if (p.drywallSides === 1) {
    out.push({
      id: 'drywall-single-side',
      severity: 'info',
      message:
        'Jednostrana obloga — druga strana ostaje otvorena ili postojeći zid; za pregradni zid uključi obostrano.',
    })
  }
  return out
}

function gateWarnings(state: ProjectState): MasterWarning[] {
  const p = state.gateFence
  const out: MasterWarning[] = []

  if (p.mode === 'sliding') {
    const stripD = effectiveStripDepthCm(p)
    if (stripD + 1e-9 < MIN_STRIP_DEPTH_CM) {
      out.push({
        id: 'gate-strip-shallow',
        severity: 'warn',
        message: `Temeljna traka šine je plića (${roundTo(stripD)} cm) od preporučenih ${MIN_STRIP_DEPTH_CM} cm — rizik od smrzavanja i slijeganja.`,
      })
    }
  }

  const embed = effectivePostEmbedDepthCm(p)
  if (embed + 1e-9 < MIN_POST_EMBED_CM) {
    out.push({
      id: 'gate-post-embed-shallow',
      severity: 'warn',
      message: `Ukop / stopa stuba je plića (${roundTo(embed)} cm) od preporučenih ${MIN_POST_EMBED_CM} cm — rizik od smrzavanja i slijeganja.`,
    })
  }

  const rec = recommendGateProfiles(p.mode, p.widthCm, p.heightCm)
  const rv = rec.values
  const frameThin =
    p.frameProfileCm + 1e-9 < rv.frameProfileCm - 0.5 ||
    p.frameThicknessCm + 1e-9 < rv.frameThicknessCm - 0.5 ||
    p.wallThicknessMm + 1e-9 < rv.wallThicknessMm - 0.2
  if (frameThin && p.widthCm >= 280) {
    out.push({
      id: 'gate-frame-thin',
      severity: 'warn',
      message: `Profil rama (${roundTo(p.frameProfileCm)}×${roundTo(p.frameThicknessCm)} cm, ${roundTo(p.wallThicknessMm)} mm) je tanji od preporuke za raspon ${roundTo(p.widthCm)} cm (klasa ${rec.tier}: ${roundTo(rv.frameProfileCm)}×${roundTo(rv.frameThicknessCm)} cm).`,
    })
  }

  return out
}

function fireplaceWarnings(state: ProjectState): MasterWarning[] {
  const p = state.fireplace
  const layout = resolveFireplaceLayout(p)
  const out: MasterWarning[] = []

  if (layout.lambSpit && layout.fireboxWidthCm + 1e-9 < MIN_LAMB_FIREBOX_W_CM) {
    out.push({
      id: 'fire-lamb-narrow',
      severity: 'warn',
      message: `Ložište za ražanj/janje je usko (${roundTo(layout.fireboxWidthCm)} cm) — preporuka ≥ ${MIN_LAMB_FIREBOX_W_CM} cm.`,
    })
  }

  const bearing = p.brickLengthCm
  if (bearing + 1e-9 < MIN_LINTEL_BEARING_CM) {
    out.push({
      id: 'fire-lintel-bearing',
      severity: 'warn',
      message: `Nadvratnik ima mali oslonac na bočnim zidovima (${roundTo(bearing)} cm) — preporuka min. ${MIN_LINTEL_BEARING_CM}–20 cm po strani.`,
    })
  }

  if (!(p.chamotteThicknessCm > 0)) {
    out.push({
      id: 'fire-no-chamotte',
      severity: 'warn',
      message: 'Nije predviđena šamotna obloga ložišta — vatrostalna obloga je obavezna za trajnost ložišta.',
    })
  }

  return out
}
