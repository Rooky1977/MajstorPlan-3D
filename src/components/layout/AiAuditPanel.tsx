import { useMemo, useState } from 'react'
import { runAiProjectAudit } from '../../services/aiAuditClient'
import {
  applyAuditFindings,
  findingHasPatch,
} from '../../services/applyAuditFindings'
import {
  clearAiApiKeys,
  loadAiApiKeys,
  saveAiApiKeys,
} from '../../services/aiKeysStorage'
import type { AuditReport } from '../../types/aiAudit'
import { useProjectStore } from '../../store/projectStore'

export function AiAuditPanel() {
  const project = useProjectStore((s) => s.project)
  const result = useProjectStore((s) => s.result)
  const replaceProject = useProjectStore((s) => s.replaceProject)

  const [geminiKey, setGeminiKey] = useState(() => loadAiApiKeys().geminiKey)
  const [groqKey, setGroqKey] = useState(() => loadAiApiKeys().groqKey)
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('')
  const [report, setReport] = useState<AuditReport | null>(null)
  const [selected, setSelected] = useState<Record<string, boolean>>({})
  const [appliedNotes, setAppliedNotes] = useState<string[]>([])

  const selectedIds = useMemo(() => {
    const ids = new Set<string>()
    for (const f of report?.findings ?? []) {
      if (selected[f.id] !== false) ids.add(f.id)
    }
    return ids
  }, [report, selected])

  function persistKeys(nextGemini: string, nextGroq: string) {
    saveAiApiKeys({ geminiKey: nextGemini, groqKey: nextGroq })
  }

  async function onRun() {
    persistKeys(geminiKey, groqKey)
    setBusy(true)
    setStatus('')
    setAppliedNotes([])
    try {
      const out = await runAiProjectAudit(project, result)
      if (!out.ok) {
        setReport(null)
        setStatus(out.error)
        return
      }
      setReport(out.report)
      const init: Record<string, boolean> = {}
      for (const f of out.report.findings) init[f.id] = true
      setSelected(init)
      setStatus(
        out.report.findings.length
          ? `Provjera (${out.report.provider}): ${out.report.findings.length} nalaza`
          : `Provjera (${out.report.provider}): bez kritičnih nalaza`,
      )
    } catch (e) {
      setReport(null)
      setStatus(e instanceof Error ? e.message : 'AI audit nije uspio')
    } finally {
      setBusy(false)
    }
  }

  function onApply() {
    if (!report) return
    const { project: next, appliedFindingIds, notes } = applyAuditFindings(
      project,
      report,
      selectedIds,
    )
    replaceProject(next)
    setAppliedNotes(notes)
    setStatus(
      appliedFindingIds.length
        ? `Primijenjeno ${appliedFindingIds.length} patch-eva · SSOT preračunat`
        : notes.length
          ? 'Napomene sačuvane · nema parametarskih patch-eva'
          : 'Nema odabranih izmjena za primjenu',
    )
  }

  function onClearKeys() {
    clearAiApiKeys()
    setGeminiKey('')
    setGroqKey('')
    setStatus('API ključevi obrisani s ovog uređaja')
  }

  return (
    <section className="ai-audit-panel" aria-label="AI projektantska provjera">
      <div className="panel-head shopping-head">
        <h3>AI projektantska provjera</h3>
        <span className="badge">Gemini · Groq rezervno</span>
      </div>
      <p className="ai-audit-lead">
        AI traži greške, nedostajuće stavke i trase instalacija (JSON). Količine, otpad i cijene računa
        lokalni kod (0 KM). Trase/oznake na nacrtu tek nakon „Primijeni odabrano”. Unesi svoj besplatni
        API key.
      </p>

      <div className="ai-audit-keys">
        <label className="ai-key-field">
          <span>Gemini API key (Google AI Studio)</span>
          <input
            type="password"
            autoComplete="off"
            value={geminiKey}
            placeholder="AIza…"
            onChange={(e) => {
              setGeminiKey(e.target.value)
              persistKeys(e.target.value, groqKey)
            }}
          />
        </label>
        <label className="ai-key-field">
          <span>Groq API key (opcionalno, rezervno)</span>
          <input
            type="password"
            autoComplete="off"
            value={groqKey}
            placeholder="gsk_…"
            onChange={(e) => {
              setGroqKey(e.target.value)
              persistKeys(geminiKey, e.target.value)
            }}
          />
        </label>
      </div>

      <p className="ai-audit-help">
        Besplatni ključ:{' '}
        <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">
          aistudio.google.com/apikey
        </a>
        {' · '}
        <a href="https://console.groq.com/keys" target="_blank" rel="noreferrer">
          console.groq.com/keys
        </a>
        . Čuva se samo u localStorage ovog preglednika.
      </p>

      <div className="btn-row">
        <button type="button" className="btn accent" disabled={busy} onClick={() => void onRun()}>
          {busy ? 'Provjera…' : 'Pokreni AI provjeru'}
        </button>
        <button
          type="button"
          className="btn"
          disabled={!report || busy}
          onClick={onApply}
          title="Primijeni odabrane patch-eve u SSOT pa preračunaj"
        >
          Primijeni odabrano
        </button>
        <button type="button" className="btn ghost" onClick={onClearKeys}>
          Obriši ključeve
        </button>
      </div>

      {status ? <p className="ai-audit-status">{status}</p> : null}

      {report && report.findings.length > 0 && (
        <ul className="ai-audit-list">
          {report.findings.map((f) => (
            <li key={f.id} className={`ai-finding ${f.severity}`}>
              <label className="ai-finding-head">
                <input
                  type="checkbox"
                  checked={selected[f.id] !== false}
                  onChange={(e) =>
                    setSelected((prev) => ({ ...prev, [f.id]: e.target.checked }))
                  }
                />
                <strong>{f.title}</strong>
                <span className="ai-finding-meta">
                  {f.severity} · {f.category}
                  {findingHasPatch(f) ? ' · patch' : ''}
                </span>
              </label>
              <p>{f.detail}</p>
            </li>
          ))}
        </ul>
      )}

      {report && report.assumptions.length > 0 && (
        <ul className="ai-audit-assumptions">
          {report.assumptions.map((a) => (
            <li key={a}>Pretpostavka: {a}</li>
          ))}
        </ul>
      )}

      {appliedNotes.length > 0 && (
        <ul className="ai-audit-applied">
          {appliedNotes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      )}
    </section>
  )
}
