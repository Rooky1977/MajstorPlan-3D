import type { AiApiKeys } from '../types/aiAudit'

const KEY = 'majstorplan3d.ai.keys.v1'

export function loadAiApiKeys(): AiApiKeys {
  try {
    const raw = localStorage.getItem(KEY)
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

export function saveAiApiKeys(keys: AiApiKeys): void {
  localStorage.setItem(
    KEY,
    JSON.stringify({
      geminiKey: keys.geminiKey.trim(),
      groqKey: keys.groqKey.trim(),
    }),
  )
}

export function clearAiApiKeys(): void {
  localStorage.removeItem(KEY)
}
