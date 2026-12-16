import { describe, expect, it } from 'vitest'
import { parseProjectHintLocally } from './optionalTextParser'

describe('optionalTextParser', () => {
  it('always recognizes klizna kapija', () => {
    const r = parseProjectHintLocally('klizna kapija')
    expect(r.moduleHint).toBe('gateFence')
    expect(r.patches.gateFence?.mode).toBe('sliding')
    expect(r.notes.some((n) => /klizna/i.test(n))).toBe(true)
  })

  it('parses klizna kapija 400x150 with auto profile recommend', () => {
    const r = parseProjectHintLocally('klizna kapija 400x150')
    expect(r.patches.gateFence?.mode).toBe('sliding')
    expect(r.patches.gateFence?.widthCm).toBe(400)
    expect(r.patches.gateFence?.heightCm).toBe(150)
    expect(r.patches.gateFence?.railLengthCm).toBe(560)
    expect(r.patches.gateFence?.frameProfileCm).toBeCloseTo(6, 1)
    expect(r.patches.gateFence?.frameThicknessCm).toBeCloseTo(4, 1)
    expect(r.patches.gateFence?.slatWidthCm).toBeCloseTo(2, 1)
    expect(r.patches.gateFence?.wheelCount).toBe(2)
    expect(r.gatePreferAuto).toBe(true)
    expect(r.notes.some((n) => /auto-preporuka/i.test(n))).toBe(true)
  })

  it('parses double gate dimensions in BHS', () => {
    const r = parseProjectHintLocally('dvokrilna kapija širina 320 cm visina 180 cm otpad 10%')
    expect(r.moduleHint).toBe('gateFence')
    expect(r.patches.gateFence?.mode).toBe('double')
    expect(r.patches.gateFence?.widthCm).toBe(320)
    expect(r.patches.gateFence?.heightCm).toBe(180)
    expect(r.patches.gateFence?.wastePercent).toBe(10)
  })

  it('parses ograda', () => {
    const r = parseProjectHintLocally('ograda širina 500 cm visina 120 cm')
    expect(r.patches.gateFence?.mode).toBe('fence')
    expect(r.patches.gateFence?.widthCm).toBe(500)
  })

  it('parses klizna kapija + poseban ulaz without dropping the entrance', () => {
    const r = parseProjectHintLocally('klizna kapija + poseban ulaz')
    expect(r.moduleHint).toBe('gateFence')
    expect(r.patches.gateFence?.mode).toBe('sliding')
    expect(r.patches.gateFence?.sideEntrance).toBe(true)
    expect(r.patches.gateFence?.sideEntranceWidthCm).toBe(95)
    expect(r.notes.some((n) => /poseban|zaseban|ulaz|vratanca/i.test(n))).toBe(true)
  })

  it('parses zaseban / pješački ulaz width beside sliding gate', () => {
    const r = parseProjectHintLocally('klizna kapija 400x150 sa zasebnim ulazom 100 cm')
    expect(r.patches.gateFence?.mode).toBe('sliding')
    expect(r.patches.gateFence?.sideEntrance).toBe(true)
    expect(r.patches.gateFence?.sideEntranceWidthCm).toBe(100)
    expect(r.patches.gateFence?.widthCm).toBe(400)
    expect(r.patches.gateFence?.heightCm).toBe(150)
  })

  it('parses fireplace intent', () => {
    const r = parseProjectHintLocally('kamin širina 140 cm dubina 70 cm visina 160 cm sa napom')
    expect(r.moduleHint).toBe('fireplace')
    expect(r.patches.fireplace?.widthCm).toBe(140)
  })

  it('auto-fills lamb spit + side table without manual dims', () => {
    const r = parseProjectHintLocally('kamin za janje i bočni stolić')
    expect(r.moduleHint).toBe('fireplace')
    expect(r.patches.fireplace?.lambSpit).toBe(true)
    expect(r.patches.fireplace?.sideTable).toBe(true)
    expect(r.patches.fireplace?.includeSlab).toBe(true)
    expect(r.patches.fireplace?.fireboxWidthCm).toBeGreaterThanOrEqual(120)
    expect(r.patches.fireplace?.fireboxDepthCm).toBeGreaterThanOrEqual(55)
    expect(r.patches.fireplace?.sideTableWidthCm).toBeGreaterThanOrEqual(90)
    expect(r.notes.some((n) => /automatski/i.test(n))).toBe(true)
    expect(r.notes.some((n) => /ložište/i.test(n))).toBe(true)
  })

  it('auto outdoor grill from roštilj text', () => {
    const r = parseProjectHintLocally('vanjski roštilj sa stolićem')
    expect(r.moduleHint).toBe('fireplace')
    expect(r.patches.fireplace?.sideTable).toBe(true)
    expect(r.patches.fireplace?.includeSlab).toBe(true)
    expect(r.patches.fireplace?.fireboxWidthCm).toBeGreaterThanOrEqual(95)
  })

  it('parses painting room in meters', () => {
    const r = parseProjectHintLocally('krečenje soba dužina 5 m širina 4 m visina 2.7 m 2 ruke')
    expect(r.moduleHint).toBe('painting')
    expect(r.patches.painting?.roomLengthM).toBe(5)
    expect(r.patches.painting?.coats).toBe(2)
  })

  it('parses bathroom layout without touching gate/fireplace', () => {
    const r = parseProjectHintLocally('kupatilo 180x220 tuš WC umivaonik bojler')
    expect(r.moduleHint).toBe('bathroom')
    expect(r.patches.bathroom?.lengthCm).toBe(180)
    expect(r.patches.bathroom?.widthCm).toBe(220)
    expect(r.patches.bathroom?.wetZone).toBe('showerWalkIn')
    expect(r.patches.bathroom?.boiler).toBe(true)
    expect(r.patches.gateFence).toBeUndefined()
    expect(r.patches.fireplace).toBeUndefined()
    expect(r.notes.some((n) => /Najbolji prijedlog|Kupatilo/i.test(n))).toBe(true)
  })

  it('parses electrical FID / sockets scope', () => {
    const r = parseProjectHintLocally('elektroinstalacije 6 utičnica FID bojler klima')
    expect(r.moduleHint).toBe('electrical')
    expect(r.patches.electrical?.socketsNormal).toBe(6)
    expect(r.patches.electrical?.boiler).toBe(true)
    expect(r.patches.electrical?.acUnit).toBe(true)
    expect(r.patches.bathroom).toBeUndefined()
    expect(r.notes.some((n) => /Krugovi|Elektro/i.test(n))).toBe(true)
  })

  it('gives feedback when empty', () => {
    const r = parseProjectHintLocally('   ')
    expect(r.notes[0]).toMatch(/ručn/i)
  })
})
