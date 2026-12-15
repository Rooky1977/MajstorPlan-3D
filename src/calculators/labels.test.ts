import { describe, expect, it } from 'vitest'
import { pipeLabel, piecesPerStock, slatLabel, stocksForPieces } from './labels'

describe('PRO labels and nesting', () => {
  it('formats pipe and slat labels', () => {
    expect(pipeLabel(8, 8, 2)).toBe('Cijev 80×80×2.0 mm')
    expect(slatLabel(8, 2)).toBe('Letva 80×20 mm')
  })

  it('nests pieces into stock bars', () => {
    expect(piecesPerStock(180, 600)).toBe(3)
    expect(stocksForPieces(7, 180, 600)).toBe(3)
    expect(stocksForPieces(0, 180, 600)).toBe(0)
  })
})
