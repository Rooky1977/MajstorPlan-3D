/**
 * AI / ručne stavke materijala — merge u ModuleResult + shopping cijene.
 */
import type { ModuleResult, ManualMaterialAdd, ShoppingLine } from '../types/project'
import { suggestBihUnitPriceKm } from './bihPrices'
import { loadShopPrices, saveShopPrices } from './shoppingStorage'

const UNITS = new Set(['kom', 'komplet', 'šipka', 'm', 'm²', 'm³', 'kg', 'l', 'par', 'set'])
const GROUPS = new Set<ShoppingLine['group']>([
  'metal',
  'building',
  'fire',
  'consumables',
  'plumbing',
  'ceramics',
  'electrical',
])

function slugId(raw: string): string {
  const s = raw
    .trim()
    .toLowerCase()
    .replace(/[^\w\-čćžšđ]+/gi, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48)
  return s || `ai-mat-${Date.now().toString(36)}`
}

export function sanitizeManualMaterials(raw: unknown): ManualMaterialAdd[] {
  if (!Array.isArray(raw)) return []
  const out: ManualMaterialAdd[] = []
  for (let i = 0; i < raw.length; i++) {
    const row = raw[i]
    if (typeof row !== 'object' || row === null) continue
    const o = row as Record<string, unknown>
    const name = typeof o.name === 'string' ? o.name.trim() : ''
    if (!name) continue
    const qtyRaw = typeof o.qty === 'number' ? o.qty : Number(o.qty)
    const qty = Number.isFinite(qtyRaw) && qtyRaw > 0 ? Math.round(qtyRaw * 1000) / 1000 : 0
    if (!(qty > 0)) continue
    const unitRaw = typeof o.unit === 'string' ? o.unit.trim() : 'kom'
    const unit = UNITS.has(unitRaw) ? unitRaw : 'kom'
    const id =
      typeof o.id === 'string' && o.id.trim()
        ? slugId(o.id.trim().startsWith('ai-') ? o.id.trim() : `ai-${o.id.trim()}`)
        : slugId(`ai-${name}`)
    const item: ManualMaterialAdd = { id, name, unit, qty }
    if (typeof o.note === 'string' && o.note.trim()) item.note = o.note.trim()
    if (GROUPS.has(o.group as ShoppingLine['group'])) {
      item.group = o.group as ShoppingLine['group']
    } else {
      item.group = inferMaterialGroup(name)
    }
    if (typeof o.unitPriceKm === 'number' && Number.isFinite(o.unitPriceKm) && o.unitPriceKm >= 0) {
      item.unitPriceKm = Math.round(o.unitPriceKm * 100) / 100
    } else {
      const bih =
        suggestBihUnitPriceKm(`mat-${id}`) ?? suggestBihUnitPriceKm(id) ?? undefined
      item.unitPriceKm = bih != null ? bih : 0
    }
    out.push(item)
  }
  return out
}

/** Spoji po id (novi zamijeni stari). */
export function mergeManualMaterialLists(
  base: ManualMaterialAdd[] | undefined,
  patch: ManualMaterialAdd[] | undefined,
): ManualMaterialAdd[] {
  const a = sanitizeManualMaterials(base ?? [])
  const b = sanitizeManualMaterials(patch ?? [])
  const map = new Map(a.map((m) => [m.id, m]))
  for (const m of b) map.set(m.id, m)
  return [...map.values()]
}

/** Ubaci manual materials u materials[] (bez duplog id). */
export function applyManualMaterialsToResult(
  result: ModuleResult,
  manuals: ManualMaterialAdd[] | undefined,
): ModuleResult {
  const list = sanitizeManualMaterials(manuals ?? [])
  if (!list.length) return result
  const materials = [...result.materials]
  const existingIds = new Set(materials.map((x) => x.id))
  const existingNames = new Set(materials.map((x) => x.name.trim().toLowerCase()))
  for (const m of list) {
    if (existingIds.has(m.id)) continue
    if (existingNames.has(m.name.trim().toLowerCase())) continue
    materials.push({
      id: m.id,
      name: m.name,
      unit: m.unit,
      cleanQty: m.qty,
      wasteQty: 0,
      totalQty: m.qty,
      note: m.note?.trim() || 'Dodato (AI / ručno) · najpovoljnija ispravna opcija',
    })
    existingIds.add(m.id)
    existingNames.add(m.name.trim().toLowerCase())
  }
  return { ...result, materials }
}

/** Postavi group na shopping redovima za manual stavke. */
export function applyManualGroupsToShopping(
  shopping: ShoppingLine[],
  manuals: ManualMaterialAdd[] | undefined,
): ShoppingLine[] {
  const list = sanitizeManualMaterials(manuals ?? [])
  if (!list.length) return shopping
  const byId = new Map(list.map((m) => [m.id, m]))
  return shopping.map((s) => {
    if (!s.id.startsWith('mat-')) return s
    const mid = s.id.slice(4)
    const man = byId.get(mid)
    if (!man?.group) return s
    return { ...s, group: man.group }
  })
}

/**
 * Upis jediničnih cijena u shoppingStorage:
 * AI unitPriceKm > BiH katalog > 0.
 */
export function seedManualMaterialPrices(manuals: ManualMaterialAdd[] | undefined): void {
  const list = sanitizeManualMaterials(manuals ?? [])
  if (!list.length) return
  const prices = loadShopPrices()
  let changed = false
  for (const m of list) {
    const shopId = `mat-${m.id}`
    const fromAi =
      typeof m.unitPriceKm === 'number' && Number.isFinite(m.unitPriceKm) && m.unitPriceKm >= 0
        ? m.unitPriceKm
        : undefined
    const fromBih = suggestBihUnitPriceKm(shopId) ?? suggestBihUnitPriceKm(m.id)
    const next = fromAi != null ? fromAi : fromBih != null ? fromBih : 0
    if (prices[shopId] !== next) {
      prices[shopId] = next
      changed = true
    }
  }
  if (changed) saveShopPrices(prices)
}

/** Infer grupa iz naziva ako AI ne pošalje. */
export function inferMaterialGroup(name: string): ShoppingLine['group'] {
  const t = name.toLowerCase()
  if (/ventil|sifon|slivnik|ppr|pvc|ht|odvod|voda|koljen|manžet|hidro|izolac/.test(t)) {
    return 'plumbing'
  }
  if (/fid|rcd|osigura|mcb|kabl|dozna|wago|utičnic|prekid|ormar|pe |uzemljen|spd/.test(t)) {
    return 'electrical'
  }
  if (/brava|zasun|graničnik|šark|sark|točk|vijak|anker|nosač|profil|šipka|šarka/.test(t)) {
    return 'metal'
  }
  if (/šamot|vatrost|rešet|dimnjak|kamin/.test(t)) return 'fire'
  if (/pločic|fuga|ljepil|keramik/.test(t)) return 'ceramics'
  if (/beton|cigla|malter|mrež|armatur/.test(t)) return 'building'
  return 'consumables'
}
