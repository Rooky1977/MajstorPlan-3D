/** Prikaz količina u tabelama (bs-BA): 1,68 umjesto 1.68. */
export function formatQty(n: number, maxFrac = 2): string {
  if (!Number.isFinite(n)) return '0'
  return new Intl.NumberFormat('bs-BA', {
    maximumFractionDigits: maxFrac,
    minimumFractionDigits: 0,
    useGrouping: false,
  }).format(n)
}
