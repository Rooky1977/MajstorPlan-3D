import type { CutListItem, MaterialLine, ModuleResult } from '../types/project'
import { stocksForPieces } from './labels'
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

function isPieceUnit(unit: string): boolean {
  return /^(kom|komplet|šipka|sipka|pcs|pc)$/i.test(unit)
}

function isStockUnit(unit: string, name: string): boolean {
  return /šipka|sipka/i.test(unit) || /šipke\s*\d+/i.test(name)
}

/** Osnova profila/naziva za grupisanje nabavke (bez „— stub/šipke …”). */
export function purchaseProfileBase(name: string): string {
  return sanitizeText(name)
    .replace(/\s*[—-]\s*.*$/, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
}

/** Izvuci ključ cijevi npr. cijev-80-80-2.0 iz naziva. */
export function extractPipeKey(name: string): string | null {
  const m = name
    .normalize('NFC')
    .match(/cijev\s*([\d.,]+)\s*[×xX]\s*([\d.,]+)\s*[×xX]\s*([\d.,]+)\s*mm/i)
  if (!m) return null
  return `cijev-${m[1]}-${m[2]}-${m[3]}`.toLowerCase().replace(/,/g, '.')
}

function isFinishedAccessory(m: MaterialLine): boolean {
  const blob = `${m.id} ${m.name} ${m.note ?? ''}`
  return /vodilic|prihvat|točki|tocki|šark|hinge|elektro|vijak|spoj|komplet/i.test(blob)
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

  if (wastePercent !== undefined && wastePercent > 0 && cleanQty > 0) {
    const expectedWaste = roundTo(cleanQty * (wastePercent / 100), 4)
    if (!Number.isFinite(line.wasteQty) || Math.abs(wasteQty - expectedWaste) > 0.05) {
      wasteQty = expectedWaste
    }
  }

  const exactTotal = roundTo(cleanQty + wasteQty, 4)
  let totalQty: number
  if (isPieceUnit(unit)) {
    totalQty = roundPurchase(exactTotal, cleanQty)
  } else {
    const raw = finiteNonNeg(line.totalQty, exactTotal)
    totalQty = roundTo(Number.isFinite(raw) && raw > 0 ? raw : exactTotal, 4)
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
    if (isPieceUnit(line.unit)) {
      const expected = roundPurchase(exact, line.cleanQty)
      if (line.totalQty !== expected) {
        issues.push({
          code: 'purchase_mismatch',
          path: `${path}.totalQty`,
          message: `Ukupno ${line.totalQty} ≠ nabavka ${expected} (čisto ${line.cleanQty} + otpad ${line.wasteQty})`,
        })
      }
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

/** Broj nabavnih šipki iz jedne krojne stavke (packing). */
export function purchaseBarsFromCut(cut: CutListItem): number {
  if (cut.count <= 0 || cut.lengthCm <= 0) return 0
  if (cut.fromStockCm <= 0) return cut.count
  // Ako je fromStock == length (npr. šina cijela), 1:1 komadi
  if (Math.abs(cut.fromStockCm - cut.lengthCm) < 1e-6) return cut.count
  return stocksForPieces(cut.count, cut.lengthCm, cut.fromStockCm)
}

/**
 * Ukloni duplikate nabavke: ista stavka / profil samo jednom.
 * Ako postoji šipka za profil, odbaci paralelni „kom” red istog profila.
 */
export function dedupePurchaseMaterials(materials: MaterialLine[]): MaterialLine[] {
  const stockBases = new Set(
    materials.filter((m) => isStockUnit(m.unit, m.name)).map((m) => purchaseProfileBase(m.name)),
  )
  const stockPipes = new Set(
    materials
      .filter((m) => isStockUnit(m.unit, m.name))
      .map((m) => extractPipeKey(m.name))
      .filter((k): k is string => !!k),
  )

  const withoutPieceDupes = materials.filter((m) => {
    if (isStockUnit(m.unit, m.name)) return true
    if (isFinishedAccessory(m)) return true
    const base = purchaseProfileBase(m.name)
    const pipe = extractPipeKey(m.name)
    // Npr. "Cijev 80×80×2.0 mm" (kom) uz "Cijev 80×80×2.0 mm — šipke 600 cm"
    if (/^kom$/i.test(m.unit) && !/šipke/i.test(m.name)) {
      if (base && stockBases.has(base)) return false
      if (pipe && stockPipes.has(pipe)) return false
    }
    return true
  })

  const byId = new Map<string, MaterialLine>()
  for (const m of withoutPieceDupes) {
    if (!byId.has(m.id)) byId.set(m.id, m)
  }

  const byKey = new Map<string, MaterialLine>()
  for (const m of byId.values()) {
    const pipe = extractPipeKey(m.name)
    const key = pipe
      ? `${pipe}|${m.unit.toLowerCase()}`
      : `${purchaseProfileBase(m.name)}|${m.unit.toLowerCase()}`
    const prev = byKey.get(key)
    if (!prev) {
      byKey.set(key, m)
      continue
    }
    const prefer =
      m.totalQty > prev.totalQty ||
      ((m.wastePercent ?? 0) > 0 && (prev.wastePercent ?? 0) === 0)
        ? m
        : prev
    byKey.set(key, prefer)
  }

  return [...byKey.values()]
}

/**
 * Uskladi nabavne šipke sa krojnom listom: cleanQty = zbir stocksForPieces po profilu.
 */
export function syncStockMaterialsFromCutList(
  materials: MaterialLine[],
  cutList: CutListItem[],
): MaterialLine[] {
  const barsByProfile = new Map<string, number>()
  for (const c of cutList) {
    const base = purchaseProfileBase(c.label)
    if (!base) continue
    const bars = purchaseBarsFromCut(c)
    barsByProfile.set(base, (barsByProfile.get(base) ?? 0) + bars)
  }

  return materials.map((m) => {
    if (!isStockUnit(m.unit, m.name)) return m
    const base = purchaseProfileBase(m.name)
    const fromCut = barsByProfile.get(base)
    if (fromCut === undefined || fromCut <= 0) return m
    const wastePercent = m.wastePercent ?? 0
    const cleanQty = roundTo(fromCut, 4)
    const wasteQty = roundTo(cleanQty * (wastePercent / 100), 4)
    const exactTotal = roundTo(cleanQty + wasteQty, 4)
    return {
      ...m,
      cleanQty,
      wasteQty,
      totalQty: roundPurchase(exactTotal, cleanQty),
    }
  })
}

export function alignCutListWithMaterials(
  _materials: MaterialLine[],
  cutList: CutListItem[],
): CutListItem[] {
  return cutList.map((c) => {
    let lengthCm = c.lengthCm
    if (c.fromStockCm > 0 && (!Number.isFinite(lengthCm) || lengthCm <= 0)) {
      lengthCm = c.fromStockCm
    }
    return normalizeCutListItem({ ...c, lengthCm })
  })
}

export function validateNoDuplicatePurchases(materials: MaterialLine[]): ValidationIssue[] {
  const seen = new Map<string, string>()
  const issues: ValidationIssue[] = []
  for (const m of materials) {
    const key = `${purchaseProfileBase(m.name)}|${m.unit.toLowerCase()}`
    const prev = seen.get(key)
    if (prev) {
      issues.push({
        code: 'duplicate_purchase',
        path: `materials.${m.id}`,
        message: `Dupla nabavka „${m.name}” (već ${prev})`,
      })
    } else {
      seen.set(key, m.id)
    }
  }
  return issues
}

export function validateModuleResult(result: ModuleResult): ValidationIssue[] {
  const issues: ValidationIssue[] = []
  for (const m of result.materials) issues.push(...validateMaterialLine(m))
  for (const c of result.cutList) issues.push(...validateCutListItem(c))
  issues.push(...validateNoDuplicatePurchases(result.materials))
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
  let materials = result.materials.map(normalizeMaterialLine).filter((m) => m.name.length > 0)
  const cutList = alignCutListWithMaterials(
    materials,
    result.cutList.map(normalizeCutListItem).filter((c) => c.count > 0 || c.lengthCm > 0),
  )
  materials = dedupePurchaseMaterials(materials)
  materials = syncStockMaterialsFromCutList(materials, cutList).map(normalizeMaterialLine)
  materials = dedupePurchaseMaterials(materials)

  const summary = (result.summary ?? []).map((s) => sanitizeText(s)).filter(Boolean)

  return {
    materials,
    cutList,
    summary,
    extras: sanitizeExtras(result.extras ?? {}),
  }
}
