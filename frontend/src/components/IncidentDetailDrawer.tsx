import { Fragment, useCallback, useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  BookOpenCheck,
  Check,
  CheckCircle2,
  Clock,
  Cpu,
  Gauge,
  Loader2,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { SeverityBadge, StatusBadge } from '@/components/StatusBadges'
import { useAuth } from '@/context/AuthContext'
import { ApiError, apiClient } from '@/lib/api'
import { canMutateResources, formatLatencyMs, formatTimestamp } from '@/lib/formatters'
import { cn } from '@/lib/utils'
import type { IncidentDetailResponse } from '@/types/api'

interface IncidentDetailDrawerProps {
  incidentId: string | null
  onClose: () => void
  onIncidentUpdated: () => void
}

const TRIAGE_STEPS = [
  'Redacting PII & Secrets',
  'Searching pgvector Runbooks',
  'Generating Grounded Plan',
] as const

const REDACTED_TOKEN_REGEX = /(\[REDACTED_(?:EMAIL|IP|TOKEN|SECRET)\])/g

function HighlightedLogContent({ text }: { text: string }) {
  const segments = text.split(REDACTED_TOKEN_REGEX)
  return (
    <pre className="whitespace-pre-wrap break-words font-mono text-xs leading-relaxed text-[#18181B]">
      {segments.map((segment, index) => {
        if (/^\[REDACTED_(?:EMAIL|IP|TOKEN|SECRET)\]$/.test(segment)) {
          return (
            <span
              key={index}
              className="mx-0.5 inline-flex items-center gap-1 rounded-md border border-[#A7F3D0] bg-[#ECFDF5] px-1.5 py-0.5 font-mono text-[11px] font-medium text-[#059669]"
            >
              <ShieldCheck className="h-3 w-3 shrink-0" strokeWidth={1.75} />
              {segment}
            </span>
          )
        }
        return <Fragment key={index}>{segment}</Fragment>
      })}
    </pre>
  )
}

export function IncidentDetailDrawer({
  incidentId,
  onClose,
  onIncidentUpdated,
}: IncidentDetailDrawerProps) {
  const { user } = useAuth()
  const canEdit = canMutateResources(user?.role)

  const [detail, setDetail] = useState<IncidentDetailResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [triaging, setTriaging] = useState(false)
  const [triageStepIndex, setTriageStepIndex] = useState(0)
  const [resolving, setResolving] = useState(false)
  const [logView, setLogView] = useState<'redacted' | 'raw'>('redacted')
  const [checkedSteps, setCheckedSteps] = useState<Record<number, boolean>>({})

  const loadDetail = useCallback(async (id: string) => {
    setLoading(true)
    try {
      const data = await apiClient.getIncidentDetail(id)
      setDetail(data)
      setLogView(data.redactedLog ? 'redacted' : 'raw')
      setCheckedSteps({})
    } catch (error) {
      const message =
        error instanceof ApiError ? error.message : 'Failed to load incident details.'
      toast.error(message)
      onClose()
    } finally {
      setLoading(false)
    }
  }, [onClose])

  useEffect(() => {
    if (!incidentId) {
      setDetail(null)
      return
    }
    void loadDetail(incidentId)
  }, [incidentId, loadDetail])

  useEffect(() => {
    if (!incidentId) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [incidentId, onClose])

  useEffect(() => {
    if (!triaging) {
      setTriageStepIndex(0)
      return
    }
    const timer = window.setInterval(() => {
      setTriageStepIndex((prev) => (prev + 1) % TRIAGE_STEPS.length)
    }, 1100)
    return () => window.clearInterval(timer)
  }, [triaging])

  async function handleRunTriage() {
    if (!detail) return
    setTriaging(true)
    setTriageStepIndex(0)
    try {
      await apiClient.triageIncident(detail.id)
      toast.success('AI triage complete with grounded runbook plan.')
      await loadDetail(detail.id)
      onIncidentUpdated()
    } catch (error) {
      const message = error instanceof ApiError ? error.message : 'AI triage failed.'
      toast.error(message)
    } finally {
      setTriaging(false)
    }
  }

  async function handleMarkResolved() {
    if (!detail) return
    setResolving(true)
    try {
      await apiClient.resolveIncident(detail.id)
      toast.success('Incident marked as RESOLVED.')
      await loadDetail(detail.id)
      onIncidentUpdated()
    } catch (error) {
      const message = error instanceof ApiError ? error.message : 'Failed to resolve incident.'
      toast.error(message)
    } finally {
      setResolving(false)
    }
  }

  function toggleStep(index: number) {
    setCheckedSteps((prev) => ({ ...prev, [index]: !prev[index] }))
  }

  const report = detail?.triageReport ?? null
  const confidencePct = report ? Math.round(report.confidenceScore * 100) : 0

  return (
    <AnimatePresence>
      {incidentId && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#18181B]/25 backdrop-blur-xs"
          />

          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 360, damping: 36 }}
            className="relative z-10 flex h-full w-full max-w-3xl flex-col border-l border-[#E7E5E4] bg-[#FAF9F6] shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-4 border-b border-[#E7E5E4] bg-white px-6 py-4">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  {detail && <StatusBadge status={detail.status} />}
                  {detail && (
                    <span className="rounded border border-[#E7E5E4] bg-[#F5F5F4] px-2 py-0.5 font-mono text-[11px] text-[#18181B]">
                      {detail.serviceName}
                    </span>
                  )}
                </div>
                <h2 className="mt-2 truncate text-lg font-semibold text-[#18181B]">
                  {loading ? 'Loading incident...' : (detail?.title ?? 'Incident Details')}
                </h2>
                {detail && (
                  <p className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[#78716C]">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" strokeWidth={1.5} />
                      {formatTimestamp(detail.createdAt)}
                    </span>
                    {detail.reportedByEmail && (
                      <span>· Reported by {detail.reportedByEmail}</span>
                    )}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close drawer"
                className="rounded-lg border border-[#E7E5E4] bg-white p-1.5 text-[#57534E] hover:bg-[#F5F5F4] hover:text-[#18181B]"
              >
                <X className="h-4 w-4" strokeWidth={1.5} />
              </button>
            </div>

            {/* Action Bar */}
            {detail && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E7E5E4] bg-[#FAF9F6] px-6 py-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  {canEdit ? (
                    <>
                      <button
                        type="button"
                        onClick={() => void handleRunTriage()}
                        disabled={triaging || resolving}
                        className="inline-flex items-center gap-2 rounded-lg bg-[#18181B] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#27272A] disabled:opacity-65"
                      >
                        {triaging ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.75} />
                        ) : (
                          <Sparkles className="h-3.5 w-3.5 text-[#A7F3D0]" strokeWidth={1.75} />
                        )}
                        {triaging
                          ? 'Triaging...'
                          : report
                            ? 'Re-run AI Triage'
                            : 'Run AI Triage'}
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleMarkResolved()}
                        disabled={detail.status === 'RESOLVED' || resolving || triaging}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#E7E5E4] bg-white px-3.5 py-2 text-xs font-medium text-[#18181B] transition-colors hover:bg-[#F5F5F4] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {resolving ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.75} />
                        ) : (
                          <CheckCircle2 className="h-3.5 w-3.5 text-[#059669]" strokeWidth={1.75} />
                        )}
                        {detail.status === 'RESOLVED' ? 'Resolved' : 'Mark Resolved'}
                      </button>
                    </>
                  ) : (
                    <span className="rounded-md border border-[#E7E5E4] bg-white px-3 py-1.5 text-xs text-[#57534E]">
                      Read-only mode ({user?.role}) — triage & resolve actions require Engineer or Admin role.
                    </span>
                  )}
                </div>

                {triaging && (
                  <motion.div
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="inline-flex items-center gap-2 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-3 py-1 font-mono text-[11px] font-medium text-[#059669]"
                  >
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#059669]" />
                    {TRIAGE_STEPS[triageStepIndex]}
                  </motion.div>
                )}
              </div>
            )}

            {/* Drawer Body */}
            <div className="flex-1 space-y-6 overflow-y-auto p-6">
              {loading || !detail ? (
                <div className="space-y-4">
                  <div className="h-44 animate-pulse rounded-2xl border border-[#E7E5E4] bg-white" />
                  <div className="h-56 animate-pulse rounded-2xl border border-[#E7E5E4] bg-white" />
                </div>
              ) : (
                <>
                  {/* Log Inspector with PII Redaction Toggle */}
                  <section className="editorial-card overflow-hidden rounded-2xl">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E7E5E4] px-5 py-3.5">
                      <div className="flex items-center gap-2">
                        <ShieldCheck className="h-4 w-4 text-[#059669]" strokeWidth={1.75} />
                        <h3 className="text-sm font-semibold text-[#18181B]">Log Inspector</h3>
                      </div>

                      <div className="inline-flex rounded-lg border border-[#E7E5E4] bg-[#F5F5F4] p-0.5 text-xs">
                        <button
                          type="button"
                          disabled={!detail.redactedLog}
                          onClick={() => setLogView('redacted')}
                          className={cn(
                            'rounded-md px-2.5 py-1 font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-45',
                            logView === 'redacted'
                              ? 'bg-white text-[#18181B] shadow-xs'
                              : 'text-[#57534E] hover:text-[#18181B]',
                          )}
                        >
                          Redacted Log (Safe for LLM)
                        </button>
                        <button
                          type="button"
                          onClick={() => setLogView('raw')}
                          className={cn(
                            'rounded-md px-2.5 py-1 font-medium transition-colors',
                            logView === 'raw'
                              ? 'bg-white text-[#18181B] shadow-xs'
                              : 'text-[#57534E] hover:text-[#18181B]',
                          )}
                        >
                          Raw Log
                        </button>
                      </div>
                    </div>

                    <div className="max-h-64 overflow-y-auto bg-[#FAF9F6]/60 p-4">
                      {logView === 'redacted' && detail.redactedLog ? (
                        <HighlightedLogContent text={detail.redactedLog} />
                      ) : (
                        <>
                          {!detail.redactedLog && (
                            <p className="mb-2.5 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-3 py-1.5 text-xs text-[#D97706]">
                              Sanitized log will be generated automatically when AI triage runs.
                            </p>
                          )}
                          <pre className="whitespace-pre-wrap break-words font-mono text-xs leading-relaxed text-[#18181B]">
                            {detail.rawLog}
                          </pre>
                        </>
                      )}
                    </div>
                  </section>

                  {/* AI Triage Report Panel */}
                  {report ? (
                    <motion.section
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="editorial-card space-y-5 rounded-2xl p-6"
                    >
                      {/* Top Meta Strip */}
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E7E5E4] pb-4">
                        <div className="flex flex-wrap items-center gap-2">
                          <SeverityBadge severity={report.severity} />
                          <span className="inline-flex items-center gap-1.5 rounded-md border border-[#E7E5E4] bg-[#F5F5F4] px-2.5 py-0.5 font-mono text-xs text-[#18181B]">
                            <Cpu className="h-3 w-3 text-[#57534E]" strokeWidth={1.5} />
                            {report.affectedComponent}
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-md border border-[#E7E5E4] bg-white px-2.5 py-0.5 font-mono text-xs text-[#57534E]">
                            <Gauge className="h-3 w-3 text-[#059669]" strokeWidth={1.5} />
                            {formatLatencyMs(report.latencyMs)}
                          </span>
                        </div>

                        <div className="w-full sm:w-44">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-[#57534E]">Confidence</span>
                            <span className="font-mono font-medium text-[#18181B]">
                              {confidencePct}%
                            </span>
                          </div>
                          <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#F5F5F4]">
                            <div
                              className={cn(
                                'h-full rounded-full transition-all',
                                confidencePct >= 75
                                  ? 'bg-[#059669]'
                                  : confidencePct >= 50
                                    ? 'bg-[#D97706]'
                                    : 'bg-[#DC2626]',
                              )}
                              style={{ width: `${confidencePct}%` }}
                            />
                          </div>
                        </div>
                      </div>

                      {/* Root Cause Summary */}
                      <div className="rounded-xl border border-[#E7E5E4] bg-[#FAF9F6] p-4">
                        <h4 className="font-mono text-[11px] font-medium uppercase tracking-wider text-[#78716C]">
                          Root Cause Summary
                        </h4>
                        <p className="mt-2 text-sm leading-relaxed text-[#18181B]">
                          {report.rootCauseSummary}
                        </p>
                      </div>

                      {/* Interactive Remediation Checklist */}
                      <div>
                        <div className="mb-3 flex items-center justify-between">
                          <h4 className="text-sm font-semibold text-[#18181B]">
                            Remediation Steps Checklist
                          </h4>
                          <span className="font-mono text-xs text-[#78716C]">
                            {Object.values(checkedSteps).filter(Boolean).length}/
                            {report.remediationSteps.length} completed
                          </span>
                        </div>

                        <div className="space-y-2">
                          {report.remediationSteps.map((step, index) => {
                            const done = Boolean(checkedSteps[index])
                            return (
                              <button
                                key={index}
                                type="button"
                                onClick={() => toggleStep(index)}
                                className={cn(
                                  'flex w-full items-start gap-3 rounded-xl border p-3 text-left transition-colors',
                                  done
                                    ? 'border-[#A7F3D0] bg-[#ECFDF5]/60'
                                    : 'border-[#E7E5E4] bg-white hover:bg-[#FAF9F6]',
                                )}
                              >
                                <span
                                  className={cn(
                                    'mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors',
                                    done
                                      ? 'border-[#059669] bg-[#059669] text-white'
                                      : 'border-[#D6D3D1] bg-white',
                                  )}
                                >
                                  {done && <Check className="h-3 w-3" strokeWidth={2.5} />}
                                </span>
                                <span
                                  className={cn(
                                    'text-sm leading-relaxed transition-all',
                                    done
                                      ? 'text-[#57534E] line-through'
                                      : 'text-[#18181B]',
                                  )}
                                >
                                  {step}
                                </span>
                              </button>
                            )
                          })}
                        </div>
                      </div>

                      {/* Referenced Runbooks */}
                      <div>
                        <h4 className="mb-2.5 text-xs font-medium uppercase tracking-wide text-[#57534E]">
                          Referenced Runbooks
                        </h4>
                        {report.referencedRunbooks.length === 0 ? (
                          <p className="text-xs text-[#78716C]">
                            No specific runbook documents cited.
                          </p>
                        ) : (
                          <div className="flex flex-wrap gap-2">
                            {report.referencedRunbooks.map((rb) => (
                              <span
                                key={rb}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E7E5E4] bg-[#F5F5F4] px-3 py-1 text-xs font-medium text-[#18181B]"
                              >
                                <BookOpenCheck
                                  className="h-3.5 w-3.5 text-[#059669]"
                                  strokeWidth={1.75}
                                />
                                {rb}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </motion.section>
                  ) : (
                    <section className="editorial-card rounded-2xl p-6 text-center">
                      <Sparkles className="mx-auto h-6 w-6 text-[#D97706]" strokeWidth={1.5} />
                      <h3 className="mt-3 text-sm font-semibold text-[#18181B]">
                        No AI Triage Report Yet
                      </h3>
                      <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-[#57534E]">
                        Run AI triage to redact PII/secrets, query pgvector for matching runbooks,
                        and generate a structured P1–P4 remediation plan.
                      </p>
                    </section>
                  )}
                </>
              )}
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  )
}
