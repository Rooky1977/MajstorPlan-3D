import type { ModuleResult, ProjectState } from '../types/project'
import { moduleLabel } from '../calculators'

function escapeCsv(value: string | number): string {
  const s = String(value)
  if (/[;"\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`
  return s
}

/** CSV sa ; separatorom — Excel-friendly za BH/HR/RS locale. */
export function buildCsv(project: ProjectState, result: ModuleResult): string {
  const lines: string[] = []
  lines.push(['Projekat', project.name].map(escapeCsv).join(';'))
  lines.push(['Modul', moduleLabel(project.moduleId)].map(escapeCsv).join(';'))
  lines.push(['Ažurirano', project.updatedAt].map(escapeCsv).join(';'))
  lines.push('')
  lines.push(['Materijal', 'Jedinica', 'Čisto', 'Otpad/rezerva', 'Ukupno nabavka', 'Napomena'].map(escapeCsv).join(';'))
  for (const m of result.materials) {
    lines.push(
      [m.name, m.unit, m.cleanQty, m.wasteQty, m.totalQty, m.note ?? '']
        .map(escapeCsv)
        .join(';'),
    )
  }
  lines.push('')
  lines.push(['Krojna lista / stavka', 'Dužina/vrijednost', 'Komada', 'Iz šipke (cm)', 'Napomena'].map(escapeCsv).join(';'))
  for (const c of result.cutList) {
    lines.push(
      [c.label, c.lengthCm, c.count, c.fromStockCm, c.note ?? ''].map(escapeCsv).join(';'),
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
  a.click()
  URL.revokeObjectURL(url)
}

function sanitizeFileName(name: string): string {
  return name.replace(/[^\w\-čćžšđČĆŽŠĐ ]+/gi, '').trim().replace(/\s+/g, '-') || 'projekat'
}
