import { describe, expect, it } from 'vitest'
import { mergeSuggestedBihPrices, suggestBihUnitPriceKm } from './bihPrices'

describe('bihPrices', () => {
  it('suggests electrical and bathroom unit prices', () => {
    expect(suggestBihUnitPriceKm('mat-cable-25')).toBe(2.6)
    expect(suggestBihUnitPriceKm('mat-rcd')).toBe(55)
    expect(suggestBihUnitPriceKm('mat-ppr-20')).toBe(9.5)
    expect(suggestBihUnitPriceKm('rec-elec-tape')).toBe(3.5)
  })

  it('merge does not overwrite existing prices', () => {
    const merged = mergeSuggestedBihPrices(['mat-cable-25', 'mat-rcd'], {
      'mat-cable-25': 9.99,
    })
    expect(merged['mat-cable-25']).toBe(9.99)
    expect(merged['mat-rcd']).toBe(55)
  })
})
