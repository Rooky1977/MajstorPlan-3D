import type { ModuleResult, ProjectState } from '../types/project'
import { moduleLabel } from '../calculators'

/** Decimalna tačka → zarez u tekstu (napomene/nazivi), da Excel ne napravi „jul.56”. */
function localizeDecimalDots(value: string): string {
  // Ne diraj ISO datume (…00.000Z) ni čiste vremenske oznake
  if (/^\d{4}-\d{2}-\d{2}/.test(value.trim()) || /T\d{2}:\d{2}:\d{2}/.test(value)) {
    return value
  }
  return value.replace(/(\d+)\.(\d+)/g, '$1,$2')
}

function escapeCsv(value: string): string {
  const localized = localizeDecimalDots(value)
  // Uvijek navodnici za tekst s zarezom / specijalnim znakovima (EU CSV)
  if (/[;"\n\r,]/.test(localized) || /\d+[.,]\d+/.test(localized)) {
    return `"${localized.replace(/"/g, '""')}"`
  }
  return localized
}

/**
 * Broj za CSV (bs/hr/sr Excel): zarez kao decimalni separator, uvijek u navodnicima.
 * Sprečava da Excel tumači 1.68 / 8.5 kao datum („8.maj”, „jul.56”…).
 */
export function formatCsvNumber(n: number): string {
  if (!Number.isFinite(n)) return '"0"'
  const rounded = Math.round(n * 1e6) / 1e6
  const raw = Number.isInteger(rounded)
    ? String(rounded)
    : String(rounded)
        .replace(/(\.\d*?[1-9])0+$/, '$1')
        .replace(/\.0+$/, '')
        .replace('.', ',')
  return `"${raw}"`
}

/** CSV sa ; separatorom — Excel-friendly za BH/HR/RS locale. */
export function buildCsv(project: ProjectState, result: ModuleResult): string {
  const lines: string[] = []
  lines.push(['Projekat', project.name].map(escapeCsv).join(';'))
  lines.push(['Modul', moduleLabel(project.moduleId)].map(escapeCsv).join(';'))
  lines.push(['Ažurirano', project.updatedAt].map(escapeCsv).join(';'))
  lines.push('')
  lines.push(
    ['Materijal', 'Jedinica', 'Čisto', 'Otpad/rezerva', 'Ukupno nabavka', 'Napomena']
      .map(escapeCsv)
      .join(';'),
  )
  for (const m of result.materials) {
    lines.push(
      [
        escapeCsv(m.name),
        escapeCsv(m.unit),
        formatCsvNumber(m.cleanQty),
        formatCsvNumber(m.wasteQty),
        formatCsvNumber(m.totalQty),
        escapeCsv(m.note ?? ''),
      ].join(';'),
    )
  }
  lines.push('')
  lines.push(
    ['Krojna lista / stavka', 'Dužina/vrijednost', 'Komada', 'Iz šipke (cm)', 'Napomena']
      .map(escapeCsv)
      .join(';'),
  )
  for (const c of result.cutList) {
    lines.push(
      [
        escapeCsv(c.label),
        formatCsvNumber(c.lengthCm),
        formatCsvNumber(c.count),
        formatCsvNumber(c.fromStockCm),
        escapeCsv(c.note ?? ''),
      ].join(';'),
    )
  }
  return lines.join('\n')
}

export function downloadCsv(project: ProjectState, result: ModuleResult): void {
  const csv = '\uFEFF' + buildCsv(project, result)
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${sanitizeFileName(project.name)}-specifikacija.csv`
  a.rel = 'noopener'
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 2000)
}

function sanitizeFileName(name: string): string {
  return name.replace(/[^\w\-čćžšđČĆŽŠĐ ]+/gi, '').trim().replace(/\s+/g, '-') || 'projekat'
}
