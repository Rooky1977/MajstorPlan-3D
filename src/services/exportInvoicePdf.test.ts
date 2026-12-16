import { describe, expect, it } from 'vitest'
import { computeModuleResult } from '../calculators'
import {
  DEFAULT_BATHROOM,
  DEFAULT_ELECTRICAL,
  DEFAULT_FIREPLACE,
  DEFAULT_GATE_FENCE,
  DEFAULT_PAINTING,
  type ProjectState,
} from '../types/project'
import { mergeSuggestedBihPrices } from './bihPrices'
import { buildInvoicePrintHtml } from './exportInvoicePdf'

function project(): ProjectState {
  return {
    name: 'Faktura test',
    moduleId: 'bathroom',
    updatedAt: '2026-03-16T12:00:00.000Z',
    gateFence: { ...DEFAULT_GATE_FENCE },
    fireplace: { ...DEFAULT_FIREPLACE },
    painting: { ...DEFAULT_PAINTING },
    bathroom: { ...DEFAULT_BATHROOM },
    electrical: { ...DEFAULT_ELECTRICAL },
    showDimensions: true,
    showLayers: true,
    animationPlaying: false,
    gateOpenPercent: 0,
    layers: {
      gate: true,
      wheelsRail: true,
      postsGuides: true,
      concrete: true,
      dimensions: true,
    },
    gateProfileManual: false,
  }
}

describe('exportInvoicePdf', () => {
  it('builds printable HTML with sections, prices and grand total', () => {
    const state = project()
    const result = computeModuleResult(state)
    const shop = result.shoppingList ?? []
    expect(shop.length).toBeGreaterThan(0)
    const prices = mergeSuggestedBihPrices(
      shop.map((s) => s.id),
      {},
    )
    const html = buildInvoicePrintHtml(state, result, prices, 'KM')
    expect(html).toMatch(/faktura|troškovnik/i)
    expect(html).toContain('UKUPNO MATERIJAL')
    expect(html).toContain('Vodomaterijal')
    expect(html).toContain('KM')
    expect(html).toMatch(/Štampaj|sačuvaj PDF/)
    // Ne sme biti prazan zbir kad ima BiH cijene
    expect(html).not.toMatch(/UKUPNO MATERIJAL: 0 KM/)
  })
})
