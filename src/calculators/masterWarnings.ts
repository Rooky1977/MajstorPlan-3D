import type { ProjectState } from '../types/project'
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
  return []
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
