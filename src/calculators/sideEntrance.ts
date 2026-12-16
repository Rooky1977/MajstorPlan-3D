/**
 * SSOT za poseban / zaseban / pješački ulaz (vratanca) uz kapiju/ogradu.
 * Jedan izvor dimenzija i količina — parser, calc, 3D/2D, spec, kroj, kupovina.
 */

import type { GateFenceParams } from '../types/project'
import { roundTo } from './waste'

/** Default širina vratanaca (cm) kada tekst ne navede mjeru. */
export const DEFAULT_SIDE_ENTRANCE_WIDTH_CM = 95

/** Razmak između desnog stuba kapije i lijevog stuba ulaza (cm). */
export const SIDE_ENTRANCE_GAP_CM = 12

const CLEARANCE_CM = 1.5

export interface SideEntranceLayout {
  enabled: boolean
  /** Svijetli otvor (cm). */
  openingCm: number
  /** Širina krila (cm). */
  leafWidthCm: number
  /** Visina = visina kapije/ograde. */
  heightCm: number
  posts: number
  /** Dužina stuba ulaza (cm) — usklađena s glavnim. */
  postLengthCm: number
  frameH: number
  frameV: number
  slats: number
  slatLengthCm: number
  hinges: number
  /** Brava / jezičak. */
  locks: number
  /** Kvaka / ručica. */
  handles: number
  /** Razmak od glavne kapije do prvog stuba ulaza. */
  gapCm: number
  /** Ukupna širina bloka ulaza: gap + stub + otvor + stub. */
  blockWidthCm: number
}

/** true ako tekst traži poseban / zaseban / neovisan ulaz ili pješačka vratanca. */
export function detectSideEntranceIntent(text: string): boolean {
  const t = text.toLowerCase()
  return (
    /poseban\s+(?:ulaz|neovisan)|poseban\s+neovisan\s+ulaz/i.test(t) ||
    /poseban\s+ulaz|zaseban\s+ulaz|zasebn\w*\s+ulaz|neovisan\s+ulaz|neovisn\w*\s+ulaz/i.test(t) ||
    /bočn\w*\s+ulaz|bocn\w*\s+ulaz|pješačk\w*\s+(?:ulaz|kapij|vratan)|pjesack\w*\s+(?:ulaz|kapij|vratan)/i.test(
      t,
    ) ||
    /(?:ulaz|kapij)\w*\s+(?:za\s+)?(?:pješake|pjesake)/i.test(t) ||
    /zasebn\w*\s+(?:pješačk\w*|pjesack\w*)\s+kapij/i.test(t) ||
    /vratan\w*|pješačk\w*\s+vrat|pjesack\w*\s+vrat/i.test(t)
  )
}

export function applySideEntranceDefaults(
  gate: GateFenceParams,
  opts?: { widthCm?: number },
): GateFenceParams {
  const widthCm =
    opts?.widthCm && opts.widthCm > 0
      ? opts.widthCm
      : gate.sideEntranceWidthCm > 0
        ? gate.sideEntranceWidthCm
        : DEFAULT_SIDE_ENTRANCE_WIDTH_CM
  return {
    ...gate,
    sideEntrance: true,
    sideEntranceWidthCm: widthCm,
  }
}

export function effectiveSideEntranceWidthCm(p: GateFenceParams): number {
  if (!p.sideEntrance) return 0
  return p.sideEntranceWidthCm > 0 ? p.sideEntranceWidthCm : DEFAULT_SIDE_ENTRANCE_WIDTH_CM
}

export function sideEntranceOpeningCm(p: GateFenceParams): number {
  return effectiveSideEntranceWidthCm(p)
}

export function sideEntranceLeafWidth(p: GateFenceParams): number {
  const opening = sideEntranceOpeningCm(p)
  if (opening <= 0) return 0
  return Math.max(0, opening - CLEARANCE_CM * 2)
}

export function sideEntrancePostCount(p: GateFenceParams): number {
  return p.sideEntrance ? 2 : 0
}

export function sideEntranceHingeCount(p: GateFenceParams): number {
  if (!p.sideEntrance) return 0
  return Math.max(3, p.hingeCountPerLeaf || 3)
}

export function sideEntranceLockCount(p: GateFenceParams): number {
  return p.sideEntrance ? 1 : 0
}

export function sideEntranceHandleCount(p: GateFenceParams): number {
  return p.sideEntrance ? 1 : 0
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

/** Jedan SSOT layout za vratanca — sve potrošače (calc/plan/3D/parser). */
export function resolveSideEntrance(p: GateFenceParams): SideEntranceLayout {
  if (!p.sideEntrance) {
    return {
      enabled: false,
      openingCm: 0,
      leafWidthCm: 0,
      heightCm: p.heightCm,
      posts: 0,
      postLengthCm: 0,
      frameH: 0,
      frameV: 0,
      slats: 0,
      slatLengthCm: 0,
      hinges: 0,
      locks: 0,
      handles: 0,
      gapCm: 0,
      blockWidthCm: 0,
    }
  }
  const openingCm = sideEntranceOpeningCm(p)
  const leafWidthCm = sideEntranceLeafWidth(p)
  const postLengthCm = p.heightCm + (p.mode === 'sliding' ? 20 : 0)
  const gapCm = SIDE_ENTRANCE_GAP_CM
  return {
    enabled: true,
    openingCm: roundTo(openingCm),
    leafWidthCm: roundTo(leafWidthCm),
    heightCm: roundTo(p.heightCm),
    posts: 2,
    postLengthCm: roundTo(postLengthCm),
    frameH: 2,
    frameV: 2,
    slats: sideInnerSlatCount(p),
    slatLengthCm: roundTo(sideSlatLength(p)),
    hinges: sideEntranceHingeCount(p),
    locks: sideEntranceLockCount(p),
    handles: sideEntranceHandleCount(p),
    gapCm,
    blockWidthCm: roundTo(gapCm + p.postSizeCm + openingCm + p.postSizeCm),
  }
}

/** Napomene za parser / sažetak — primijenjeni auto-parametri. */
export function describeSideEntranceParams(layout: SideEntranceLayout): string[] {
  if (!layout.enabled) return []
  return [
    `Poseban / pješački ulaz (vratanca): otvor ${layout.openingCm} × ${layout.heightCm} cm`,
    `Krilo ${layout.leafWidthCm} cm · ${layout.posts} zasebna stuba · šarke ${layout.hinges} · brava ${layout.locks} · kvaka ${layout.handles}`,
    `Blok ulaza (gap+stubovi+otvor): ${layout.blockWidthCm} cm`,
  ]
}
