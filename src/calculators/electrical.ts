/**
 * SSOT modul Elektroinstalacije — kablovi, ormar, FID, krugovi.
 * Potpuno izolovan od kupatila / kapije / kamina / farbanja.
 */

import type { CutListItem, ElectricalParams, MaterialLine, ModuleResult } from '../types/project'
import { roundTo, withPurchase } from './waste'

export interface ElectricalCircuit {
  id: string
  label: string
  breaker: string
  cable: string
  points: number
  dedicated: boolean
}

export interface ElectricalPlan {
  circuits: ElectricalCircuit[]
  moduleCount: number
  panelModules: 12 | 18 | 24 | 36
  cable15M: number
  cable25M: number
  cable5x25M: number
  cable5x4M: number
  peM: number
  summary: string[]
}

export function detectElectricalIntent(text: string): boolean {
  const t = text.toLowerCase()
  return /elektro|struj|utičnic|uticnic|prekidač|prekidac|kabl|fid\b|rcd|ormar|rasvjet|osigurač|osigurac|dozn|bužir|buzir|indukcij|klima/i.test(
    t,
  )
}

function pickPanel(modulesNeeded: number): 12 | 18 | 24 | 36 {
  const withReserve = Math.ceil(modulesNeeded * 1.2)
  if (withReserve <= 12) return 12
  if (withReserve <= 18) return 18
  if (withReserve <= 24) return 24
  return 36
}

/** Determinističko grupisanje strujnih krugova. */
export function resolveElectricalCircuits(p: ElectricalParams): ElectricalPlan {
  const circuits: ElectricalCircuit[] = []
  const lights = Math.max(0, Math.round(p.lights))
  const sockets =
    Math.max(0, Math.round(p.socketsNormal)) +
    Math.max(0, Math.round(p.socketsMulti)) * 2
  const ip44 = Math.max(0, Math.round(p.socketsIp44))

  if (lights > 0) {
    circuits.push({
      id: 'circ-light',
      label: 'Rasvjeta',
      breaker: 'B10A',
      cable: '3×1,5 mm²',
      points: lights,
      dedicated: false,
    })
  }
  if (sockets + ip44 > 0) {
    circuits.push({
      id: 'circ-sockets',
      label: 'Opšte utičnice',
      breaker: 'B16A',
      cable: '3×2,5 mm²',
      points: sockets + ip44,
      dedicated: false,
    })
  }

  const dedicated: Array<{ on: boolean; id: string; label: string; cable: string; breaker: string }> =
    [
      { on: p.boiler, id: 'circ-boiler', label: 'Bojler', cable: '3×2,5 mm²', breaker: 'C16A' },
      {
        on: p.washingMachine,
        id: 'circ-washer',
        label: 'Veš mašina',
        cable: '3×2,5 mm²',
        breaker: 'C16A',
      },
      { on: p.dryer, id: 'circ-dryer', label: 'Sušilica', cable: '3×2,5 mm²', breaker: 'C16A' },
      { on: p.oven, id: 'circ-oven', label: 'Pećnica', cable: '3×2,5 mm²', breaker: 'C16A' },
      { on: p.acUnit, id: 'circ-ac', label: 'Klima', cable: '3×2,5 mm²', breaker: 'C16A' },
      {
        on: p.floorHeating,
        id: 'circ-floor',
        label: 'Električno podno grijanje',
        cable: '3×2,5 mm²',
        breaker: 'C16A',
      },
      {
        on: p.induction3ph,
        id: 'circ-induction',
        label: 'Indukcija 3f',
        cable: '5×4 mm²',
        breaker: 'C16A 3f',
      },
    ]
  for (const d of dedicated) {
    if (!d.on) continue
    circuits.push({
      id: d.id,
      label: d.label,
      breaker: d.breaker,
      cable: d.cable,
      points: 1,
      dedicated: true,
    })
  }

  // Moduli: glavna + FID + SPD + 1 po krugu + rezervа se računa u pickPanel
  const moduleCount = 1 + 1 + 1 + circuits.length + 2
  const panelModules = pickPanel(moduleCount)

  const route = Math.max(8, p.routeLengthM || p.areaM2 * 4)
  const wasteFactor = 1 + Math.max(0, p.wastePercent) / 100
  const cable15M = roundTo(Math.max(lights * 4, route * 0.35) * wasteFactor, 1)
  const cable25M = roundTo(
    (Math.max(sockets + ip44, 1) * 5 +
      (p.boiler ? 6 : 0) +
      (p.washingMachine ? 5 : 0) +
      (p.dryer ? 5 : 0) +
      (p.oven ? 6 : 0) +
      (p.acUnit ? 8 : 0) +
      (p.floorHeating ? 10 : 0) +
      route * 0.45) *
      wasteFactor,
    1,
  )
  const cable5x25M = p.induction3ph ? 0 : roundTo((p.acUnit ? 4 : 0) * wasteFactor, 1)
  const cable5x4M = p.induction3ph ? roundTo(8 * wasteFactor, 1) : 0
  const peM = roundTo((route * 0.25 + 4) * wasteFactor, 1)

  const summary = [
    `Krugovi: ${circuits.length} · ormar ${panelModules} modula (uklj. ~20% rezervе)`,
    `Rasvjeta ${lights} · utičnice ${sockets}+IP44 ${ip44} · namjenski ${circuits.filter((c) => c.dedicated).length}`,
    p.scope === 'bathroom'
      ? 'Kupatilo: FID 30 mA obavezan · zone 0/1/2 · izjednačavanje potencijala'
      : `Scope: ${p.scope} · površina ≈ ${p.areaM2} m²`,
  ]

  return {
    circuits,
    moduleCount,
    panelModules,
    cable15M,
    cable25M,
    cable5x25M,
    cable5x4M,
    peM,
    summary,
  }
}

export function calcElectrical(p: ElectricalParams): ModuleResult {
  const plan = resolveElectricalCircuits(p)
  const waste = Math.max(0, p.wastePercent)
  const sockets =
    Math.max(0, p.socketsNormal) + Math.max(0, p.socketsMulti) + Math.max(0, p.socketsIp44)
  const switches =
    Math.max(0, p.switchesSimple) +
    Math.max(0, p.switchesSeries) +
    Math.max(0, p.switchesAlternating)
  const lights = Math.max(0, p.lights)
  const boxes = sockets + switches + lights + plan.circuits.filter((c) => c.dedicated).length
  const conduit16 = roundTo(plan.cable15M * 0.9, 1)
  const conduit20 = roundTo(plan.cable25M * 0.85, 1)
  const conduit25 = roundTo((plan.cable5x4M + plan.cable5x25M) * 0.9 + 2, 1)
  const wago = Math.max(20, boxes * 3)

  const materials: MaterialLine[] = [
    {
      id: 'cable-15',
      name: 'Kabel PP-Y / NYM-J 3×1,5 mm² (rasvjeta)',
      unit: 'm',
      ...mQty(plan.cable15M, waste),
      note: `+≈${waste}% rezervе`,
    },
    {
      id: 'cable-25',
      name: 'Kabel PP-Y / NYM-J 3×2,5 mm² (utičnice / monofazni)',
      unit: 'm',
      ...mQty(plan.cable25M, waste),
    },
  ]

  if (plan.cable5x25M > 0) {
    materials.push({
      id: 'cable-5x25',
      name: 'Kabel 5×2,5 mm² (trofazni / pomoćni)',
      unit: 'm',
      ...mQty(plan.cable5x25M, waste),
    })
  }
  if (plan.cable5x4M > 0) {
    materials.push({
      id: 'cable-5x4',
      name: 'Kabel 5×4 mm² (indukcija 3f)',
      unit: 'm',
      ...mQty(plan.cable5x4M, waste),
    })
  }

  materials.push(
    {
      id: 'cable-pe',
      name: 'P/F 1×6 mm² žuto-zeleni (izjednačavanje potencijala)',
      unit: 'm',
      ...mQty(plan.peM, waste),
      note: 'Metalni dijelovi / kanalica / armature',
    },
    {
      id: 'conduit-16',
      name: 'Rebrasti bužir Ø16 mm',
      unit: 'm',
      ...mQty(conduit16, waste),
    },
    {
      id: 'conduit-20',
      name: 'Rebrasti bužir Ø20 mm',
      unit: 'm',
      ...mQty(conduit20, waste),
    },
    {
      id: 'conduit-25',
      name: 'Rebrasti bužir Ø25 mm',
      unit: 'm',
      ...mQty(conduit25, waste),
    },
    {
      id: 'box-60',
      name: 'Ugradbena dozna Ø60 mm (duboka)',
      unit: 'kom',
      ...pQty(boxes, waste),
      note: 'Lakše spajanje · preporuka 60 mm',
    },
    {
      id: 'wago',
      name: 'WAGO kleme / spojnice',
      unit: 'kom',
      ...pQty(wago, waste),
    },
    {
      id: 'panel',
      name: `Razvodni ormar ${plan.panelModules} modula`,
      unit: 'kom',
      cleanQty: 1,
      wasteQty: 0,
      totalQty: 1,
      note: `Potrebno ≈ ${plan.moduleCount} + 20% rezervе`,
    },
    {
      id: 'main-switch',
      name: 'Glavna sklopka',
      unit: 'kom',
      cleanQty: 1,
      wasteQty: 0,
      totalQty: 1,
    },
    {
      id: 'rcd',
      name: 'FID / RCD 40A / 0,03A (30 mA)',
      unit: 'kom',
      cleanQty: 1,
      wasteQty: 0,
      totalQty: 1,
      note: 'Obavezno za mokre prostore i utičnice',
    },
    {
      id: 'breaker-b10',
      name: 'Automatski osigurač B10A (rasvjeta)',
      unit: 'kom',
      cleanQty: Math.max(1, plan.circuits.filter((c) => c.breaker === 'B10A').length),
      wasteQty: 0,
      totalQty: Math.max(1, plan.circuits.filter((c) => c.breaker === 'B10A').length),
    },
    {
      id: 'breaker-b16',
      name: 'Automatski osigurač B16A (utičnice)',
      unit: 'kom',
      cleanQty: Math.max(
        1,
        plan.circuits.filter((c) => c.breaker === 'B16A').length,
      ),
      wasteQty: 0,
      totalQty: Math.max(
        1,
        plan.circuits.filter((c) => c.breaker === 'B16A').length,
      ),
    },
    {
      id: 'spd',
      name: 'Prenaponska zaštita SPD Tip 2',
      unit: 'kom',
      cleanQty: 1,
      wasteQty: 0,
      totalQty: 1,
    },
    {
      id: 'busbar',
      name: 'Češljaste sabirnice (L/N/PE)',
      unit: 'komplet',
      cleanQty: 1,
      wasteQty: 0,
      totalQty: 1,
    },
  )

  const c16Count = plan.circuits.filter((c) => c.breaker.startsWith('C16')).length
  if (c16Count > 0) {
    materials.push({
      id: 'breaker-c16',
      name: 'Automatski osigurač C16A (jaki potrošači)',
      unit: 'kom',
      cleanQty: c16Count,
      wasteQty: 0,
      totalQty: c16Count,
      note: plan.circuits.filter((c) => c.dedicated).map((c) => c.label).join(', ') || undefined,
    })
  }

  if (p.socketsNormal > 0) {
    materials.push({
      id: 'socket-std',
      name: 'Utičnica obična',
      unit: 'kom',
      cleanQty: p.socketsNormal,
      wasteQty: 0,
      totalQty: p.socketsNormal,
    })
  }
  if (p.socketsMulti > 0) {
    materials.push({
      id: 'socket-multi',
      name: 'Utičnica dvostruka / trostruka',
      unit: 'kom',
      cleanQty: p.socketsMulti,
      wasteQty: 0,
      totalQty: p.socketsMulti,
    })
  }
  if (p.socketsIp44 > 0) {
    materials.push({
      id: 'socket-ip44',
      name: 'Utičnica IP44 / IP55 s poklopcem',
      unit: 'kom',
      cleanQty: p.socketsIp44,
      wasteQty: 0,
      totalQty: p.socketsIp44,
      note: 'Mokri prostori · van Zone 0/1',
    })
  }
  if (switches > 0) {
    materials.push({
      id: 'switches',
      name: 'Prekidači (obični / serijski / izmjenični)',
      unit: 'kom',
      cleanQty: switches,
      wasteQty: 0,
      totalQty: switches,
    })
  }
  if (lights > 0) {
    materials.push({
      id: 'light-points',
      name: 'Rasvjetno mjesto / priključnica',
      unit: 'kom',
      cleanQty: lights,
      wasteQty: 0,
      totalQty: lights,
    })
  }
  const fixed =
    (p.boiler ? 1 : 0) + (p.washingMachine ? 1 : 0) + (p.dryer ? 1 : 0) + (p.oven ? 1 : 0)
  if (fixed > 0) {
    materials.push({
      id: 'fixed-outlet',
      name: 'Stalni priključak (bojler / grijalica / aparat)',
      unit: 'kom',
      cleanQty: fixed,
      wasteQty: 0,
      totalQty: fixed,
    })
  }

  // Ukloni C16 red ako je 0
  const filtered = materials.filter((m) => !(m.id === 'breaker-c16' && m.totalQty === 0))

  const cutList: CutListItem[] = [
    {
      id: 'cut-c15',
      label: 'Kabel 3×1,5',
      lengthCm: roundTo(plan.cable15M * 100),
      count: 1,
      fromStockCm: roundTo(plan.cable15M * 100),
    },
    {
      id: 'cut-c25',
      label: 'Kabel 3×2,5',
      lengthCm: roundTo(plan.cable25M * 100),
      count: 1,
      fromStockCm: roundTo(plan.cable25M * 100),
    },
  ]

  return {
    materials: filtered,
    cutList,
    summary: plan.summary,
    extras: {
      circuits: plan.circuits.length,
      panelModules: plan.panelModules,
      cable15M: plan.cable15M,
      cable25M: plan.cable25M,
      cable5x4M: plan.cable5x4M,
      peM: plan.peM,
      boxes,
      dedicated: plan.circuits.filter((c) => c.dedicated).length,
      socketHeightCm: 30,
      switchHeightCm: 110,
      counterHeightCm: 112,
    },
  }
}

function mQty(meters: number, waste: number) {
  const factor = 1 + Math.max(0, waste) / 100
  const clean = roundTo(meters / factor, 1)
  return {
    cleanQty: clean,
    wasteQty: roundTo(Math.max(0, meters - clean), 1),
    totalQty: roundTo(meters, 1),
    wastePercent: waste,
  }
}

function pQty(n: number, waste: number) {
  const q = withPurchase(n, waste)
  return {
    cleanQty: q.cleanQty,
    wasteQty: q.wasteQty,
    totalQty: q.totalQty,
    wastePercent: waste,
  }
}

export type ElecDeviceKind =
  | 'light'
  | 'socket'
  | 'socketMulti'
  | 'socketIp44'
  | 'switch'
  | 'switchSeries'
  | 'panel'
  | 'dedicated'

export type ElecWall = 'n' | 's' | 'e' | 'w'

export interface ElecRoom {
  id: string
  label: string
  xCm: number
  yCm: number
  wCm: number
  hCm: number
}

export interface ElecDevice {
  id: string
  kind: ElecDeviceKind
  xCm: number
  yCm: number
  wall?: ElecWall
  catalogNo: number
  label: string
  roomId: string
}

export interface ElecOpening {
  id: string
  kind: 'door' | 'window'
  xCm: number
  yCm: number
  wCm: number
  wall: ElecWall
  swing?: 1 | -1
}

export interface ElectricalFloorLayout {
  mode: 'apartment' | 'single'
  outerWCm: number
  outerHCm: number
  wallCm: number
  rooms: ElecRoom[]
  devices: ElecDevice[]
  openings: ElecOpening[]
  panelModules: number
}

function roomCenter(r: ElecRoom): { x: number; y: number } {
  return { x: r.xCm + r.wCm / 2, y: r.yCm + r.hCm / 2 }
}

/** CAD tlocrt: stan (primjer) ili jedna prostorija — tačke bez trasa kablova. */
export function resolveElectricalFloorLayout(p: ElectricalParams): ElectricalFloorLayout {
  const circ = resolveElectricalCircuits(p)

  if (p.scope === 'bathroom') {
    return buildSingleRoomLayout(p, circ.panelModules, {
      id: 'wc',
      label: 'KUPATILO / WC',
      wCm: Math.max(160, Math.round(Math.sqrt(Math.max(3, p.areaM2)) * 100)),
      hCm: Math.max(
        140,
        Math.round((Math.max(3, p.areaM2) * 10000) / Math.max(160, Math.sqrt(p.areaM2) * 100)),
      ),
    })
  }
  if (p.scope === 'garage') {
    return buildSingleRoomLayout(p, circ.panelModules, {
      id: 'garage',
      label: 'GARAŽA',
      wCm: Math.max(300, Math.round(Math.sqrt(Math.max(12, p.areaM2)) * 110)),
      hCm: Math.max(
        400,
        Math.round((Math.max(12, p.areaM2) * 10000) / Math.max(300, Math.sqrt(p.areaM2) * 110)),
      ),
    })
  }
  // Jedna prostorija samo za mali „room”; inače CAD stan kao na tehničkom primjeru
  if (p.scope === 'room' && p.areaM2 < 25) {
    return buildSingleRoomLayout(p, circ.panelModules, {
      id: 'room',
      label: 'PROSTORIJA',
      wCm: Math.max(280, Math.round(Math.sqrt(Math.max(8, p.areaM2)) * 100)),
      hCm: Math.max(
        240,
        Math.round((Math.max(8, p.areaM2) * 10000) / Math.max(280, Math.sqrt(p.areaM2) * 100)),
      ),
    })
  }

  // Stan — raspored kao na CAD primjeru (RADNA / DNEVNI / KUHINJA / WC / ULAZ)
  const wallCm = 10
  const rooms: ElecRoom[] = [
    { id: 'radna', label: 'RADNA SOBA', xCm: 0, yCm: 0, wCm: 210, hCm: 230 },
    { id: 'dnevni-top', label: '', xCm: 210, yCm: 0, wCm: 220, hCm: 230 },
    { id: 'kuhinja', label: 'KUHINJA', xCm: 430, yCm: 0, wCm: 260, hCm: 260 },
    { id: 'dnevni', label: 'DNEVNI BORAVAK', xCm: 0, yCm: 230, wCm: 430, hCm: 270 },
    { id: 'wc', label: 'WC', xCm: 0, yCm: 500, wCm: 170, hCm: 140 },
    { id: 'ulaz', label: 'ULAZ', xCm: 170, yCm: 500, wCm: 260, hCm: 140 },
    { id: 'ostava', label: 'OSTAVA', xCm: 430, yCm: 260, wCm: 260, hCm: 380 },
  ]
  const outerWCm = 690
  const outerHCm = 640
  const openings: ElecOpening[] = [
    { id: 'door-ulaz', kind: 'door', xCm: 220, yCm: 640, wCm: 90, wall: 's', swing: 1 },
    { id: 'door-wc', kind: 'door', xCm: 170, yCm: 520, wCm: 70, wall: 'e', swing: -1 },
    { id: 'door-radna', kind: 'door', xCm: 210, yCm: 160, wCm: 80, wall: 'e', swing: 1 },
    { id: 'door-kuhinja', kind: 'door', xCm: 430, yCm: 180, wCm: 80, wall: 'w', swing: 1 },
    { id: 'win-radna', kind: 'window', xCm: 40, yCm: 0, wCm: 120, wall: 'n' },
    { id: 'win-dnevni', kind: 'window', xCm: 80, yCm: 500, wCm: 0, wall: 's' },
    { id: 'win-dnevni-s', kind: 'window', xCm: 250, yCm: 500, wCm: 140, wall: 's' },
    { id: 'win-kuhinja', kind: 'window', xCm: 480, yCm: 0, wCm: 140, wall: 'n' },
  ].filter((o) => o.wCm > 0)

  const devices: ElecDevice[] = []
  let cat = 1
  const push = (
    kind: ElecDeviceKind,
    xCm: number,
    yCm: number,
    label: string,
    roomId: string,
    wall?: ElecWall,
  ) => {
    devices.push({
      id: `dev-${kind}-${devices.length}`,
      kind,
      xCm,
      yCm,
      wall,
      catalogNo: cat++,
      label,
      roomId,
    })
  }

  // GRO u ulazu
  push('panel', 200, 560, `GRO ${circ.panelModules}`, 'ulaz', 'w')

  const lightRooms = rooms.filter((r) => r.id !== 'dnevni-top' && r.id !== 'ostava')
  const lightCount = Math.max(1, Math.round(p.lights))
  for (let i = 0; i < lightCount; i++) {
    const r = lightRooms[i % lightRooms.length]!
    const c = roomCenter(r)
    const ox = (i % 3) * 28 - 28
    const oy = Math.floor(i / lightRooms.length) * 36
    push('light', c.x + ox, Math.min(r.yCm + r.hCm - 40, c.y + oy), 'Rasvjeta', r.id)
  }

  const swSimple = Math.max(0, Math.round(p.switchesSimple))
  const swSeries = Math.max(0, Math.round(p.switchesSeries))
  const swAlt = Math.max(0, Math.round(p.switchesAlternating))
  const switchSlots: Array<{ x: number; y: number; roomId: string; wall: ElecWall }> = [
    { x: 300, y: 560, roomId: 'ulaz', wall: 'n' },
    { x: 150, y: 540, roomId: 'wc', wall: 'e' },
    { x: 200, y: 200, roomId: 'radna', wall: 'e' },
    { x: 440, y: 200, roomId: 'kuhinja', wall: 'w' },
    { x: 100, y: 280, roomId: 'dnevni', wall: 'n' },
    { x: 380, y: 280, roomId: 'dnevni', wall: 'n' },
  ]
  let si = 0
  for (let i = 0; i < swSimple; i++) {
    const s = switchSlots[si++ % switchSlots.length]!
    push('switch', s.x, s.y, 'Prekidač', s.roomId, s.wall)
  }
  for (let i = 0; i < swSeries; i++) {
    const s = switchSlots[si++ % switchSlots.length]!
    push('switchSeries', s.x + 14, s.y, 'Serijski prekidač', s.roomId, s.wall)
  }
  for (let i = 0; i < swAlt; i++) {
    const s = switchSlots[si++ % switchSlots.length]!
    push('switch', s.x + 8, s.y + 10, 'Naizmjenični', s.roomId, s.wall)
  }

  const sockN = Math.max(0, Math.round(p.socketsNormal))
  const sockSlots: Array<{ x: number; y: number; roomId: string; wall: ElecWall }> = [
    { x: 40, y: 100, roomId: 'radna', wall: 'w' },
    { x: 40, y: 180, roomId: 'radna', wall: 'w' },
    { x: 160, y: 40, roomId: 'radna', wall: 'n' },
    { x: 40, y: 320, roomId: 'dnevni', wall: 'w' },
    { x: 40, y: 400, roomId: 'dnevni', wall: 'w' },
    { x: 200, y: 480, roomId: 'dnevni', wall: 's' },
    { x: 320, y: 480, roomId: 'dnevni', wall: 's' },
    { x: 400, y: 320, roomId: 'dnevni', wall: 'e' },
    { x: 480, y: 80, roomId: 'kuhinja', wall: 'n' },
    { x: 660, y: 120, roomId: 'kuhinja', wall: 'e' },
    { x: 80, y: 560, roomId: 'wc', wall: 'w' },
    { x: 300, y: 620, roomId: 'ulaz', wall: 's' },
  ]
  for (let i = 0; i < sockN; i++) {
    const s = sockSlots[i % sockSlots.length]!
    const row = Math.floor(i / sockSlots.length)
    push('socket', s.x + row * 12, s.y + row * 8, 'Utičnica', s.roomId, s.wall)
  }

  const multi = Math.max(0, Math.round(p.socketsMulti))
  for (let i = 0; i < multi; i++) {
    const baseX = 500 + (i % 2) * 50
    const baseY = 200 + Math.floor(i / 2) * 40
    push('socketMulti', baseX, baseY, 'Višestruka utičnica', 'kuhinja', 'e')
  }

  const ip44 = Math.max(0, Math.round(p.socketsIp44))
  for (let i = 0; i < ip44; i++) {
    if (i % 2 === 0) push('socketIp44', 100 + i * 20, 580, 'IP44', 'wc', 's')
    else push('socketIp44', 520 + i * 18, 240, 'IP44', 'kuhinja', 's')
  }

  const dedicated: Array<{ on: boolean; label: string; x: number; y: number; roomId: string }> = [
    { on: p.boiler, label: 'Bojler', x: 120, y: 620, roomId: 'wc' },
    { on: p.washingMachine, label: 'Veš mašina', x: 60, y: 600, roomId: 'wc' },
    { on: p.oven, label: 'Pećnica', x: 560, y: 180, roomId: 'kuhinja' },
    { on: p.induction3ph, label: 'Indukcija 3f', x: 600, y: 100, roomId: 'kuhinja' },
    { on: p.acUnit, label: 'Klima', x: 380, y: 40, roomId: 'dnevni-top' },
    { on: p.dryer, label: 'Sušilica', x: 140, y: 620, roomId: 'wc' },
    { on: p.floorHeating, label: 'Podno grijanje', x: 250, y: 350, roomId: 'dnevni' },
  ]
  for (const d of dedicated) {
    if (!d.on) continue
    push('dedicated', d.x, d.y, d.label, d.roomId, 'e')
  }

  return {
    mode: 'apartment',
    outerWCm,
    outerHCm,
    wallCm,
    rooms,
    devices,
    openings,
    panelModules: circ.panelModules,
  }
}

function buildSingleRoomLayout(
  p: ElectricalParams,
  panelModules: number,
  room: { id: string; label: string; wCm: number; hCm: number },
): ElectricalFloorLayout {
  const wallCm = 10
  const rooms: ElecRoom[] = [{ id: room.id, label: room.label, xCm: 0, yCm: 0, wCm: room.wCm, hCm: room.hCm }]
  const devices: ElecDevice[] = []
  let cat = 1
  const push = (
    kind: ElecDeviceKind,
    xCm: number,
    yCm: number,
    label: string,
    wall?: ElecWall,
  ) => {
    devices.push({
      id: `dev-${kind}-${devices.length}`,
      kind,
      xCm,
      yCm,
      wall,
      catalogNo: cat++,
      label,
      roomId: room.id,
    })
  }

  push('panel', 18, room.hCm - 40, `GRO ${panelModules}`, 'w')
  const lights = Math.max(1, Math.round(p.lights))
  for (let i = 0; i < lights; i++) {
    push('light', room.wCm * (0.35 + (i % 3) * 0.2), room.hCm * (0.35 + Math.floor(i / 3) * 0.2), 'Rasvjeta')
  }
  const sw = Math.max(0, Math.round(p.switchesSimple + p.switchesSeries + p.switchesAlternating))
  for (let i = 0; i < sw; i++) {
    const series = i < p.switchesSeries
    push(series ? 'switchSeries' : 'switch', 30 + i * 28, room.hCm - 25, series ? 'Serijski' : 'Prekidač', 's')
  }
  const socks = Math.max(0, Math.round(p.socketsNormal))
  for (let i = 0; i < socks; i++) {
    push('socket', 50 + i * Math.max(36, (room.wCm - 80) / Math.max(1, socks)), room.hCm - 14, 'Utičnica', 's')
  }
  for (let i = 0; i < Math.round(p.socketsMulti); i++) {
    push('socketMulti', room.wCm - 50, 60 + i * 40, 'Višestruka', 'e')
  }
  for (let i = 0; i < Math.round(p.socketsIp44); i++) {
    push('socketIp44', 40 + i * 40, 40, 'IP44', 'n')
  }
  if (p.boiler) push('dedicated', room.wCm - 40, 80, 'Bojler', 'e')
  if (p.washingMachine) push('dedicated', room.wCm - 40, 130, 'Veš mašina', 'e')

  return {
    mode: 'single',
    outerWCm: room.wCm + wallCm * 2,
    outerHCm: room.hCm + wallCm * 2,
    wallCm,
    rooms,
    devices,
    openings: [
      {
        id: 'door-main',
        kind: 'door',
        xCm: Math.max(20, room.wCm * 0.15),
        yCm: room.hCm,
        wCm: 80,
        wall: 's',
        swing: 1,
      },
    ],
    panelModules,
  }
}

export function electricalGeometry(p: ElectricalParams) {
  const plan = resolveElectricalCircuits(p)
  const layout = resolveElectricalFloorLayout(p)
  const wallW = Math.max(3, layout.outerWCm / 100)
  return {
    areaM2: p.areaM2,
    wallWidthM: wallW,
    wallHeightM: 2.5,
    scope: p.scope,
    circuits: plan.circuits,
    panelModules: plan.panelModules,
    socketsNormal: p.socketsNormal,
    socketsIp44: p.socketsIp44,
    lights: p.lights,
    switches: p.switchesSimple + p.switchesSeries + p.switchesAlternating,
    socketHeightCm: 30,
    switchHeightCm: 110,
    counterHeightCm: 112,
    layout,
  }
}
