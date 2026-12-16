import { describe, expect, it } from 'vitest'
import { computeModuleResult } from '../calculators'
import {
  DEFAULT_FIREPLACE,
  DEFAULT_GATE_FENCE,
  DEFAULT_BATHROOM, DEFAULT_ELECTRICAL, DEFAULT_PAINTING,
  type ProjectState,
} from '../types/project'
import { buildCsv, formatCsvNumber } from './exportCsv'

function baseProject(): ProjectState {
  return {
    name: 'CSV test',
    moduleId: 'gateFence',
    updatedAt: '2026-03-15T10:00:00.000Z',
    gateFence: { ...DEFAULT_GATE_FENCE, mode: 'sliding', railLengthCm: 700 },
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

describe('formatCsvNumber', () => {
  it('uses comma decimals and quotes to avoid Excel date parse', () => {
    expect(formatCsvNumber(1.68)).toBe('"1,68"')
    expect(formatCsvNumber(8.5)).toBe('"8,5"')
    expect(formatCsvNumber(2)).toBe('"2"')
    expect(formatCsvNumber(0.08)).toBe('"0,08"')
    expect(formatCsvNumber(7.56)).toBe('"7,56"')
  })
})

describe('buildCsv', () => {
  it('exports semicolon CSV without dotted decimals that Excel turns into dates', () => {
    const project = baseProject()
    const result = computeModuleResult(project)
    const csv = buildCsv(project, result)
    expect(csv).toContain('Materijal;Jedinica')
    expect(csv).toContain('"0,08"')
    expect(csv).toMatch(/Beton — traka šine i temelji stubova;m³;"0,\d+"/)
    expect(csv).toMatch(/gotove vreće betona od 25 kg|vreća cementa \(25 kg\)/)
    // Nazivi profila u CSV: 2.0 → 2,0 (Excel ne smije vidjeti tačku kao datum)
    expect(csv).toMatch(/80×80×2,0/)
    expect(csv).not.toMatch(/80×80×2\.0/)
    expect(csv).toContain('nabavka 9')
    // Numeričke kolone materijala: zarez, u navodnicima (ne 1.68 kao datum)
    for (const line of csv.split('\n')) {
      // Samo redovi specifikacije: Naziv;Jedinica;Čisto;Otpad;Ukupno;...
      if (!/;šipka;|;kom;|;m³;|;m²;|;komplet;/.test(line)) continue
      if (line.startsWith('nabavka;') || line.startsWith('preporučeno;') || line.startsWith('FFD;')) {
        continue
      }
      const cols = line.split(';')
      for (const col of cols.slice(2, 5)) {
        expect(col.startsWith('"')).toBe(true)
        expect(col).not.toMatch(/^"\d+\.\d+"$/)
      }
    }
    expect(csv).toContain('Plan rezanja')
    expect(csv).toContain('Kupovina')
    expect(csv).toMatch(/Majstorska upozorenja/)
    expect(csv.split('\n').some((l) => l.includes('šipka') && /80×80|Cijev/.test(l))).toBe(true)
    // Samo šipka red za stub profil, ne i kom u nabavci
    expect(result.materials.filter((m) => /80×80/.test(m.name) && m.unit === 'kom')).toHaveLength(0)
    expect(result.materials.filter((m) => /80×80/.test(m.name) && m.unit === 'šipka')).toHaveLength(1)
  })
})
