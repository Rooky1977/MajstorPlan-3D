import type { CutListItem } from '../types/project'
import { roundTo } from './waste'

/** Minimalna dužina ostatka koji se smatra iskoristivim za naredne radove. */
export const USABLE_REMNANT_MIN_CM = 45

/** Ista logika kao purchaseProfileBase — lokalno da nema kružnog importa. */
export function packProfileBase(name: string): string {
  return name
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\s*[—-]\s*.*$/, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
}

export interface PackPiece {
  id: string
  label: string
  lengthCm: number
}

export interface PackedBar {
  barIndex: number
  stockCm: number
  usedCm: number
  remnantCm: number
  pieces: PackPiece[]
}

export interface StockPackGroup {
  key: string
  profileLabel: string
  stockCm: number
  bars: PackedBar[]
  /** Ostaci ≥ USABLE_REMNANT_MIN_CM */
  usableRemnants: { barIndex: number; remnantCm: number }[]
  /** Zbir sitnog škarta (< prag) */
  scrapCm: number
}

function expandPieces(cut: CutListItem): PackPiece[] {
  const n = Math.max(0, Math.round(cut.count))
  const len = roundTo(Math.max(0, cut.lengthCm), 2)
  if (n <= 0 || !(len > 0)) return []
  const out: PackPiece[] = []
  for (let i = 0; i < n; i++) {
    out.push({
      id: `${cut.id}#${i + 1}`,
      label: cut.label,
      lengthCm: len,
    })
  }
  return out
}

/**
 * First-Fit Decreasing 1D bin-packing.
 * Komadi duži od šipke idu svaki na svoju „šipku” dužine piece (bez NaN).
 */
export function packFirstFitDecreasing(pieces: PackPiece[], stockCm: number): PackedBar[] {
  const stock = Number.isFinite(stockCm) && stockCm > 0 ? stockCm : 0
  if (pieces.length === 0) return []

  const sorted = [...pieces].sort((a, b) => b.lengthCm - a.lengthCm)
  const bars: { stockCm: number; usedCm: number; pieces: PackPiece[] }[] = []

  for (const piece of sorted) {
    const len = Math.max(0, piece.lengthCm)
    if (!(len > 0)) continue
    const barStock = stock > 0 && len <= stock + 1e-9 ? stock : len
    let placed = false
    if (stock > 0 && len <= stock + 1e-9) {
      for (const bar of bars) {
        if (bar.stockCm === stock && bar.usedCm + len <= stock + 1e-9) {
          bar.pieces.push(piece)
          bar.usedCm = roundTo(bar.usedCm + len, 2)
          placed = true
          break
        }
      }
    }
    if (!placed) {
      bars.push({ stockCm: barStock, usedCm: roundTo(len, 2), pieces: [piece] })
    }
  }

  return bars.map((b, i) => {
    const usedCm = roundTo(b.usedCm, 2)
    const remnantCm = roundTo(Math.max(0, b.stockCm - usedCm), 2)
    return {
      barIndex: i + 1,
      stockCm: b.stockCm,
      usedCm,
      remnantCm,
      pieces: b.pieces,
    }
  })
}

/** Grupiši krojnu listu po profilu + dužini šipke i spakuj FFD. */
export function buildStockPackPlans(cutList: CutListItem[]): StockPackGroup[] {
  const groups = new Map<
    string,
    { profileLabel: string; stockCm: number; pieces: PackPiece[] }
  >()

  for (const cut of cutList) {
    const stockCm = roundTo(Math.max(0, cut.fromStockCm), 2)
    const len = roundTo(Math.max(0, cut.lengthCm), 2)
    // Samo linijski rezi koji se sijeku iz šipke (ili cijeli komad = 1:1)
    if (!(len > 0) || cut.count <= 0) continue
    if (!(stockCm > 0)) continue

    const base = packProfileBase(cut.label) || cut.label.toLowerCase()
    const key = `${base}|${stockCm}`
    const prev = groups.get(key)
    const pieces = expandPieces(cut)
    if (!prev) {
      groups.set(key, {
        profileLabel: cut.label.replace(/\s*[—-]\s*.*$/, '').trim() || cut.label,
        stockCm,
        pieces,
      })
    } else {
      prev.pieces.push(...pieces)
    }
  }

  const plans: StockPackGroup[] = []
  for (const [key, g] of groups) {
    const bars = packFirstFitDecreasing(g.pieces, g.stockCm)
    const usableRemnants: StockPackGroup['usableRemnants'] = []
    let scrapCm = 0
    for (const bar of bars) {
      if (bar.remnantCm + 1e-9 >= USABLE_REMNANT_MIN_CM) {
        usableRemnants.push({ barIndex: bar.barIndex, remnantCm: bar.remnantCm })
      } else {
        scrapCm = roundTo(scrapCm + bar.remnantCm, 2)
      }
    }
    plans.push({
      key,
      profileLabel: g.profileLabel,
      stockCm: g.stockCm,
      bars,
      usableRemnants,
      scrapCm,
    })
  }

  return plans.sort((a, b) => a.profileLabel.localeCompare(b.profileLabel, 'bs'))
}

/** Broj šipki po profilu iz FFD plana. */
export function barsByProfileFromPlans(plans: StockPackGroup[]): Map<string, number> {
  const map = new Map<string, number>()
  for (const g of plans) {
    const base = packProfileBase(g.profileLabel) || g.profileLabel.toLowerCase()
    map.set(base, (map.get(base) ?? 0) + g.bars.length)
  }
  return map
}
