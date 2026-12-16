import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest'
import { getEnvAiApiKeys } from './aiConfig'
import {
  clearAiApiKeys,
  loadStoredAiApiKeys,
  resolveAiApiKeys,
  saveAiApiKeys,
} from './aiKeysStorage'

describe('aiConfig / key priority', () => {
  const mem = new Map<string, string>()

  beforeEach(() => {
    mem.clear()
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => (mem.has(k) ? mem.get(k)! : null),
      setItem: (k: string, v: string) => {
        mem.set(k, v)
      },
      removeItem: (k: string) => {
        mem.delete(k)
      },
    })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('resolveAiApiKeys prefers UI localStorage over env fallback', () => {
    clearAiApiKeys()
    const env = getEnvAiApiKeys()
    expect(resolveAiApiKeys().geminiKey).toBe(env.geminiKey)

    saveAiApiKeys({ geminiKey: 'ui-gemini-test', groqKey: '' })
    expect(loadStoredAiApiKeys().geminiKey).toBe('ui-gemini-test')
    expect(resolveAiApiKeys().geminiKey).toBe('ui-gemini-test')
    expect(resolveAiApiKeys().groqKey).toBe(env.groqKey)
    clearAiApiKeys()
    expect(resolveAiApiKeys().geminiKey).toBe(env.geminiKey)
  })
})
