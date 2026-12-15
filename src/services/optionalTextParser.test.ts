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
    expect(r.patches.gateFence?.railLengthCm).toBe(800)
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

  it('parses fireplace intent', () => {
    const r = parseProjectHintLocally('kamin širina 140 cm dubina 70 cm visina 160 cm sa napom')
    expect(r.moduleHint).toBe('fireplace')
    expect(r.patches.fireplace?.widthCm).toBe(140)
  })

  it('parses painting room in meters', () => {
    const r = parseProjectHintLocally('krečenje soba dužina 5 m širina 4 m visina 2.7 m 2 ruke')
    expect(r.moduleHint).toBe('painting')
    expect(r.patches.painting?.roomLengthM).toBe(5)
    expect(r.patches.painting?.coats).toBe(2)
  })

  it('gives feedback when empty', () => {
    const r = parseProjectHintLocally('   ')
    expect(r.notes[0]).toMatch(/ručn/i)
  })
})
