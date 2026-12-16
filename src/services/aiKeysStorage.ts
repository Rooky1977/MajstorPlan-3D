import type { AiApiKeys } from '../types/aiAudit'
import { getEnvAiApiKeys } from './aiConfig'

const KEY = 'majstorplan3d.ai.keys.v1'
const AUTO_KEY = 'majstorplan3d.ai.auto.v1'

function lsGet(key: string): string | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null
  } catch {
    return null
  }
}

function lsSet(key: string, value: string): void {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(key, value)
  } catch {
    /* ignore */
  }
}

function lsRemove(key: string): void {
  try {
    if (typeof localStorage !== 'undefined') localStorage.removeItem(key)
  } catch {
    /* ignore */
  }
}

/** Samo ono što je korisnik sačuvao u UI (bez env). */
export function loadStoredAiApiKeys(): AiApiKeys {
  try {
    const raw = lsGet(KEY)
    if (!raw) return { geminiKey: '', groqKey: '' }
    const parsed: unknown = JSON.parse(raw)
    if (typeof parsed !== 'object' || parsed === null) return { geminiKey: '', groqKey: '' }
    const o = parsed as Record<string, unknown>
    return {
      geminiKey: typeof o.geminiKey === 'string' ? o.geminiKey.trim() : '',
      groqKey: typeof o.groqKey === 'string' ? o.groqKey.trim() : '',
    }
  } catch {
    return { geminiKey: '', groqKey: '' }
  }
}

/**
 * Efektivni ključevi: localStorage (ako uneseno) > VITE_* iz .env.local.
 */
export function resolveAiApiKeys(): AiApiKeys {
  const stored = loadStoredAiApiKeys()
  const env = getEnvAiApiKeys()
  return {
    geminiKey: stored.geminiKey || env.geminiKey,
    groqKey: stored.groqKey || env.groqKey,
  }
}

/** Alias — efektivni ključevi. */
export function loadAiApiKeys(): AiApiKeys {
  return resolveAiApiKeys()
}

export function saveAiApiKeys(keys: AiApiKeys): void {
  lsSet(
    KEY,
    JSON.stringify({
      geminiKey: keys.geminiKey.trim(),
      groqKey: keys.groqKey.trim(),
    }),
  )
}

/** Obriši samo UI/localStorage ključeve — env (.env.local) i dalje važi. */
export function clearAiApiKeys(): void {
  lsRemove(KEY)
}

export function loadAiAutoAudit(): boolean {
  const v = lsGet(AUTO_KEY)
  if (v === '0' || v === 'false') return false
  if (v === '1' || v === 'true') return true
  const k = resolveAiApiKeys()
  return Boolean(k.geminiKey || k.groqKey)
}

export function saveAiAutoAudit(on: boolean): void {
  lsSet(AUTO_KEY, on ? '1' : '0')
}
