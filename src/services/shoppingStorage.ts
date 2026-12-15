const PRICES_KEY = 'majstorplan3d.shop.prices.v1'
const BOUGHT_KEY = 'majstorplan3d.shop.bought.v1'
const CURRENCY_KEY = 'majstorplan3d.shop.currency.v1'

export type ShopCurrency = 'KM' | 'EUR'

function readMap(key: string): Record<string, number | boolean> {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return {}
    const parsed: unknown = JSON.parse(raw)
    if (typeof parsed !== 'object' || parsed === null) return {}
    return parsed as Record<string, number | boolean>
  } catch {
    return {}
  }
}

export function loadShopPrices(): Record<string, number> {
  const map = readMap(PRICES_KEY)
  const out: Record<string, number> = {}
  for (const [k, v] of Object.entries(map)) {
    if (typeof v === 'number' && Number.isFinite(v) && v >= 0) out[k] = v
  }
  return out
}

export function saveShopPrices(prices: Record<string, number>): void {
  localStorage.setItem(PRICES_KEY, JSON.stringify(prices))
}

export function loadBoughtFlags(): Record<string, boolean> {
  const map = readMap(BOUGHT_KEY)
  const out: Record<string, boolean> = {}
  for (const [k, v] of Object.entries(map)) {
    if (typeof v === 'boolean') out[k] = v
  }
  return out
}

export function saveBoughtFlags(flags: Record<string, boolean>): void {
  localStorage.setItem(BOUGHT_KEY, JSON.stringify(flags))
}

export function loadShopCurrency(): ShopCurrency {
  const v = localStorage.getItem(CURRENCY_KEY)
  return v === 'EUR' ? 'EUR' : 'KM'
}

export function saveShopCurrency(c: ShopCurrency): void {
  localStorage.setItem(CURRENCY_KEY, c)
}
