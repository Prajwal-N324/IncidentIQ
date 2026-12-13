import { useCallback, useEffect, useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  Flame,
  Gauge,
  Plus,
  RefreshCw,
  Sparkles,
} from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { toast } from 'sonner'
import { StatusBadge } from '@/components/StatusBadges'
import { useAuth } from '@/context/AuthContext'
import { ApiError, apiClient } from '@/lib/api'
import { canMutateResources, formatLatencyMs, formatTimestamp } from '@/lib/formatters'
import { cn } from '@/lib/utils'
import type { DashboardSummaryResponse, IncidentResponse, Severity } from '@/types/api'

interface OverviewTabProps {
  onSelectIncident: (incidentId: string) => void
  onReportIncident: () => void
  onNavigateIncidents: () => void
}

interface SeverityChartItem {
  severity: Severity
  label: string
  count: number
  color: string
}

const SEVERITY_META: Array<{ key: Severity; label: string; color: string }> = [
  { key: 'P1', label: 'P1 Critical', color: '#DC2626' },
  { key: 'P2', label: 'P2 Major', color: '#D97706' },
  { key: 'P3', label: 'P3 Moderate', color: '#57534E' },
  { key: 'P4', label: 'P4 Minor', color: '#059669' },
]

function SeverityTooltip({
  active,
  payload,
}: {
  active?: boolean
  payload?: ReadonlyArray<{ payload?: SeverityChartItem }>
}) {
  if (!active || !payload || payload.length === 0) return null
  const item = payload[0]?.payload
  if (!item) return null

  return (
    <div className="rounded-lg border border-[#E7E5E4] bg-white px-3 py-2 shadow-sm">
      <div className="flex items-center gap-2 text-xs font-medium text-[#18181B]">
        <span
          className="h-2.5 w-2.5 rounded-xs"
          style={{ backgroundColor: item.color }}
        />
        <span>{item.label}</span>
      </div>
      <p className="mt-1 font-mono text-xs text-[#57534E]">
        {item.count} {item.count === 1 ? 'report' : 'reports'}
      </p>
    </div>
  )
}

export function OverviewTab({
  onSelectIncident,
  onReportIncident,
  onNavigateIncidents,
}: OverviewTabProps) {
  const { user } = useAuth()
  const canEdit = canMutateResources(user?.role)

  const [summary, setSummary] = useState<DashboardSummaryResponse | null>(null)
  const [recentIncidents, setRecentIncidents] = useState<IncidentResponse[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)

  const loadData = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true)
    } else {
      setLoading(true)
    }
    try {
      const [summaryData, incidentsPage] = await Promise.all([
        apiClient.getDashboardSummary(),
        apiClient.listIncidents({ page: 0, size: 5 }),
      ])
      setSummary(summaryData)
      setRecentIncidents(incidentsPage.content)
    } catch (error) {
      const message =
        error instanceof ApiError ? error.message : 'Failed to load dashboard overview.'
      toast.error(message)
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [])

  useEffect(() => {
    void loadData()
  }, [loadData])

  const severityChartData = useMemo<SeverityChartItem[]>(() => {
    const breakdown = summary?.severityBreakdown
    return SEVERITY_META.map((item) => ({
      severity: item.key,
      label: item.label,
      count: breakdown?.[item.key] ?? 0,
      color: item.color,
    }))
  }, [summary])

  const kpiCards = useMemo(() => {
    return [
      {
        label: 'Total Incidents',
        value: summary?.totalIncidents ?? 0,
        isMono: true,
        icon: Flame,
        tint: 'text-[#18181B] bg-[#F5F5F4] border-[#E7E5E4]',
        hint: 'All recorded events',
      },
      {
        label: 'Open Queue',
        value: summary?.openIncidents ?? 0,
        isMono: true,
        icon: AlertTriangle,
        tint: 'text-[#D97706] bg-[#FFFBEB] border-[#FDE68A]',
        hint: 'Awaiting AI triage',
      },
      {
        label: 'Triaged',
        value: summary?.triagedIncidents ?? 0,
        isMono: true,
        icon: Sparkles,
        tint: 'text-[#18181B] bg-[#F5F5F4] border-[#D6D3D1]',
        hint: 'Grounded plan generated',
      },
      {
        label: 'Resolved',
        value: summary?.resolvedIncidents ?? 0,
        isMono: true,
        icon: CheckCircle2,
        tint: 'text-[#059669] bg-[#ECFDF5] border-[#A7F3D0]',
        hint: 'Mitigated & closed',
      },
      {
        label: 'Indexed Runbooks',
        value: summary?.totalRunbooks ?? 0,
        isMono: true,
        icon: BookOpen,
        tint: 'text-[#57534E] bg-[#F5F5F4] border-[#E7E5E4]',
        hint: 'Stored in pgvector',
      },
      {
        label: 'Avg Triage Latency',
        value: formatLatencyMs(summary?.averageTriageLatencyMs),
        isMono: true,
        icon: Gauge,
        tint: 'text-[#059669] bg-[#ECFDF5] border-[#A7F3D0]',
        hint: 'End-to-end Micrometer',
      },
    ]
  }, [summary])

  const totalCount = summary?.totalIncidents ?? 0
  const lifecycleRows = useMemo(() => {
    const safeTotal = totalCount > 0 ? totalCount : 1
    return [
      {
        label: 'Open',
        count: summary?.openIncidents ?? 0,
        pct: Math.round(((summary?.openIncidents ?? 0) / safeTotal) * 100),
        barColor: 'bg-[#D97706]',
      },
      {
        label: 'Triaged',
        count: summary?.triagedIncidents ?? 0,
        pct: Math.round(((summary?.triagedIncidents ?? 0) / safeTotal) * 100),
        barColor: 'bg-[#18181B]',
      },
      {
        label: 'Resolved',
        count: summary?.resolvedIncidents ?? 0,
        pct: Math.round(((summary?.resolvedIncidents ?? 0) / safeTotal) * 100),
        barColor: 'bg-[#059669]',
      },
    ]
  }, [summary, totalCount])

  return (
    <div className="space-y-8">
      {/* Header Row */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.14em] text-[#78716C]">
            Operational Telemetry
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#18181B] sm:text-3xl">
            Reliability Overview
          </h1>
          <p className="mt-1 text-sm text-[#57534E]">
            Live incident posture, AI triage latency, and runbook coverage across services.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => void loadData(true)}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E7E5E4] bg-white px-3.5 py-2 text-xs font-medium text-[#18181B] transition-colors hover:bg-[#F5F5F4] disabled:opacity-60"
          >
            <RefreshCw className={cn('h-3.5 w-3.5', refreshing && 'animate-spin')} strokeWidth={1.5} />
            Refresh
          </button>

          {canEdit && (
            <button
              type="button"
              onClick={onReportIncident}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#18181B] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#27272A]"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
              Report Incident
            </button>
          )}
        </div>
      </div>

      {/* KPI Bento Grid */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="editorial-card h-28 animate-pulse rounded-xl p-5"
            >
              <div className="h-3.5 w-28 rounded bg-[#E7E5E4]/80" />
              <div className="mt-4 h-7 w-20 rounded bg-[#E7E5E4]" />
              <div className="mt-3 h-3 w-36 rounded bg-[#F5F5F4]" />
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {kpiCards.map((card, index) => {
            const Icon = card.icon
            return (
              <motion.div
                key={card.label}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, delay: index * 0.05, ease: [0.22, 1, 0.36, 1] }}
                whileHover={{ y: -2 }}
                className="editorial-card rounded-xl p-5 transition-shadow hover:shadow-md"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium uppercase tracking-wide text-[#57534E]">
                    {card.label}
                  </span>
                  <div
                    className={cn(
                      'flex h-8 w-8 items-center justify-center rounded-lg border',
                      card.tint,
                    )}
                  >
                    <Icon className="h-4 w-4" strokeWidth={1.5} />
                  </div>
                </div>
                <p
                  className={cn(
                    'mt-3 text-2xl font-semibold tracking-tight text-[#18181B]',
                    card.isMono && 'font-mono',
                  )}
                >
                  {card.value}
                </p>
                <p className="mt-1 text-xs text-[#78716C]">{card.hint}</p>
              </motion.div>
            )
          })}
        </div>
      )}

      {/* Charts Section */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Severity Distribution Bar Chart */}
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.15 }}
          className="editorial-card rounded-2xl p-6 lg:col-span-7"
        >
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-[#18181B]">
                Severity Distribution (P1–P4)
              </h2>
              <p className="mt-0.5 text-xs text-[#57534E]">
                Classification breakdown across AI-triaged incidents
              </p>
            </div>
            <span className="rounded-md border border-[#E7E5E4] bg-[#FAF9F6] px-2.5 py-1 font-mono text-[11px] text-[#57534E]">
              Triage Reports
            </span>
          </div>

          {loading ? (
            <div className="h-[240px] w-full animate-pulse rounded-xl bg-[#F5F5F4]" />
          ) : (
            <div className="h-[240px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={severityChartData}
                  margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E7E5E4" vertical={false} />
                  <XAxis
                    dataKey="severity"
                    tick={{ fill: '#57534E', fontSize: 12, fontFamily: 'JetBrains Mono' }}
                    axisLine={{ stroke: '#E7E5E4' }}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fill: '#78716C', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: '#F5F5F4' }}
                    content={<SeverityTooltip />}
                  />
                  <Bar dataKey="count" radius={[8, 8, 0, 0]} maxBarSize={56}>
                    {severityChartData.map((entry) => (
                      <Cell key={entry.severity} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </motion.section>

        {/* Lifecycle Breakdown Card */}
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.22 }}
          className="editorial-card flex flex-col justify-between rounded-2xl p-6 lg:col-span-5"
        >
          <div>
            <h2 className="text-base font-semibold text-[#18181B]">
              Incident Lifecycle Breakdown
            </h2>
            <p className="mt-0.5 text-xs text-[#57534E]">
              Share of incidents across intake, AI triage, and resolution
            </p>

            {loading ? (
              <div className="mt-6 space-y-5">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="h-10 animate-pulse rounded-lg bg-[#F5F5F4]" />
                ))}
              </div>
            ) : (
              <div className="mt-6 space-y-5">
                {lifecycleRows.map((row) => (
                  <div key={row.label}>
                    <div className="mb-1.5 flex items-center justify-between text-xs">
                      <span className="font-medium text-[#18181B]">{row.label}</span>
                      <span className="font-mono text-[#57534E]">
                        {row.count} ({totalCount > 0 ? `${row.pct}%` : '0%'})
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#F5F5F4]">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${totalCount > 0 ? row.pct : 0}%` }}
                        transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
                        className={cn('h-full rounded-full', row.barColor)}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="mt-6 rounded-xl border border-[#E7E5E4] bg-[#FAF9F6] p-3.5 text-xs text-[#57534E]">
            Every incident triaged by Spring AI automatically saves a sanitized log snapshot and
            links grounded runbook evidence.
          </div>
        </motion.section>
      </div>

      {/* Recent Incidents List */}
      <section className="editorial-card overflow-hidden rounded-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E7E5E4] px-6 py-4">
          <div>
            <h2 className="text-base font-semibold text-[#18181B]">Recent Incidents</h2>
            <p className="mt-0.5 text-xs text-[#57534E]">
              Click any incident to open its log inspector and AI triage drawer
            </p>
          </div>
          <button
            type="button"
            onClick={onNavigateIncidents}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#18181B] hover:text-[#57534E]"
          >
            View all incidents
            <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
          </button>
        </div>

        {loading ? (
          <div className="divide-y divide-[#E7E5E4]">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div key={idx} className="flex items-center justify-between px-6 py-4">
                <div className="space-y-2">
                  <div className="h-4 w-56 animate-pulse rounded bg-[#E7E5E4]" />
                  <div className="h-3 w-32 animate-pulse rounded bg-[#F5F5F4]" />
                </div>
                <div className="h-6 w-20 animate-pulse rounded-full bg-[#F5F5F4]" />
              </div>
            ))}
          </div>
        ) : recentIncidents.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-[#18181B]">No incidents reported yet</p>
            <p className="mt-1 text-xs text-[#57534E]">
              {canEdit
                ? 'Report your first production incident with a sample stack trace to test PII redaction and AI triage.'
                : 'Incidents reported by engineers will appear here.'}
            </p>
            {canEdit && (
              <button
                type="button"
                onClick={onReportIncident}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#18181B] px-4 py-2 text-xs font-medium text-white hover:bg-[#27272A]"
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
                Report Incident
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-[#E7E5E4]">
            {recentIncidents.map((inc, index) => (
              <motion.button
                key={inc.id}
                type="button"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: index * 0.04 }}
                onClick={() => onSelectIncident(inc.id)}
                className="flex w-full flex-wrap items-center justify-between gap-4 px-6 py-4 text-left transition-colors hover:bg-[#FAF9F6]"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-[#18181B]">{inc.title}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#57534E]">
                    <span className="rounded border border-[#E7E5E4] bg-[#F5F5F4] px-2 py-0.5 font-mono text-[11px] text-[#18181B]">
                      {inc.serviceName}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[#78716C]">
                      <Clock className="h-3 w-3" strokeWidth={1.5} />
                      {formatTimestamp(inc.createdAt)}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <StatusBadge status={inc.status} />
                  <ArrowRight className="h-4 w-4 text-[#78716C]" strokeWidth={1.5} />
                </div>
              </motion.button>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
