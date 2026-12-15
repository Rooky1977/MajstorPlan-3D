import type { CutListItem, MaterialLine, ModuleResult } from '../types/project'
import { roundPurchase, roundTo } from './waste'

export interface ValidationIssue {
  code: string
  path: string
  message: string
}

function finiteNonNeg(n: unknown, fallback = 0): number {
  if (typeof n !== 'number' || !Number.isFinite(n)) return fallback
  return n < 0 ? 0 : n
}

function sanitizeText(s: unknown, fallback = ''): string {
  if (typeof s !== 'string') return fallback
  return s.replace(/\s+/g, ' ').trim()
}

/**
 * Normalizira jednu liniju materijala:
 * - bez NaN/Infinity/negativa
 * - clean + waste = exactTotal (prikaz)
 * - Ukupno (totalQty) = nabavka (roundPurchase), ne ceil(1.08)→2
 */
export function normalizeMaterialLine(line: MaterialLine): MaterialLine {
  const unit = sanitizeText(line.unit, 'kom') || 'kom'
  const cleanQty = roundTo(finiteNonNeg(line.cleanQty), 4)
  let wasteQty = roundTo(finiteNonNeg(line.wasteQty), 4)
  const wastePercent =
    line.wastePercent === undefined ? undefined : finiteNonNeg(line.wastePercent)

  // Ako je wastePercent dat a wasteQty očito pogrešan, uskladi.
  if (wastePercent !== undefined && wastePercent > 0 && cleanQty > 0) {
    const expectedWaste = roundTo(cleanQty * (wastePercent / 100), 4)
    if (!Number.isFinite(line.wasteQty) || Math.abs(wasteQty - expectedWaste) > 0.05) {
      wasteQty = expectedWaste
    }
  }

  const exactTotal = roundTo(cleanQty + wasteQty, 4)
  const isPieceLike = /^(kom|komplet|šipka|sipka|pcs|pc)$/i.test(unit)
  let totalQty: number
  if (isPieceLike) {
    totalQty = roundPurchase(exactTotal, cleanQty)
  } else {
    // m, m², L — zadrži tačan zbir, bez lažnog ceil na komade
    const raw = finiteNonNeg(line.totalQty, exactTotal)
    totalQty = roundTo(Number.isFinite(raw) && raw > 0 ? raw : exactTotal, 4)
    // Ukupno ne smije biti manje od čistog
    if (totalQty + 1e-9 < cleanQty) totalQty = cleanQty
  }

  return {
    ...line,
    id: sanitizeText(line.id, 'item') || 'item',
    name: sanitizeText(line.name, 'Stavka') || 'Stavka',
    unit,
    cleanQty,
    wasteQty,
    totalQty,
    wastePercent,
    note: line.note ? sanitizeText(line.note) : line.note,
  }
}

export function normalizeCutListItem(item: CutListItem): CutListItem {
  const lengthCm = roundTo(finiteNonNeg(item.lengthCm), 2)
  const count = Math.max(0, Math.round(finiteNonNeg(item.count)))
  const fromStockCm = roundTo(finiteNonNeg(item.fromStockCm), 2)
  const perStock =
    item.perStock === undefined
      ? undefined
      : Math.max(0, Math.round(finiteNonNeg(item.perStock)))

  return {
    ...item,
    id: sanitizeText(item.id, 'cut') || 'cut',
    label: sanitizeText(item.label, 'Rez') || 'Rez',
    lengthCm,
    count,
    fromStockCm,
    perStock,
    note: item.note ? sanitizeText(item.note) : item.note,
  }
}

export function validateMaterialLine(line: MaterialLine): ValidationIssue[] {
  const issues: ValidationIssue[] = []
  const path = `materials.${line.id}`
  for (const key of ['cleanQty', 'wasteQty', 'totalQty'] as const) {
    const v = line[key]
    if (typeof v !== 'number' || !Number.isFinite(v)) {
      issues.push({ code: 'non_finite', path: `${path}.${key}`, message: `${key} nije konačan broj` })
    } else if (v < 0) {
      issues.push({ code: 'negative', path: `${path}.${key}`, message: `${key} je negativan` })
    }
  }
  if (Number.isFinite(line.cleanQty) && Number.isFinite(line.wasteQty) && Number.isFinite(line.totalQty)) {
    const exact = line.cleanQty + line.wasteQty
    const isPieceLike = /^(kom|komplet|šipka|sipka|pcs|pc)$/i.test(line.unit)
    if (isPieceLike) {
      const expected = roundPurchase(exact, line.cleanQty)
      if (line.totalQty !== expected) {
        issues.push({
          code: 'purchase_mismatch',
          path: `${path}.totalQty`,
          message: `Ukupno ${line.totalQty} ≠ nabavka ${expected} (čisto ${line.cleanQty} + otpad ${line.wasteQty})`,
        })
      }
      // Klasična greška: 1 + 0.08 → 2
      if (line.cleanQty <= 1.001 && exact < 1.5 && line.totalQty >= 2) {
        issues.push({
          code: 'waste_inflated_pieces',
          path: `${path}.totalQty`,
          message: 'Otpad je pogrešno zaokružen na dodatni komad',
        })
      }
    } else if (line.totalQty + 1e-6 < line.cleanQty) {
      issues.push({
        code: 'total_below_clean',
        path: `${path}.totalQty`,
        message: 'Ukupno je manje od čiste količine',
      })
    }
  }
  return issues
}

export function validateCutListItem(item: CutListItem): ValidationIssue[] {
  const issues: ValidationIssue[] = []
  const path = `cutList.${item.id}`
  if (!Number.isFinite(item.lengthCm) || item.lengthCm < 0) {
    issues.push({ code: 'bad_length', path: `${path}.lengthCm`, message: 'Dužina nije validna' })
  }
  if (!Number.isFinite(item.count) || item.count < 0) {
    issues.push({ code: 'bad_count', path: `${path}.count`, message: 'Broj komada nije validan' })
  }
  if (!Number.isFinite(item.fromStockCm) || item.fromStockCm < 0) {
    issues.push({
      code: 'bad_stock',
      path: `${path}.fromStockCm`,
      message: 'Dužina šipke nije validna',
    })
  }
  return issues
}

/**
 * Uskladi krojnu listu sa specifikacijom: iste jedinice/dužine gdje postoji
 * odgovarajuća materijalna linija (po id prefiksu ili note).
 */
export function alignCutListWithMaterials(
  materials: MaterialLine[],
  cutList: CutListItem[],
): CutListItem[] {
  const byId = new Map(materials.map((m) => [m.id, m]))
  return cutList.map((c) => {
    const mat =
      byId.get(c.id) ||
      byId.get(c.id.replace(/-cut$/, '')) ||
      materials.find((m) => m.name.includes(c.label.slice(0, 12)))
    if (!mat) return c
    // Ako je cut count 0 a materijal ima komade, ne diraj — kroj može biti drugačiji.
    let lengthCm = c.lengthCm
    if (c.fromStockCm > 0 && (!Number.isFinite(lengthCm) || lengthCm <= 0)) {
      lengthCm = c.fromStockCm
    }
    // fromStock ostaje iz kalkulatora; samo sanitizacija
    return normalizeCutListItem({ ...c, lengthCm })
  })
}

export function validateModuleResult(result: ModuleResult): ValidationIssue[] {
  const issues: ValidationIssue[] = []
  for (const m of result.materials) issues.push(...validateMaterialLine(m))
  for (const c of result.cutList) issues.push(...validateCutListItem(c))
  for (const [k, v] of Object.entries(result.extras ?? {})) {
    if (typeof v === 'number' && !Number.isFinite(v)) {
      issues.push({
        code: 'non_finite_extra',
        path: `extras.${k}`,
        message: `extras.${k} nije konačan`,
      })
    }
  }
  return issues
}

function sanitizeExtras(
  extras: Record<string, number | string>,
): Record<string, number | string> {
  const out: Record<string, number | string> = {}
  for (const [k, v] of Object.entries(extras ?? {})) {
    if (typeof v === 'number') {
      out[k] = Number.isFinite(v) ? v : 0
    } else {
      out[k] = sanitizeText(v, String(v))
    }
  }
  return out
}

/**
 * Deterministička validacija + normalizacija prije specifikacije, krojne liste i nacrta.
 * Primjenjuje se na SVE module.
 */
export function normalizeModuleResult(result: ModuleResult): ModuleResult {
  const materials = result.materials.map(normalizeMaterialLine).filter((m) => m.name.length > 0)
  const cutList = alignCutListWithMaterials(
    materials,
    result.cutList.map(normalizeCutListItem).filter((c) => c.count > 0 || c.lengthCm > 0),
  )
  const summary = (result.summary ?? [])
    .map((s) => sanitizeText(s))
    .filter(Boolean)

  return {
    materials,
    cutList,
    summary,
    extras: sanitizeExtras(result.extras ?? {}),
  }
}
