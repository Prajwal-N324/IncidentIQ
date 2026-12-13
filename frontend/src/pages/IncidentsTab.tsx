import { useCallback, useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Lock,
  Plus,
  RefreshCw,
  Search,
} from 'lucide-react'
import { toast } from 'sonner'
import { CreateIncidentModal } from '@/components/CreateIncidentModal'
import { IncidentDetailDrawer } from '@/components/IncidentDetailDrawer'
import { StatusBadge } from '@/components/StatusBadges'
import { useAuth } from '@/context/AuthContext'
import { ApiError, apiClient } from '@/lib/api'
import { canMutateResources, formatTimestamp } from '@/lib/formatters'
import { cn } from '@/lib/utils'
import type { IncidentResponse, IncidentStatus, PagedResponse } from '@/types/api'

type StatusFilter = 'ALL' | IncidentStatus

const STATUS_FILTERS: StatusFilter[] = ['ALL', 'OPEN', 'TRIAGED', 'RESOLVED']

interface IncidentsTabProps {
  selectedIncidentId: string | null
  onSelectIncident: (id: string | null) => void
  createModalOpen: boolean
  onSetCreateModalOpen: (open: boolean) => void
}

export function IncidentsTab({
  selectedIncidentId,
  onSelectIncident,
  createModalOpen,
  onSetCreateModalOpen,
}: IncidentsTabProps) {
  const { user } = useAuth()
  const canEdit = canMutateResources(user?.role)

  const [serviceFilter, setServiceFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL')
  const [page, setPage] = useState(0)
  const [pagedData, setPagedData] = useState<PagedResponse<IncidentResponse> | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)

  const loadIncidents = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) {
        setRefreshing(true)
      } else {
        setLoading(true)
      }
      try {
        const result = await apiClient.listIncidents({
          page,
          size: 10,
          serviceName: serviceFilter.trim() || undefined,
          status: statusFilter === 'ALL' ? undefined : statusFilter,
        })
        setPagedData(result)
      } catch (error) {
        const message =
          error instanceof ApiError ? error.message : 'Failed to load incidents.'
        toast.error(message)
      } finally {
        setLoading(false)
        setRefreshing(false)
      }
    },
    [page, serviceFilter, statusFilter],
  )

  useEffect(() => {
    void loadIncidents()
  }, [loadIncidents])

  function handleStatusChange(next: StatusFilter) {
    setStatusFilter(next)
    setPage(0)
  }

  function handleServiceInputChange(value: string) {
    setServiceFilter(value)
    setPage(0)
  }

  const incidents = pagedData?.content ?? []
  const totalPages = pagedData?.totalPages ?? 0
  const totalElements = pagedData?.totalElements ?? 0

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.14em] text-[#78716C]">
            Triage Console
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#18181B] sm:text-3xl">
            Production Incidents
          </h1>
          <p className="mt-1 text-sm text-[#57534E]">
            Filter incidents by service or lifecycle state and launch grounded AI triage.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {canEdit ? (
            <button
              type="button"
              onClick={() => onSetCreateModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#18181B] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#27272A]"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
              Report Incident
            </button>
          ) : (
            <span
              title="VIEWER role cannot report incidents"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E7E5E4] bg-[#F5F5F4] px-3.5 py-2 text-xs text-[#78716C]"
            >
              <Lock className="h-3.5 w-3.5" strokeWidth={1.5} />
              Read-Only Viewer
            </span>
          )}
        </div>
      </div>

      {/* Toolbar */}
      <div className="editorial-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[220px]">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#78716C]"
              strokeWidth={1.5}
            />
            <input
              type="text"
              value={serviceFilter}
              onChange={(e) => handleServiceInputChange(e.target.value)}
              placeholder="Filter by serviceName..."
              className="w-full rounded-lg border border-[#E7E5E4] bg-[#FAF9F6] py-2 pl-9 pr-3 font-mono text-xs text-[#18181B] placeholder:font-sans placeholder:text-[#78716C] focus:border-[#18181B] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1 rounded-lg border border-[#E7E5E4] bg-[#F5F5F4] p-1">
            {STATUS_FILTERS.map((status) => {
              const active = statusFilter === status
              return (
                <button
                  key={status}
                  type="button"
                  onClick={() => handleStatusChange(status)}
                  className={cn(
                    'rounded-md px-2.5 py-1 font-mono text-[11px] font-medium transition-colors',
                    active
                      ? 'bg-white text-[#18181B] shadow-xs'
                      : 'text-[#57534E] hover:text-[#18181B]',
                  )}
                >
                  {status}
                </button>
              )
            })}
          </div>
        </div>

        <button
          type="button"
          onClick={() => void loadIncidents(true)}
          disabled={refreshing}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#E7E5E4] bg-white px-3 py-2 text-xs font-medium text-[#18181B] hover:bg-[#F5F5F4] disabled:opacity-60"
        >
          <RefreshCw
            className={cn('h-3.5 w-3.5', refreshing && 'animate-spin')}
            strokeWidth={1.5}
          />
          Refresh
        </button>
      </div>

      {/* Incident List */}
      <div className="editorial-card overflow-hidden rounded-2xl">
        {loading ? (
          <div className="divide-y divide-[#E7E5E4]">
            {Array.from({ length: 5 }).map((_, idx) => (
              <div key={idx} className="flex items-center justify-between px-6 py-4">
                <div className="space-y-2">
                  <div className="h-4 w-64 animate-pulse rounded bg-[#E7E5E4]" />
                  <div className="h-3 w-40 animate-pulse rounded bg-[#F5F5F4]" />
                </div>
                <div className="h-6 w-24 animate-pulse rounded-full bg-[#F5F5F4]" />
              </div>
            ))}
          </div>
        ) : incidents.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-sm font-medium text-[#18181B]">No matching incidents found</p>
            <p className="mt-1 text-xs text-[#57534E]">
              Try clearing your service/status filter or report a new incident.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#E7E5E4]">
            {incidents.map((incident, index) => (
              <motion.button
                key={incident.id}
                type="button"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22, delay: index * 0.03 }}
                onClick={() => onSelectIncident(incident.id)}
                className="flex w-full flex-wrap items-center justify-between gap-4 px-6 py-4 text-left transition-colors hover:bg-[#FAF9F6]"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-[#18181B]">{incident.title}</p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2.5 text-xs text-[#57534E]">
                    <span className="rounded border border-[#E7E5E4] bg-[#F5F5F4] px-2 py-0.5 font-mono text-[11px] text-[#18181B]">
                      {incident.serviceName}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[#78716C]">
                      <Clock className="h-3 w-3" strokeWidth={1.5} />
                      {formatTimestamp(incident.createdAt)}
                    </span>
                    {incident.reportedByEmail && (
                      <span className="text-[#78716C]">by {incident.reportedByEmail}</span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <StatusBadge status={incident.status} />
                  <span className="font-mono text-[11px] text-[#78716C]">Inspect →</span>
                </div>
              </motion.button>
            ))}
          </div>
        )}

        {/* Pagination Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E7E5E4] bg-[#FAF9F6]/60 px-6 py-3 text-xs text-[#57534E]">
          <span>
            Showing <strong className="font-medium text-[#18181B]">{incidents.length}</strong> of{' '}
            <strong className="font-medium text-[#18181B]">{totalElements}</strong> incidents
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 0}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-[#E7E5E4] bg-white px-2.5 py-1 font-medium text-[#18181B] hover:bg-[#F5F5F4] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <ChevronLeft className="h-3.5 w-3.5" strokeWidth={1.5} />
              Previous
            </button>
            <span className="font-mono text-[11px]">
              Page {totalPages === 0 ? 0 : page + 1} / {totalPages}
            </span>
            <button
              type="button"
              disabled={Boolean(pagedData?.last) || totalPages === 0}
              onClick={() => setPage((p) => p + 1)}
              className="inline-flex items-center gap-1 rounded-lg border border-[#E7E5E4] bg-white px-2.5 py-1 font-medium text-[#18181B] hover:bg-[#F5F5F4] disabled:cursor-not-allowed disabled:opacity-45"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.5} />
            </button>
          </div>
        </div>
      </div>

      {/* Create Incident Modal */}
      <CreateIncidentModal
        open={createModalOpen}
        onClose={() => onSetCreateModalOpen(false)}
        onCreated={(created) => {
          void loadIncidents(true)
          onSelectIncident(created.id)
        }}
      />

      {/* Slide-Over Detail Drawer */}
      <IncidentDetailDrawer
        incidentId={selectedIncidentId}
        onClose={() => onSelectIncident(null)}
        onIncidentUpdated={() => {
          void loadIncidents(true)
        }}
      />
    </div>
  )
}
