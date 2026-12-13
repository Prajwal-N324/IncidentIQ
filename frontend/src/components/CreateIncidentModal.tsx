import { useEffect, useState, type FormEvent } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Loader2, Sparkles, X } from 'lucide-react'
import { toast } from 'sonner'
import { ApiError, apiClient } from '@/lib/api'
import { cn } from '@/lib/utils'
import type { IncidentResponse } from '@/types/api'

interface CreateIncidentModalProps {
  open: boolean
  onClose: () => void
  onCreated: (incident: IncidentResponse) => void
}

const SAMPLE_INCIDENTS = [
  {
    label: 'HikariCP Pool Exhaustion',
    title: 'HikariCP pool exhausted during checkout burst',
    serviceName: 'payment-service',
    rawLog: `2026-12-13T11:42:18.412Z ERROR [http-nio-8080-exec-42] com.zaxxer.hikari.pool.HikariPool : HikariPool-1 - Connection is not available, request timed out after 30000ms.
java.sql.SQLTransientConnectionException: HikariPool-1 - Connection is not available, request timed out after 30000ms.
  at com.zaxxer.hikari.pool.HikariPool.createTimeoutException(HikariPool.java:696)
  at com.payment.checkout.ChargeService.capturePayment(ChargeService.java:148)
Request Context: customer=alex.mercer@acme-pay.io client_ip=10.42.18.97
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJhbGV4Lm1lcmNlckBhY21lLXBheS5pbyJ9.demoSig987`,
  },
  {
    label: 'PostgreSQL Deadlock',
    title: 'PostgreSQL deadlock detected on order reservation',
    serviceName: 'order-service',
    rawLog: `2026-12-13T11:45:03.119Z ERROR [order-worker-7] o.h.engine.jdbc.spi.SqlExceptionHelper : ERROR: deadlock detected
Detail: Process 18421 waits for ShareLock on transaction 994210; blocked by process 18499.
org.postgresql.util.PSQLException: ERROR: deadlock detected (SQLState: 40P01)
  at com.orders.inventory.ReservationRepository.lockSkuRows(ReservationRepository.java:89)
Debug Context: operator=fulfillment.ops@acme-orders.io node_ip=172.16.44.12
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJmdWxmaWxsbWVudCJ9.deadlockSig456
DB Config Leak: password=pg_prod_secret_991`,
  },
  {
    label: 'Redis Timeout',
    title: 'Redis command timeout causing session lookup failures',
    serviceName: 'session-service',
    rawLog: `2026-12-13T11:48:51.004Z ERROR [lettuce-epollEventLoop-4-2] c.session.store.RedisSessionStore : Command timed out after 2000 millisecond(s)
io.lettuce.core.RedisCommandTimeoutException: Command timed out after 2000 millisecond(s)
  at io.lettuce.core.internal.ExceptionFactory.createTimeoutException(ExceptionFactory.java:59)
  at com.session.store.RedisSessionStore.fetchUserSession(RedisSessionStore.java:112)
Caller: user=priya.nair@acme-web.io remote_ip=192.168.105.23
Authorization: Bearer eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJwcml5YSJ9.redisSig123`,
  },
] as const

export function CreateIncidentModal({ open, onClose, onCreated }: CreateIncidentModalProps) {
  const [title, setTitle] = useState('')
  const [serviceName, setServiceName] = useState('')
  const [rawLog, setRawLog] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  function applySample(sample: (typeof SAMPLE_INCIDENTS)[number]) {
    setTitle(sample.title)
    setServiceName(sample.serviceName)
    setRawLog(sample.rawLog)
    setErrors({})
  }

  function validate(): boolean {
    const next: Record<string, string> = {}
    if (!title.trim()) next.title = 'Incident title is required.'
    if (!serviceName.trim()) next.serviceName = 'Service name is required.'
    if (!rawLog.trim()) next.rawLog = 'Raw stack trace or log is required.'
    setErrors(next)
    return Object.keys(next).length === 0
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!validate()) return

    setSubmitting(true)
    setErrors({})
    try {
      const created = await apiClient.createIncident({
        title: title.trim(),
        serviceName: serviceName.trim(),
        rawLog,
      })
      toast.success('Incident reported and queued for AI triage.')
      setTitle('')
      setServiceName('')
      setRawLog('')
      onCreated(created)
      onClose()
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.fieldErrors) setErrors(error.fieldErrors)
        toast.error(error.message)
      } else {
        toast.error('Failed to report incident.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#18181B]/25 backdrop-blur-xs"
          />

          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 360, damping: 36 }}
            className="relative z-10 flex h-full w-full max-w-xl flex-col border-l border-[#E7E5E4] bg-[#FAF9F6] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#E7E5E4] bg-white px-6 py-4">
              <div>
                <h2 className="text-base font-semibold text-[#18181B]">Report Production Incident</h2>
                <p className="mt-0.5 text-xs text-[#57534E]">
                  Logs are sanitized by the PII Redaction Advisor before AI triage.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close modal"
                className="rounded-lg border border-[#E7E5E4] bg-white p-1.5 text-[#57534E] hover:bg-[#F5F5F4] hover:text-[#18181B]"
              >
                <X className="h-4 w-4" strokeWidth={1.5} />
              </button>
            </div>

            <form
              onSubmit={handleSubmit}
              noValidate
              className="flex flex-1 flex-col justify-between overflow-y-auto p-6"
            >
              <div className="space-y-5">
                {/* One-click Sample Stack Traces */}
                <div className="rounded-xl border border-[#E7E5E4] bg-white p-4">
                  <div className="flex items-center gap-2 text-xs font-medium text-[#18181B]">
                    <Sparkles className="h-3.5 w-3.5 text-[#059669]" strokeWidth={1.75} />
                    One-Click Sample Stack Traces (with dummy PII for demo)
                  </div>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {SAMPLE_INCIDENTS.map((sample) => (
                      <button
                        key={sample.label}
                        type="button"
                        onClick={() => applySample(sample)}
                        className="rounded-lg border border-[#E7E5E4] bg-[#FAF9F6] px-3 py-1.5 text-xs font-medium text-[#18181B] transition-colors hover:border-[#18181B]/40 hover:bg-[#F5F5F4]"
                      >
                        {sample.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="inc-title"
                    className="block text-xs font-medium uppercase tracking-wide text-[#57534E]"
                  >
                    Incident Title
                  </label>
                  <input
                    id="inc-title"
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g., HikariCP pool exhausted during checkout burst"
                    className={cn(
                      'mt-1.5 w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm text-[#18181B] placeholder:text-[#78716C]/70 focus:outline-none focus:ring-2 focus:ring-[#18181B]/15',
                      errors.title ? 'border-[#DC2626]' : 'border-[#E7E5E4] focus:border-[#18181B]',
                    )}
                  />
                  {errors.title && <p className="mt-1 text-xs text-[#DC2626]">{errors.title}</p>}
                </div>

                <div>
                  <label
                    htmlFor="inc-service"
                    className="block text-xs font-medium uppercase tracking-wide text-[#57534E]"
                  >
                    Service Name
                  </label>
                  <input
                    id="inc-service"
                    type="text"
                    value={serviceName}
                    onChange={(e) => setServiceName(e.target.value)}
                    placeholder="e.g., payment-service"
                    className={cn(
                      'mt-1.5 w-full rounded-lg border bg-white px-3.5 py-2.5 font-mono text-sm text-[#18181B] placeholder:font-sans placeholder:text-[#78716C]/70 focus:outline-none focus:ring-2 focus:ring-[#18181B]/15',
                      errors.serviceName
                        ? 'border-[#DC2626]'
                        : 'border-[#E7E5E4] focus:border-[#18181B]',
                    )}
                  />
                  {errors.serviceName && (
                    <p className="mt-1 text-xs text-[#DC2626]">{errors.serviceName}</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="inc-log"
                    className="block text-xs font-medium uppercase tracking-wide text-[#57534E]"
                  >
                    Raw Stack Trace / Log
                  </label>
                  <textarea
                    id="inc-log"
                    rows={10}
                    value={rawLog}
                    onChange={(e) => setRawLog(e.target.value)}
                    placeholder="Paste raw production log or stack trace..."
                    className={cn(
                      'mt-1.5 w-full rounded-xl border bg-white p-3.5 font-mono text-xs leading-relaxed text-[#18181B] placeholder:font-sans placeholder:text-[#78716C]/70 focus:outline-none focus:ring-2 focus:ring-[#18181B]/15',
                      errors.rawLog
                        ? 'border-[#DC2626]'
                        : 'border-[#E7E5E4] focus:border-[#18181B]',
                    )}
                  />
                  {errors.rawLog && <p className="mt-1 text-xs text-[#DC2626]">{errors.rawLog}</p>}
                </div>
              </div>

              <div className="mt-6 flex items-center justify-end gap-2.5 border-t border-[#E7E5E4] pt-4">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg border border-[#E7E5E4] bg-white px-4 py-2 text-xs font-medium text-[#18181B] hover:bg-[#F5F5F4]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#18181B] px-4 py-2 text-xs font-medium text-white hover:bg-[#27272A] disabled:opacity-60"
                >
                  {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.75} />}
                  {submitting ? 'Submitting...' : 'Submit Incident'}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}
