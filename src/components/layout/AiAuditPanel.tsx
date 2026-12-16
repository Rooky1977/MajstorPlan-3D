import { useEffect, useMemo, useRef, useState } from 'react'
import { hasEnvAiApiKeys } from '../../services/aiConfig'
import { runAiProjectAudit } from '../../services/aiAuditClient'
import {
  applyAuditFindings,
  findingHasPatch,
} from '../../services/applyAuditFindings'
import {
  clearAiApiKeys,
  loadAiAutoAudit,
  loadStoredAiApiKeys,
  resolveAiApiKeys,
  saveAiApiKeys,
  saveAiAutoAudit,
} from '../../services/aiKeysStorage'
import type { AuditReport } from '../../types/aiAudit'
import { useProjectStore } from '../../store/projectStore'

const AUTO_DEBOUNCE_MS = 1400

export function AiAuditPanel() {
  const project = useProjectStore((s) => s.project)
  const result = useProjectStore((s) => s.result)
  const replaceProject = useProjectStore((s) => s.replaceProject)

  const [geminiKey, setGeminiKey] = useState(() => loadStoredAiApiKeys().geminiKey)
  const [groqKey, setGroqKey] = useState(() => loadStoredAiApiKeys().groqKey)
  const [autoAudit, setAutoAudit] = useState(() => loadAiAutoAudit())
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('')
  const [report, setReport] = useState<AuditReport | null>(null)
  const [selected, setSelected] = useState<Record<string, boolean>>({})
  const [appliedNotes, setAppliedNotes] = useState<string[]>([])
  const runGen = useRef(0)
  const envHint = hasEnvAiApiKeys()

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

  async function runAudit(source: 'manual' | 'auto') {
    const keys = resolveAiApiKeys()
    if (!keys.geminiKey && !keys.groqKey) {
      if (source === 'manual') {
        setStatus(
          'Nema API ključa. Ubaci VITE_GEMINI_API_KEY u .env.local ili unesi key ovdje.',
        )
      }
      return
    }
    const gen = ++runGen.current
    setBusy(true)
    if (source === 'manual') {
      setStatus('')
      setAppliedNotes([])
    } else {
      setStatus('Automatska AI provjera…')
    }
    try {
      const out = await runAiProjectAudit(project, result)
      if (gen !== runGen.current) return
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
          ? `${source === 'auto' ? 'Auto' : 'Provjera'} (${out.report.provider}): ${out.report.findings.length} nalaza — pregledaj pa Primijeni`
          : `${source === 'auto' ? 'Auto' : 'Provjera'} (${out.report.provider}): bez kritičnih nalaza`,
      )
    } catch (e) {
      if (gen !== runGen.current) return
      setReport(null)
      setStatus(e instanceof Error ? e.message : 'AI audit nije uspio')
    } finally {
      if (gen === runGen.current) setBusy(false)
    }
  }

  // Automatska provjera pri učitavanju / promjeni projekta (debounce), bez auto-Primijeni
  useEffect(() => {
    if (!autoAudit) return
    const keys = resolveAiApiKeys()
    if (!keys.geminiKey && !keys.groqKey) return
    const t = window.setTimeout(() => {
      void runAudit('auto')
    }, AUTO_DEBOUNCE_MS)
    return () => window.clearTimeout(t)
    // Namjerno: updatedAt + moduleId + autoAudit — ne na svaki result tick
    // eslint-disable-next-line react-hooks/exhaustive-deps -- debounce na SSOT projekat
  }, [project.updatedAt, project.moduleId, project.name, autoAudit])

  function onApply() {
    if (!report) return
    // Svježi snapshot iz store-a — ne koristi zatvoreni/stari result iz rendera
    const live = useProjectStore.getState().project
    const { project: next, appliedFindingIds, notes } = applyAuditFindings(
      live,
      report,
      selectedIds,
    )
    // replaceProject → touch + derive(computeModuleResult) → osvježi plan/spec/export
    replaceProject(next)
    const after = useProjectStore.getState()
    setAppliedNotes(notes)
    const matN = after.result.materials.length
    const hasDrawing = Boolean(after.project.drawingPlan?.views?.length)
    setStatus(
      appliedFindingIds.length
        ? `Primijenjeno ${appliedFindingIds.length} · preračunato (${matN} stavki)${hasDrawing ? ' · AI nacrt aktivan' : ''}`
        : notes.length
          ? 'Napomene sačuvane · nema parametarskih patch-eva'
          : 'Nema odabranih izmjena za primjenu',
    )
  }

  function onClearKeys() {
    clearAiApiKeys()
    setGeminiKey('')
    setGroqKey('')
    setStatus(
      envHint
        ? 'UI ključevi obrisani — i dalje se koristi .env.local ako postoji'
        : 'API ključevi obrisani s ovog uređaja',
    )
  }

  function onToggleAuto(on: boolean) {
    setAutoAudit(on)
    saveAiAutoAudit(on)
  }

  return (
    <section className="ai-audit-panel" aria-label="AI projektantska provjera">
      <div className="panel-head shopping-head">
        <h3>AI projektantska provjera</h3>
        <span className="badge">Gemini · Groq rezervno</span>
      </div>
      <p className="ai-audit-lead">
        AI je glavni projektant/crtač (drawingPlan). Matematika i cijene lokalno. Nacrt, trase, patch
        i materijal tek nakon „Primijeni odabrano”. Ključevi: UI localStorage &gt; .env.local.
      </p>

      <label className="ai-auto-toggle">
        <input
          type="checkbox"
          checked={autoAudit}
          onChange={(e) => onToggleAuto(e.target.checked)}
        />
        <span>Automatska AI provjera (pri učitavanju / promjeni projekta)</span>
      </label>

      <div className="ai-audit-keys">
        <label className="ai-key-field">
          <span>Gemini API key (Google AI Studio)</span>
          <input
            type="password"
            autoComplete="off"
            value={geminiKey}
            placeholder={envHint ? 'prazno = VITE_GEMINI_API_KEY iz .env.local' : 'AIza…'}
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
            placeholder={envHint ? 'prazno = VITE_GROQ_API_KEY iz .env.local' : 'gsk_…'}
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
        . Primjer: <code>.env.example</code> → kopiraj u <code>.env.local</code>.
      </p>

      <div className="btn-row">
        <button
          type="button"
          className="btn accent"
          disabled={busy}
          onClick={() => void runAudit('manual')}
        >
          {busy ? 'Provjera…' : 'Pokreni AI provjeru'}
        </button>
        <button
          type="button"
          className="btn"
          disabled={!report || busy}
          onClick={onApply}
          title="Primijeni patch + AI drawingPlan (glavni nacrt) u SSOT pa preračunaj"
        >
          Primijeni odabrano
        </button>
        <button type="button" className="btn ghost" onClick={onClearKeys}>
          Obriši UI ključeve
        </button>
      </div>

      {status ? <p className="ai-audit-status">{status}</p> : null}

      {report?.drawingPlan?.views?.length ? (
        <p className="ai-audit-status">
          AI drawingPlan spreman: <strong>{report.drawingPlan.title}</strong> ·{' '}
          {report.drawingPlan.views.length} pogled(a) — Primijeni ubacuje nacrt na ekran
        </p>
      ) : null}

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
                  {f.category === 'code_bug' && f.codeTarget ? ` · ${f.codeTarget}` : ''}
                </span>
              </label>
              <p>{f.detail}</p>
              {f.category === 'code_bug' ? (
                <p className="ai-finding-code">
                  Code bug — ispravka u lokalnom kodu
                  {f.codeTarget ? `: ${f.codeTarget}` : ''} (ne patch-uje se količina/cijena)
                </p>
              ) : null}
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
