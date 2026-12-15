import { describe, expect, it } from 'vitest'
import { parseProjectHintLocally } from './optionalTextParser'

describe('optionalTextParser', () => {
  it('parses double gate dimensions in BHS', () => {
    const r = parseProjectHintLocally('dvokrilna kapija širina 320 cm visina 180 cm otpad 10%')
    expect(r.moduleHint).toBe('gateFence')
    expect(r.patches.gateFence?.mode).toBe('double')
    expect(r.patches.gateFence?.widthCm).toBe(320)
    expect(r.patches.gateFence?.heightCm).toBe(180)
    expect(r.patches.gateFence?.wastePercent).toBe(10)
    expect(r.usedExternalLlm).toBe(false)
  })

  it('parses fireplace intent', () => {
    const r = parseProjectHintLocally('kamin širina 140 cm dubina 70 cm visina 160 cm sa napom')
    expect(r.moduleHint).toBe('fireplace')
    expect(r.patches.fireplace?.widthCm).toBe(140)
    expect(r.patches.fireplace?.depthCm).toBe(70)
    expect(r.patches.fireplace?.includeHood).toBe(true)
  })

  it('parses painting room in meters', () => {
    const r = parseProjectHintLocally('krečenje soba dužina 5 m širina 4 m visina 2.7 m 2 ruke')
    expect(r.moduleHint).toBe('painting')
    expect(r.patches.painting?.roomLengthM).toBe(5)
    expect(r.patches.painting?.roomWidthM).toBe(4)
    expect(r.patches.painting?.roomHeightM).toBe(2.7)
    expect(r.patches.painting?.coats).toBe(2)
  })

  it('gives feedback when empty', () => {
    const r = parseProjectHintLocally('   ')
    expect(r.notes[0]).toMatch(/ručn/i)
  })
})
