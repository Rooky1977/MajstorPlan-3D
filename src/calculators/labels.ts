import { roundTo } from './waste'

/** cm → mm za PRO oznaku profila. */
export function cmToMm(cm: number): number {
  return roundTo(cm * 10, 1)
}

/** Oznaka cijevi/profila: Cijev 80×80×2.0 mm */
export function pipeLabel(widthCm: number, depthCm: number, wallMm: number): string {
  const a = cmToMm(widthCm)
  const b = cmToMm(depthCm)
  const t = roundTo(Math.max(0.5, wallMm), 1).toFixed(1)
  return `Cijev ${fmt(a)}×${fmt(b)}×${t} mm`
}

/** Oznaka ravne letve/lima: Letva 80×20 mm */
export function slatLabel(widthCm: number, thicknessCm: number): string {
  return `Letva ${fmt(cmToMm(widthCm))}×${fmt(cmToMm(thicknessCm))} mm`
}

export function brickLabel(l: number, w: number, h: number): string {
  return `Cigla/blok ${fmt(l)}×${fmt(w)}×${fmt(h)} cm`
}

function fmt(n: number): string {
  return Number.isInteger(n) ? String(n) : String(n)
}

/** Koliko komada dužine pieceCm staje u šipku stockCm (kerf 0). */
export function piecesPerStock(pieceCm: number, stockCm: number): number {
  if (pieceCm <= 0 || stockCm <= 0) return 0
  return Math.floor(stockCm / pieceCm + 1e-9)
}

/** Broj šipki za N komada date dužine. */
export function stocksForPieces(count: number, pieceCm: number, stockCm: number): number {
  const per = piecesPerStock(pieceCm, stockCm)
  if (per <= 0) return count > 0 ? count : 0
  return Math.ceil(count / per)
}
