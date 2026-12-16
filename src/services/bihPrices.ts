/**
 * Referentne najniže tehnički ispravne jedinične cijene (KM, BiH).
 * Korisničke cijene u localStorage imaju prednost.
 * Ključevi = ShoppingLine.id (`mat-${materialId}` ili `rec-*`).
 */

/** Po id materijala (bez `mat-` prefiksa). */
const BY_MATERIAL_ID: Record<string, number> = {
  // Elektro
  'cable-15': 1.8,
  'cable-25': 2.6,
  'cable-5x25': 4.5,
  'cable-5x4': 6.5,
  'cable-pe': 1.5,
  'conduit-16': 0.9,
  'conduit-20': 1.2,
  'conduit-25': 1.8,
  'box-60': 1.8,
  wago: 0.45,
  panel: 45,
  'main-switch': 18,
  rcd: 55,
  'breaker-b10': 8.5,
  'breaker-b16': 8.5,
  'breaker-c16': 8.5,
  spd: 65,
  busbar: 22,
  'socket-std': 5.5,
  'socket-multi': 8.5,
  'socket-ip44': 9.5,
  switches: 4.5,
  'light-points': 3.5,
  'fixed-outlet': 8,

  // Kupatilo / ZVK
  'ppr-20': 9.5,
  'ppr-25': 14,
  'elbow-90': 1.2,
  'elbow-45': 1.2,
  'tee-ppr': 1.8,
  'adapter-half': 2.5,
  'adapter-three-quarter': 2.5,
  'angle-valve': 6.5,
  'ball-valve': 12,
  'pipe-insulation': 1.8,
  'pvc-110': 8.5,
  'pvc-50': 4.2,
  'pvc-elbow-87': 2.2,
  'pvc-elbow-45': 2.2,
  'pvc-reducer': 4.5,
  'pvc-branch': 5.5,
  'drain-fixture': 45,
  primer: 4.5,
  hydro: 8.5,
  'seal-tape': 3.2,
  'tiles-floor': 18,
  'tiles-wall': 15,
  'tile-adhesive': 0.48, // ≈ 12 KM / 25 kg → po kg
  grout: 3.5,
  silicone: 4.5,
  'floor-heat': 25,

  // Kapija / metal
  'post-stock': 129.95,
  'frame-bars': 41.2,
  slats: 14.95,
  rail: 28,
  wheels: 19.99,
  guide: 13.5,
  hinges: 12,
  'side-lock': 35,
  'side-handle': 18,
  joints: 0.08,
  electro: 25,
  'paint-area': 2.5,

  // Beton / građevina
  concrete: 95, // m³ okvirno (cement+agregat jeftina varijanta)
  'slab-concrete': 95,
  'slab-mesh': 8.5,
  bricks: 0.35,
  'chamotte-bricks': 9.95,
  mortar: 65, // m³ → orijentacija; bolje vreće u napomeni
  'fire-mortar': 90,
  lintel: 45,
  'chimney-cap': 35,
  'spit-supports': 55,
  'grill-grate': 85,
  'table-top': 120,
  'lift-doors': 380,
  damper: 65,
  'hearth-plate': 95,
  'ash-drawer': 85,

  // Farbanje / rigips
  paint: 6.5,
  tape: 2.5,
  foil: 0.8,
  'gkp-boards': 18,
  'ud-profiles': 7.5,
  'cd-profiles': 8.5,
  'ud-seal-tape': 1.2,
  'joint-tape': 0.9,
  'joint-compound': 2.2,
  'drywall-dowels': 0.25,
  'drywall-screws': 0.08,
}

/** Preporučeni potrošni (rec-*). */
const BY_SHOP_ID: Record<string, number> = {
  'rec-elec-tape': 3.5,
  'rec-elec-testers': 8.5,
  'rec-bath-tools': 25,
  'rec-bath-spacers': 4.5,
  'rec-cut-discs': 3.5,
  'rec-electrodes': 8,
  'rec-primer': 18,
  'rec-topcoat': 22,
  'rec-caps': 0.5,
  'rec-side-stops': 6,
  'rec-formwork': 15,
  'rec-tie-wire': 4.5,
  'rec-brush': 8,
  'rec-tape': 2.5,
  'rec-rollers': 6,
  'rec-dw-knife': 12,
  'rec-dw-sand': 5,
}

/**
 * Predložena jedinična cijena KM za stavku kupovine.
 * `shopId` = npr. `mat-cable-25` ili `rec-elec-tape`.
 */
export function suggestBihUnitPriceKm(shopId: string): number | undefined {
  if (BY_SHOP_ID[shopId] != null) return BY_SHOP_ID[shopId]
  if (shopId.startsWith('mat-')) {
    const mid = shopId.slice(4)
    if (BY_MATERIAL_ID[mid] != null) return BY_MATERIAL_ID[mid]
  }
  return undefined
}

/** Popuni prazna polja predloženim BiH cijenama (ne pregazi postojeće). */
export function mergeSuggestedBihPrices(
  shopIds: string[],
  existing: Record<string, number>,
): Record<string, number> {
  const next = { ...existing }
  for (const id of shopIds) {
    if (typeof next[id] === 'number' && Number.isFinite(next[id])) continue
    const sug = suggestBihUnitPriceKm(id)
    if (sug != null && sug >= 0) next[id] = sug
  }
  return next
}
