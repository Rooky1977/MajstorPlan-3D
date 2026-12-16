/**
 * @vitest-environment jsdom
 */
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest'
import {
  DEFAULT_FIREPLACE,
  DEFAULT_GATE_FENCE,
  DEFAULT_BATHROOM, DEFAULT_ELECTRICAL, DEFAULT_PAINTING,
  type ProjectState,
} from '../types/project'
import { computeModuleResult } from '../calculators'
import { openProjectPlanPdf } from './exportPlan'

function baseProject(): ProjectState {
  return {
    name: 'PDF test',
    moduleId: 'gateFence',
    updatedAt: '2026-03-15T10:00:00.000Z',
    gateFence: { ...DEFAULT_GATE_FENCE, mode: 'sliding' },
    fireplace: { ...DEFAULT_FIREPLACE },
    painting: { ...DEFAULT_PAINTING },
    bathroom: { ...DEFAULT_BATHROOM },
    electrical: { ...DEFAULT_ELECTRICAL },
    showDimensions: true,
    showLayers: true,
    animationPlaying: false,
    gateOpenPercent: 0,
    layers: {
      gate: true,
      wheelsRail: true,
      postsGuides: true,
      concrete: true,
      dimensions: true,
    },
    gateProfileManual: false,
  }
}

describe('openProjectPlanPdf', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
    document.body.innerHTML = ''
  })

  it('does not silently fail when noopener window.open would return null', () => {
    const project = baseProject()
    const result = computeModuleResult(project)
    const print = vi.fn()
    const fakeDoc = {
      open: vi.fn(),
      write: vi.fn(),
      close: vi.fn(),
    }
    const fakeWin = { focus: vi.fn(), print }
    const originalCreate = document.createElement.bind(document)
    vi.spyOn(document, 'createElement').mockImplementation((tag: string, options?: any) => {
      if (tag === 'iframe') {
        const el = originalCreate('iframe') as HTMLIFrameElement
        Object.defineProperty(el, 'contentDocument', { get: () => fakeDoc })
        Object.defineProperty(el, 'contentWindow', { get: () => fakeWin })
        return el
      }
      return originalCreate(tag, options)
    })

    const status = openProjectPlanPdf(project, result)
    expect(status).toBe('printed')
    expect(fakeDoc.write).toHaveBeenCalled()
    const html = String(fakeDoc.write.mock.calls[0][0])
    expect(html).toContain('MajstorPlan 3D')
    expect(html).toContain('<svg')
    expect(html).not.toMatch(/<\?xml/)
    vi.runAllTimers()
    expect(print).toHaveBeenCalled()
  })
})
