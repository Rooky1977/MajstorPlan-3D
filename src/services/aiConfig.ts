/**
 * AI konfiguracija — 0 KM.
 * Env (.env.local → VITE_*) kao default; localStorage korisnički unos ima prioritet.
 */
import type { AiApiKeys } from '../types/aiAudit'

function readVite(name: 'VITE_GEMINI_API_KEY' | 'VITE_GROQ_API_KEY'): string {
  try {
    const v = import.meta.env[name]
    return typeof v === 'string' ? v.trim() : ''
  } catch {
    return ''
  }
}

/** Početni ključevi iz build env (.env.local / CI). */
export function getEnvAiApiKeys(): AiApiKeys {
  return {
    geminiKey: readVite('VITE_GEMINI_API_KEY'),
    groqKey: readVite('VITE_GROQ_API_KEY'),
  }
}

export function hasEnvAiApiKeys(): boolean {
  const e = getEnvAiApiKeys()
  return Boolean(e.geminiKey || e.groqKey)
}
