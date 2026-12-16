import type { MaterialLine, ModuleId, ModuleResult, ShoppingLine } from '../types/project'
import { roundTo } from './waste'

export type ShopGroupId = ShoppingLine['group']
export type ShoppingItem = ShoppingLine

export const SHOP_GROUP_LABELS: Record<ShopGroupId, string> = {
  metal: 'Gvožđara / metal',
  building: 'Građevinski materijal / stovarište',
  fire: 'Šamot i ložionički program',
  consumables: 'Farbara i potrošni materijal (ček-lista)',
  plumbing: 'Vodomaterijal i kanalizacija',
  ceramics: 'Keramika i hidroizolacija',
  electrical: 'Elektromaterijal i rasvjeta',
}

function classifyMaterial(m: MaterialLine, moduleId: ModuleId): ShopGroupId {
  const t = `${m.id} ${m.name} ${m.note ?? ''}`.toLowerCase()
  if (
    /šamot|samot|vatrostal|fire-mortar|chamotte|ložioni|hearth|damper|lift-doors|ash-drawer|dvižn|predal|šač|spac/i.test(
      t,
    ) ||
    (moduleId === 'fireplace' &&
      /fire-mortar|chamotte|lift-doors|damper|hearth-plate|ash-drawer/.test(m.id))
  ) {
    return 'fire'
  }
  if (moduleId === 'electrical' || /kabel|kabl|fid|rcd|ormar|utičnic|uticnic|prekidač|prekidac|bužir|buzir|dozn|wago|osigurač|osigurac|spd|sabirnic|rasvjet/i.test(t)) {
    return 'electrical'
  }
  if (
    moduleId === 'bathroom' &&
    /pločic|plocic|hidro|prajmer|primer|fuga|ljepil|ljepil|silikon|brtven|manžet|manzet|keramik/i.test(t)
  ) {
    return 'ceramics'
  }
  if (
    moduleId === 'bathroom' ||
    /ppr|alupex|pvc|ht\b|sifon|kanalica|ugaoni ventil|kuglasti|koljeno|redukcij|račva|racva|vodovod|kanaliz/i.test(
      t,
    )
  ) {
    if (/pločic|plocic|hidro|prajmer|fuga|ljepil|silikon|brtven|manžet/i.test(t)) return 'ceramics'
    if (moduleId === 'bathroom') return 'plumbing'
  }
  // Beton / malter / m³ prije „šina/stub” u nazivu (npr. „Beton — traka šine…”)
  if (
    /beton|malter|cigla|blok|armatur|mrež|mrez|nadvrat|dimnjak|kapa|ploča|ploca|cement|šljun|sljun|stolić|stolic|folij|oplat|gips|rigips|gkp|glet|tipl/i.test(
      t,
    ) ||
    m.unit === 'm³' ||
    m.unit === 'm²' ||
    m.unit === 'kg'
  ) {
    return 'building'
  }
  if (
    /cijev|letva|šina|sina|točk|tock|vodilic|šark|sark|brava|kvak|ručic|rucic|vratanc|okov|elektro|ram|stub|ispuna|spoj|vijak|anker|nosač|nosac|rešet|reset|\bud\b|\bcd\b|profil/i.test(
      t,
    ) ||
    /šipka|sipka/i.test(m.unit)
  ) {
    return 'metal'
  }
  if (/boja|farb|primer|traka|litar|bandaž|bandaz|zaptiv/i.test(t)) return 'consumables'
  if (moduleId === 'painting') return 'consumables'
  return 'building'
}

function recommendedConsumables(moduleId: ModuleId): ShoppingItem[] {
  if (moduleId === 'gateFence') {
    return [
      {
        id: 'rec-cut-discs',
        name: 'Rezne / brusne ploče (metal)',
        unit: 'kom',
        qty: 5,
        note: 'Preporučeni potrošni materijal',
        group: 'consumables',
        recommended: true,
      },
      {
        id: 'rec-electrodes',
        name: 'Elektrode / žica za varenje',
        unit: 'kg',
        qty: 2,
        note: 'Preporučeni potrošni materijal',
        group: 'consumables',
        recommended: true,
      },
      {
        id: 'rec-primer',
        name: 'Temeljna antikorozivna boja',
        unit: 'L',
        qty: 1,
        note: 'Preporučeni potrošni materijal',
        group: 'consumables',
        recommended: true,
      },
      {
        id: 'rec-topcoat',
        name: 'Završna boja za metal',
        unit: 'L',
        qty: 1,
        note: 'Preporučeni potrošni materijal',
        group: 'consumables',
        recommended: true,
      },
      {
        id: 'rec-caps',
        name: 'Čepovi / poklopci za cijevi',
        unit: 'kom',
        qty: 8,
        note: 'Preporučeni potrošni materijal',
        group: 'consumables',
        recommended: true,
      },
      {
        id: 'rec-side-stops',
        name: 'Graničnici / odbojnici za vratanca',
        unit: 'kom',
        qty: 2,
        note: 'Preporučeni potrošni · poseban ulaz',
        group: 'consumables',
        recommended: true,
      },
    ]
  }
  if (moduleId === 'fireplace') {
    return [
      {
        id: 'rec-formwork',
        name: 'Folija / daske za oplatu ploče',
        unit: 'komplet',
        qty: 1,
        note: 'Preporučeni potrošni materijal',
        group: 'consumables',
        recommended: true,
      },
      {
        id: 'rec-tie-wire',
        name: 'Armaturna žica / vezice',
        unit: 'kg',
        qty: 1,
        note: 'Preporučeni potrošni materijal',
        group: 'consumables',
        recommended: true,
      },
      {
        id: 'rec-brush',
        name: 'Četka / impregnacija cigle (opciono)',
        unit: 'komplet',
        qty: 1,
        note: 'Preporučeni potrošni materijal',
        group: 'consumables',
        recommended: true,
      },
    ]
  }
  if (moduleId === 'bathroom') {
    return [
      {
        id: 'rec-bath-tools',
        name: 'Križ / libela / gumena gleterica',
        unit: 'komplet',
        qty: 1,
        note: 'Preporučeni potrošni · keramika',
        group: 'consumables',
        recommended: true,
      },
      {
        id: 'rec-bath-spacers',
        name: 'Križići / klinovi za pločice',
        unit: 'komplet',
        qty: 1,
        note: 'Preporučeni potrošni',
        group: 'consumables',
        recommended: true,
      },
    ]
  }
  if (moduleId === 'electrical') {
    return [
      {
        id: 'rec-elec-tape',
        name: 'Izolir-traka / označne etikete',
        unit: 'komplet',
        qty: 1,
        note: 'Preporučeni potrošni · elektro',
        group: 'consumables',
        recommended: true,
      },
      {
        id: 'rec-elec-testers',
        name: 'Ispitivač napona / fazna olovka',
        unit: 'kom',
        qty: 1,
        note: 'Preporučeni potrošni',
        group: 'consumables',
        recommended: true,
      },
    ]
  }
  return [
    {
      id: 'rec-tape',
      name: 'Krep traka / zaštitna folija',
      unit: 'komplet',
      qty: 1,
      note: 'Preporučeni potrošni materijal',
      group: 'consumables',
      recommended: true,
    },
    {
      id: 'rec-rollers',
      name: 'Valjci / četke za farbanje',
      unit: 'komplet',
      qty: 1,
      note: 'Preporučeni potrošni materijal',
      group: 'consumables',
      recommended: true,
    },
  ]
}

function drywallConsumables(): ShoppingItem[] {
  return [
    {
      id: 'rec-dw-knife',
      name: 'Gletarice / nož za GKP',
      unit: 'komplet',
      qty: 1,
      note: 'Preporučeni potrošni materijal — suva gradnja',
      group: 'consumables',
      recommended: true,
    },
    {
      id: 'rec-dw-sand',
      name: 'Brusni papir / mrežica za glet',
      unit: 'komplet',
      qty: 1,
      note: 'Preporučeni potrošni materijal — suva gradnja',
      group: 'consumables',
      recommended: true,
    },
  ]
}

/**
 * Kupovna lista: SSOT materijali grupisani po radnji + predloženi potrošni.
 * Beton: samo jedan red (m³); vreće / cement+agregat idu u Napomenu stavke — bez duplog reda.
 */
export function buildShoppingList(moduleId: ModuleId, result: ModuleResult): ShoppingItem[] {
  const items: ShoppingItem[] = []

  for (const m of result.materials) {
    const group = classifyMaterial(m, moduleId)
    items.push({
      id: `mat-${m.id}`,
      name: m.name,
      unit: m.unit,
      qty: roundTo(m.totalQty, 4),
      note: m.note,
      group,
    })
  }

  items.push(...recommendedConsumables(moduleId))
  if (result.materials.some((m) => m.id === 'gkp-boards')) {
    items.push(...drywallConsumables())
  }
  return items
}

export function groupShoppingItems(items: ShoppingItem[]): Record<ShopGroupId, ShoppingItem[]> {
  const empty: Record<ShopGroupId, ShoppingItem[]> = {
    metal: [],
    building: [],
    fire: [],
    consumables: [],
    plumbing: [],
    ceramics: [],
    electrical: [],
  }
  for (const it of items) empty[it.group].push(it)
  return empty
}
