/**
 * OPCIONI lokalni parser (BHS) — bez AI. Nikad ne blokira ručni unos.
 */

import {
  applyDrywallDefaults,
  detectDrywallIntent,
} from '../calculators/drywall'
import {
  applyFireplacePurpose,
  describeAutoFireplaceParams,
  detectFireplacePurpose,
  fireplacePurposeLabel,
} from '../calculators/fireplace'
import {
  applyBathroomLayoutPreset,
  detectBathroomIntent,
  resolveBathroomLayout,
} from '../calculators/bathroom'
import {
  detectElectricalIntent,
  resolveElectricalCircuits,
} from '../calculators/electrical'
import {
  DEFAULT_SIDE_ENTRANCE_WIDTH_CM,
  describeSideEntranceParams,
  detectSideEntranceIntent,
  resolveSideEntrance,
} from '../calculators/sideEntrance'
import { recommendGateProfiles } from '../calculators/profileRecommend'
import type {
  BathroomParams,
  ElectricalParams,
  FireplaceParams,
  GateFenceParams,
  ModuleId,
  PaintingParams,
} from '../types/project'
import {
  DEFAULT_BATHROOM,
  DEFAULT_ELECTRICAL,
  DEFAULT_FIREPLACE,
  DEFAULT_GATE_FENCE,
  DEFAULT_PAINTING,
} from '../types/project'

export interface ParseResult {
  moduleHint?: ModuleId
  patches: {
    gateFence?: Partial<GateFenceParams>
    fireplace?: Partial<FireplaceParams>
    painting?: Partial<PaintingParams>
    bathroom?: Partial<BathroomParams>
    electrical?: Partial<ElectricalParams>
  }
  notes: string[]
  usedExternalLlm: false
  /** true = dimenzije/tip pokreću auto-preporuku (bez ručnih profila u tekstu). */
  gatePreferAuto?: boolean
}

function num(s: string): number {
  return Number(s.replace(',', '.'))
}

function matchNum(text: string, patterns: RegExp[]): number | undefined {
  for (const re of patterns) {
    const m = text.match(re)
    if (m?.[1]) return num(m[1])
  }
  return undefined
}

/** "400x150", "400×150 cm", "4x1.5 m" → cm */
function parsePairCm(text: string): { w?: number; h?: number } {
  const mCm = text.match(/(\d+(?:[.,]\d+)?)\s*[x×]\s*(\d+(?:[.,]\d+)?)\s*cm/i)
  if (mCm) return { w: num(mCm[1]), h: num(mCm[2]) }
  const mBare = text.match(
    /(?:kapij[ae]?|ograd[ae]?|klizn\w*|kupatil\w*|kupaonic\w*)\s+(\d+(?:[.,]\d+)?)\s*[x×]\s*(\d+(?:[.,]\d+)?)/i,
  )
  if (mBare) {
    let w = num(mBare[1])
    let h = num(mBare[2])
    if (w <= 12 && h <= 5) {
      w *= 100
      h *= 100
    }
    return { w, h }
  }
  const mM = text.match(/(\d+(?:[.,]\d+)?)\s*[x×]\s*(\d+(?:[.,]\d+)?)\s*m(?![²2])/i)
  if (mM) return { w: num(mM[1]) * 100, h: num(mM[2]) * 100 }
  return {}
}

function detectModule(text: string): ModuleId | undefined {
  const t = text.toLowerCase()
  if (/kamin|ro[sš]tilj|lož|loziste|šamot|shamot|dimnjak|cigl|janj|ra[zž]anj|stoli[cć]/.test(t))
    return 'fireplace'
  // Elektro prije kupatila kad je eksplicitno (FID/kabl/utičnice) — „bojler” ne smije preuzeti modul.
  if (
    detectElectricalIntent(t) &&
    /elektro|struj|fid\b|rcd|utičnic|uticnic|prekidač|prekidac|kabl|osigurač|osigurac|ormar|rasvjet|dozn|bužir|buzir/i.test(
      t,
    )
  ) {
    return 'electrical'
  }
  if (detectBathroomIntent(t)) return 'bathroom'
  if (detectElectricalIntent(t)) return 'electrical'
  if (detectDrywallIntent(t) || /kre[cč]|farb|boj|plafon|prostorij|zidov|grund|podlog/.test(t)) {
    return 'painting'
  }
  if (/klizn|kapij|ograd|kril|letv|stub|profil|šark|shark|šina|sina|točki|tocki/.test(t)) {
    return 'gateFence'
  }
  return undefined
}

export function parseProjectHintLocally(text: string): ParseResult {
  const raw = text.trim()
  const notes: string[] = []
  if (!raw) {
    return {
      patches: {},
      notes: ['Unesite tekst ili koristite ručne parametre u formi.'],
      usedExternalLlm: false,
    }
  }

  let moduleHint = detectModule(raw)
  const gateFence: Partial<GateFenceParams> = {}
  const fireplace: Partial<FireplaceParams> = {}
  const painting: Partial<PaintingParams> = {}
  const bathroom: Partial<BathroomParams> = {}
  const electrical: Partial<ElectricalParams> = {}
  let explicitProfiles = false

  const isSliding = /klizn/i.test(raw)
  const isDouble = /dvokril/i.test(raw)
  const isSingle = /jednokril/i.test(raw)
  const isFence = /ograd/i.test(raw) && !/kapij/i.test(raw)

  if (isSliding || isDouble || isSingle || isFence || /kapij/i.test(raw)) {
    moduleHint = 'gateFence'
  }

  if (moduleHint === 'gateFence') notes.push('Modul: Kapija / Ograda')
  if (moduleHint === 'fireplace') notes.push('Modul: Zidani kamin / Roštilj')
  if (moduleHint === 'painting') notes.push('Modul: Krečenje / Farbanje')
  if (moduleHint === 'bathroom') notes.push('Modul: Kupatilo')
  if (moduleHint === 'electrical') notes.push('Modul: Elektroinstalacije')

  if (isSliding) {
    gateFence.mode = 'sliding'
    if (!/(\d+(?:[.,]\d+)?)\s*[x×]\s*(\d+(?:[.,]\d+)?)/.test(raw)) {
      gateFence.widthCm = 400
      gateFence.heightCm = 150
    }
    notes.push('Režim: klizna kapija')
  } else if (isDouble) {
    gateFence.mode = 'double'
    notes.push('Režim: dvokrilna kapija')
  } else if (isSingle) {
    gateFence.mode = 'single'
    notes.push('Režim: jednokrilna kapija')
  } else if (isFence) {
    gateFence.mode = 'fence'
    notes.push('Režim: ograda')
  }

  const wantsSideEntrance = detectSideEntranceIntent(raw)
  if (wantsSideEntrance) {
    moduleHint = 'gateFence'
    gateFence.sideEntrance = true
    const sideW = matchNum(raw, [
      /(?:poseban|zaseban|zasebn\w*|neovisan|neovisn\w*|bočn\w*|bocn\w*|pješačk\w*|pjesack\w*)\s+(?:ulaz|kapij|vratan)\w*\s*[:=]?\s*(\d+(?:[.,]\d+)?)\s*cm/i,
      /(?:ulaz|kapij|vratan)\w*\s+[:=]?\s*(\d+(?:[.,]\d+)?)\s*cm\s*(?:(?:poseban|zaseban|neovisan|pješač|pjesac|bočn|bocn))/i,
    ])
    gateFence.sideEntranceWidthCm = sideW ?? DEFAULT_SIDE_ENTRANCE_WIDTH_CM
    if (!gateFence.mode && (isSliding || /klizn/i.test(raw))) {
      gateFence.mode = 'sliding'
    }
    if (!gateFence.heightCm && !/(\d+(?:[.,]\d+)?)\s*[x×]\s*(\d+(?:[.,]\d+)?)/.test(raw)) {
      if (gateFence.mode === 'sliding' || isSliding) gateFence.heightCm = 150
    }
  }

  const pair = parsePairCm(raw)
  const widthCm =
    pair.w ??
    matchNum(raw, [
      /(?:širina|sirina|otvor)\s*[:=]?\s*(\d+(?:[.,]\d+)?)\s*cm/i,
      /(\d+(?:[.,]\d+)?)\s*cm\s*(?:širina|sirina|otvor)/i,
    ])
  const heightCm =
    pair.h ??
    matchNum(raw, [
      /(?:visina)\s*[:=]?\s*(\d+(?:[.,]\d+)?)\s*cm/i,
      /(\d+(?:[.,]\d+)?)\s*cm\s*(?:visina)/i,
    ])

  const widthM = matchNum(raw, [/(?:širina|sirina|otvor)\s*[:=]?\s*(\d+(?:[.,]\d+)?)\s*m(?![²2])/i])
  const heightMGate = matchNum(raw, [/(?:visina)\s*[:=]?\s*(\d+(?:[.,]\d+)?)\s*m(?![²2])/i])

  const applyGateDims =
    !moduleHint || moduleHint === 'gateFence' || Boolean(isSliding || isDouble || isSingle || isFence)
  if (applyGateDims && widthCm !== undefined) {
    gateFence.widthCm = widthCm
    notes.push(`Širina/otvor: ${widthCm} cm`)
  } else if (widthM !== undefined && moduleHint === 'gateFence') {
    gateFence.widthCm = widthM * 100
    notes.push(`Širina/otvor: ${gateFence.widthCm} cm (iz metara)`)
  }
  if (applyGateDims && heightCm !== undefined) {
    gateFence.heightCm = heightCm
    notes.push(`Visina: ${heightCm} cm`)
  } else if (heightMGate !== undefined && moduleHint === 'gateFence') {
    gateFence.heightCm = heightMGate * 100
    notes.push(`Visina: ${gateFence.heightCm} cm (iz metara)`)
  }

  const rail = matchNum(raw, [
    /(?:šina|sina|traka|šina\/traka)\s*[:=]?\s*(\d+(?:[.,]\d+)?)\s*cm/i,
    /(\d+(?:[.,]\d+)?)\s*cm\s*(?:šina|sina|traka)/i,
  ])
  const wheels = matchNum(raw, [
    /(\d+)\s*(?:točki[cć]a|tockica|točka|tocka|kotač|kotac)/i,
    /(?:točki[cć]i|tockici)\s*[:=]?\s*(\d+)/i,
  ])

  const ram = raw.match(/(?:ram|okvir|profil)\s*[:=]?\s*(\d+(?:[.,]\d+)?)\s*[x×]\s*(\d+(?:[.,]\d+)?)/i)
  let ramOverride: { a: number; b: number } | undefined
  if (ram) {
    let a = num(ram[1])
    let b = num(ram[2])
    if (a > 15) {
      a /= 10
      b /= 10
    }
    ramOverride = { a, b }
    explicitProfiles = true
    notes.push(`Ram (ručno): ${a * 10}×${b * 10} mm`)
  }

  const fill = raw.match(
    /(?:ispuna|letv\w*|rešetk\w*|resetk\w*)\s*[:=]?\s*(\d+(?:[.,]\d+)?)\s*[x×]\s*(\d+(?:[.,]\d+)?)/i,
  )
  let fillOverride: { a: number; b: number } | undefined
  if (fill) {
    let a = num(fill[1])
    let b = num(fill[2])
    if (a > 15) {
      a /= 10
      b /= 10
    }
    fillOverride = { a, b }
    explicitProfiles = true
    notes.push(`Ispuna (ručno): ${a * 10}×${b * 10} mm`)
  }

  const wallMm = matchNum(raw, [
    /(?:stijenka|stijenke|debljina)\s*[:=]?\s*(\d+(?:[.,]\d+)?)\s*mm/i,
    /(\d+(?:[.,]\d+)?)\s*mm\s*(?:stijenka|stijenke)/i,
  ])
  if (wallMm !== undefined) {
    explicitProfiles = true
    notes.push(`Stijenka (ručno): ${wallMm} mm`)
  }

  if (rail !== undefined) {
    explicitProfiles = true
    notes.push(`Šina (ručno): ${rail} cm`)
  }
  if (wheels !== undefined) {
    explicitProfiles = true
    notes.push(`Točkići (ručno): ${Math.max(2, Math.round(wheels))}`)
  }

  // Auto-preporuka profila prema dimenzijama / tipu
  if (moduleHint === 'gateFence' && (gateFence.mode || gateFence.widthCm || gateFence.heightCm || wantsSideEntrance)) {
    const mode = gateFence.mode ?? 'sliding'
    const w = gateFence.widthCm ?? (mode === 'sliding' ? 400 : 300)
    const h = gateFence.heightCm ?? (mode === 'sliding' ? 150 : 180)
    gateFence.mode = mode
    gateFence.widthCm = w
    gateFence.heightCm = h
    const rec = recommendGateProfiles(mode, w, h)
    Object.assign(gateFence, rec.values)
    notes.push(`Auto-preporuka: klasa ${rec.tier} (${rec.tierLabel})`)
    if (mode === 'sliding') {
      notes.push(`Šina/beton: ${rec.values.railLengthCm} cm · točkići ${rec.values.wheelCount}`)
    }
    if (wantsSideEntrance || gateFence.sideEntrance) {
      gateFence.sideEntrance = true
      if (!(gateFence.sideEntranceWidthCm && gateFence.sideEntranceWidthCm > 0)) {
        gateFence.sideEntranceWidthCm = DEFAULT_SIDE_ENTRANCE_WIDTH_CM
      }
      const sideLayout = resolveSideEntrance({
        ...DEFAULT_GATE_FENCE,
        ...gateFence,
        mode,
        widthCm: w,
        heightCm: h,
        sideEntrance: true,
        sideEntranceWidthCm: gateFence.sideEntranceWidthCm,
      })
      for (const line of describeSideEntranceParams(sideLayout)) {
        notes.push(line)
      }
    }
  }

  if (ramOverride) {
    gateFence.frameProfileCm = ramOverride.a
    gateFence.frameThicknessCm = ramOverride.b
  }
  if (fillOverride) {
    gateFence.slatWidthCm = fillOverride.a
    gateFence.slatThicknessCm = fillOverride.b
  }
  if (wallMm !== undefined) {
    gateFence.wallThicknessMm = wallMm
    gateFence.fillWallThicknessMm = wallMm
  }
  if (rail !== undefined) gateFence.railLengthCm = rail
  if (wheels !== undefined) gateFence.wheelCount = Math.max(2, Math.round(wheels))

  const gap = matchNum(raw, [
    /(?:razmak|korak|međuprostor|meduprostor)\s*[:=]?\s*(\d+(?:[.,]\d+)?)\s*cm/i,
  ])
  if (gap !== undefined) {
    gateFence.slatGapCm = gap
    notes.push(`Razmak/korak: ${gap} cm`)
  }

  if (/horizontal/i.test(raw)) {
    gateFence.slatOrientation = 'horizontal'
    notes.push('Ispuna: horizontalna')
  } else if (/vertikal/i.test(raw)) {
    gateFence.slatOrientation = 'vertical'
    notes.push('Ispuna: vertikalna')
  }

  const stock = matchNum(raw, [
    /(?:šipka|sipka)\s*(?:od|u prodaji|=|:)?\s*(\d+(?:[.,]\d+)?)\s*cm/i,
  ])
  if (stock !== undefined) {
    gateFence.stockLengthCm = stock
    notes.push(`Šipka u prodaji: ${stock} cm`)
  }

  const waste = matchNum(raw, [
    /(?:otpad|rezerva|lom)\s*[:=]?\s*(\d+(?:[.,]\d+)?)\s*%/i,
    /(\d+(?:[.,]\d+)?)\s*%\s*(?:otpada|rezerve|loma)/i,
  ])

  const depthCm = matchNum(raw, [/(?:dubina)\s*[:=]?\s*(\d+(?:[.,]\d+)?)\s*cm/i])
  const fireplacePurpose = detectFireplacePurpose(raw)
  if (
    moduleHint === 'fireplace' ||
    fireplacePurpose ||
    /kamin|ro[sš]tilj|janj|ra[zž]anj|stoli[cć]/i.test(raw)
  ) {
    moduleHint = 'fireplace'
    const purpose = fireplacePurpose ?? 'standard'
    // Bez ručnih dimenzija → pun majstorski preset; inače preset + veće unesene mjere
    const auto = applyFireplacePurpose(DEFAULT_FIREPLACE, purpose)
    Object.assign(fireplace, auto)
    if (widthCm !== undefined) {
      fireplace.widthCm = Math.max(auto.widthCm, widthCm)
      notes.push(`Kamin širina (uneseno): ${widthCm} cm`)
    }
    if (heightCm !== undefined) {
      fireplace.heightCm = Math.max(auto.heightCm, heightCm)
      notes.push(`Kamin visina (uneseno): ${heightCm} cm`)
    }
    if (depthCm !== undefined) {
      fireplace.depthCm = Math.max(auto.depthCm, depthCm)
      notes.push(`Kamin dubina (uneseno): ${depthCm} cm`)
    }
    notes.push(`Namjena: ${fireplacePurposeLabel(purpose)} — parametri automatski`)
    for (const line of describeAutoFireplaceParams(fireplace as FireplaceParams)) {
      notes.push(line)
    }
  }

  const wantsDrywall = detectDrywallIntent(raw)
  if (wantsDrywall || moduleHint === 'painting' || /kre[cč]|farb|boj/i.test(raw)) {
    moduleHint = 'painting'
    if (wantsDrywall) {
      const dwPair = parsePairCm(raw)
      const dwW =
        dwPair.w ??
        matchNum(raw, [
          /(?:otvor|rupa|vrata|pregrad)\w*\s*[:=]?\s*(\d+(?:[.,]\d+)?)\s*cm/i,
        ])
      const dwH =
        dwPair.h ??
        matchNum(raw, [/(?:visina)\s*[:=]?\s*(\d+(?:[.,]\d+)?)\s*cm/i])
      const bothSides = /obostran|dvostruk|sa\s+obe\s+stran/i.test(raw)
      const applied = applyDrywallDefaults(DEFAULT_PAINTING, {
        drywallWidthCm: dwW ?? 90,
        drywallHeightCm: dwH ?? 210,
        drywallSides: bothSides ? 2 : 1,
      })
      Object.assign(painting, {
        drywallEnabled: true,
        drywallSides: applied.drywallSides,
        drywallWidthCm: applied.drywallWidthCm,
        drywallHeightCm: applied.drywallHeightCm,
        drywallBoardWidthCm: applied.drywallBoardWidthCm,
        drywallBoardHeightCm: applied.drywallBoardHeightCm,
        drywallCdSpacingCm: applied.drywallCdSpacingCm,
        drywallStockCm: applied.drywallStockCm,
      })
      notes.push('Modul: Krečenje / Farbanje + suva gradnja (rigips)')
      notes.push(
        `Zatvaranje otvora: ${applied.drywallWidthCm}×${applied.drywallHeightCm} cm · ${applied.drywallSides === 2 ? 'obostrano' : 'jednostrano'} · UD/CD na ${applied.drywallCdSpacingCm} cm`,
      )
    }
    const lengthM = matchNum(raw, [/(?:dužina|duzina|duljina)\s*[:=]?\s*(\d+(?:[.,]\d+)?)\s*m/i])
    const widthMRoom = matchNum(raw, [/(?:širina|sirina)\s*[:=]?\s*(\d+(?:[.,]\d+)?)\s*m/i])
    const heightM = matchNum(raw, [/(?:visina)\s*[:=]?\s*(\d+(?:[.,]\d+)?)\s*m/i])
    const coats = matchNum(raw, [/(\d+)\s*(?:ruke|ruku|sloja)/i])
    if (lengthM !== undefined) {
      painting.roomLengthM = lengthM
      painting.useDirectArea = false
      notes.push(`Dužina: ${lengthM} m`)
    }
    if (widthMRoom !== undefined && !wantsDrywall) {
      painting.roomWidthM = widthMRoom
      notes.push(`Širina prostorije: ${widthMRoom} m`)
    }
    if (heightM !== undefined && !wantsDrywall) {
      painting.roomHeightM = heightM
      notes.push(`Visina: ${heightM} m`)
    }
    if (coats !== undefined) {
      painting.coats = Math.max(1, Math.round(coats))
      notes.push(`Ruke: ${painting.coats}`)
    }
  }

  // —— Kupatilo ——
  if (moduleHint === 'bathroom' || detectBathroomIntent(raw)) {
    moduleHint = 'bathroom'
    Object.assign(bathroom, { ...DEFAULT_BATHROOM })
    const pair = parsePairCm(raw)
    if (pair.w && pair.h) {
      bathroom.lengthCm = pair.w
      bathroom.widthCm = pair.h
      notes.push(`Kupatilo tlocrt: ${pair.w}×${pair.h} cm`)
    }
    if (/kad/i.test(raw)) {
      bathroom.wetZone = 'bathtub'
      notes.push('Mokra zona: kada')
    } else if (/tuš|tus|walk/i.test(raw)) {
      bathroom.wetZone = 'showerWalkIn'
      notes.push('Mokra zona: tuš walk-in')
    }
    if (/ugradben|vodokot/i.test(raw)) bathroom.wcType = 'wallHung'
    if (/klasičn|klasicn\w*\s+wc/i.test(raw)) bathroom.wcType = 'floor'
    bathroom.sinkCabinet = !/bez\s+umivaon/i.test(raw)
    bathroom.boiler = /bojler/i.test(raw) || bathroom.boiler
    bathroom.washingMachine = /veš|ves\s*mašin|masina/i.test(raw)
    bathroom.drainType = /kanalica/i.test(raw) ? 'channel' : /sifon/i.test(raw) ? 'floorTrap' : 'channel'
    bathroom.floorHeating = /podno\s+grij|podno\s+grej/i.test(raw)
    bathroom.towelRadiator = /ljestv|radijator/i.test(raw) || true
    const laid = applyBathroomLayoutPreset({ ...DEFAULT_BATHROOM, ...bathroom })
    Object.assign(bathroom, laid)
    const layout = resolveBathroomLayout({ ...DEFAULT_BATHROOM, ...bathroom })
    for (const line of layout.summary) notes.push(line)
  }

  // —— Elektro ——
  if (moduleHint === 'electrical' || (detectElectricalIntent(raw) && moduleHint !== 'bathroom')) {
    moduleHint = 'electrical'
    Object.assign(electrical, { ...DEFAULT_ELECTRICAL })
    if (/garaž|garaz|radionic/i.test(raw)) electrical.scope = 'garage'
    else if (/soba|stan/i.test(raw)) electrical.scope = 'room'
    else if (/kupatil|kupaonic/i.test(raw)) electrical.scope = 'bathroom'
    const sock = matchNum(raw, [/(\d+)\s*utičnic/i, /(\d+)\s*uticnic/i])
    if (sock !== undefined) electrical.socketsNormal = Math.round(sock)
    if (/ip\s*44|ip\s*55|vodootpor/i.test(raw)) {
      electrical.socketsIp44 = Math.max(2, electrical.socketsIp44 ?? DEFAULT_ELECTRICAL.socketsIp44)
    }
    electrical.boiler = /bojler/i.test(raw) || electrical.boiler
    electrical.washingMachine = /veš|ves\s*mašin/i.test(raw) || electrical.washingMachine
    electrical.induction3ph = /indukcij/i.test(raw)
    electrical.acUnit = /klima/i.test(raw)
    electrical.oven = /pećnic|pecnic/i.test(raw)
    electrical.floorHeating = /podno\s+grij|podno\s+grej/i.test(raw)
    const plan = resolveElectricalCircuits({ ...DEFAULT_ELECTRICAL, ...electrical })
    for (const line of plan.summary) notes.push(line)
  }

  if (waste !== undefined) {
    if (moduleHint === 'fireplace') fireplace.wastePercent = waste
    else if (moduleHint === 'painting') painting.wastePercent = waste
    else if (moduleHint === 'bathroom') bathroom.wastePercent = waste
    else if (moduleHint === 'electrical') electrical.wastePercent = waste
    else gateFence.wastePercent = waste
    notes.push(`Otpad/rezerva: ${waste}%`)
  }

  if (isSliding && !notes.some((n) => n.startsWith('Režim: klizna'))) {
    notes.unshift('Režim: klizna kapija')
  }

  const patches: ParseResult['patches'] = {}
  if (Object.keys(gateFence).length) patches.gateFence = gateFence
  if (Object.keys(fireplace).length) patches.fireplace = fireplace
  if (Object.keys(painting).length) patches.painting = painting
  if (Object.keys(bathroom).length) patches.bathroom = bathroom
  if (Object.keys(electrical).length) patches.electrical = electrical

  const appliedSomething =
    Object.keys(gateFence).length +
      Object.keys(fireplace).length +
      Object.keys(painting).length +
      Object.keys(bathroom).length +
      Object.keys(electrical).length >
    0

  if (!appliedSomething) {
    notes.push('Nije prepoznat pouzdan parametar — koristite ručni unos u formi.')
  } else {
    notes.push('Primijenjeno na formu i 3D scenu. Ručni unos može dodatno korigovati vrijednosti.')
  }

  return {
    moduleHint,
    patches,
    notes,
    usedExternalLlm: false,
    gatePreferAuto: moduleHint === 'gateFence' && !explicitProfiles,
  }
}

export async function parseProjectHintOptionalLlm(
  text: string,
  options?: { enableExternalLlm?: boolean },
): Promise<ParseResult> {
  const local = parseProjectHintLocally(text)
  if (!options?.enableExternalLlm) return local
  local.notes.push('Eksterni LLM nije aktivan. Korišten lokalni parser.')
  return local
}
