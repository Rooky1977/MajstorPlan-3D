/** Deterministička pravila otpada i zaokruživanja — jedini izvor za sve module. */

export function clampPercent(percent: number): number {
  if (!Number.isFinite(percent) || percent < 0) return 0
  if (percent > 100) return 100
  return percent
}

/** Čista količina + % otpada/rezerve. */
export function withWaste(cleanQty: number, wastePercent: number): {
  cleanQty: number
  wasteQty: number
  totalQty: number
} {
  const clean = Math.max(0, cleanQty)
  const pct = clampPercent(wastePercent)
  const wasteQty = clean * (pct / 100)
  return {
    cleanQty: clean,
    wasteQty,
    totalQty: clean + wasteQty,
  }
}

/** Zaokruži na gore na cijeli komad (nabavka). */
export function ceilPieces(qty: number): number {
  if (!Number.isFinite(qty) || qty <= 0) return 0
  return Math.ceil(qty - 1e-9)
}

/** Zaokruži litre na 1 decimalu nagore (praktična nabavka). */
export function ceilLiters(qty: number): number {
  if (!Number.isFinite(qty) || qty <= 0) return 0
  return Math.ceil(qty * 10 - 1e-9) / 10
}

/** Broj standardnih šipki potrebnih za ukupnu dužinu. */
export function stockBarsNeeded(totalLengthCm: number, stockLengthCm: number): number {
  if (stockLengthCm <= 0 || totalLengthCm <= 0) return 0
  return ceilPieces(totalLengthCm / stockLengthCm)
}

/** Zaokruži na n decimala (prikaz). */
export function roundTo(value: number, decimals = 2): number {
  const f = 10 ** decimals
  return Math.round((value + Number.EPSILON) * f) / f
}

/**
 * Nabavka cijelih komada: zaokruži tačan zbir na najbliži cijeli broj,
 * ali nikad ispod 1 kad postoji čista količina, i nikad ispod čistog cijelog broja.
 * 1 + 8% = 1.08 → 1 kom; 1.65 šipke → 2 šipke.
 */
export function roundPurchase(exactTotal: number, cleanQty = 0): number {
  if (!Number.isFinite(exactTotal) || exactTotal <= 0) return 0
  const nearest = Math.round(exactTotal - 1e-9)
  const floorClean = Math.floor(cleanQty + 1e-9)
  return Math.max(nearest, floorClean, exactTotal > 0 ? 1 : 0)
}

/**
 * Tačna čista količina + decimalni otpad, i nabavka zaokružena na cijeli komad.
 * Čisto + otpad = tačan zbir; Ukupno je zaokružen nabavni broj.
 */
export function withPurchase(
  cleanQty: number,
  wastePercent: number,
): {
  cleanQty: number
  wasteQty: number
  exactTotal: number
  totalQty: number
} {
  const w = withWaste(cleanQty, wastePercent)
  const clean = roundTo(w.cleanQty, 2)
  const exactTotal = roundTo(w.totalQty, 2)
  const wasteQty = roundTo(Math.max(0, exactTotal - clean), 2)
  return {
    cleanQty: clean,
    wasteQty,
    exactTotal,
    totalQty: roundPurchase(w.totalQty, w.cleanQty),
  }
}

/** Tačne šipke iz dužine reza (nije unaprijed zaokruženo na cijelu šipku). */
export function exactBars(count: number, pieceCm: number, stockCm: number): number {
  if (count <= 0 || pieceCm <= 0 || stockCm <= 0) return 0
  return (count * pieceCm) / stockCm
}
