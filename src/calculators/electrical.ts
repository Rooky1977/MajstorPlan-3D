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

export function electricalGeometry(p: ElectricalParams) {
  const plan = resolveElectricalCircuits(p)
  const wallW = Math.max(3, Math.sqrt(Math.max(4, p.areaM2)))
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
  }
}
