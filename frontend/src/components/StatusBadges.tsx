import { AlertCircle, CheckCircle2, Clock3, ShieldAlert } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { IncidentStatus, Role, Severity } from '@/types/api'

export function StatusBadge({ status }: { status: IncidentStatus }) {
  if (status === 'RESOLVED') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-2.5 py-0.5 text-xs font-medium text-[#059669]">
        <CheckCircle2 className="h-3 w-3" strokeWidth={1.75} />
        Resolved
      </span>
    )
  }
  if (status === 'TRIAGED') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D6D3D1] bg-[#F5F5F4] px-2.5 py-0.5 text-xs font-medium text-[#18181B]">
        <Clock3 className="h-3 w-3 text-[#57534E]" strokeWidth={1.75} />
        Triaged
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FDE68A] bg-[#FFFBEB] px-2.5 py-0.5 text-xs font-medium text-[#D97706]">
      <AlertCircle className="h-3 w-3" strokeWidth={1.75} />
      Open
    </span>
  )
}

export function SeverityBadge({ severity }: { severity: Severity }) {
  const styles: Record<Severity, string> = {
    P1: 'border-[#FECACA] bg-[#FEF2F2] text-[#DC2626]',
    P2: 'border-[#FDE68A] bg-[#FFFBEB] text-[#D97706]',
    P3: 'border-[#E7E5E4] bg-[#F5F5F4] text-[#57534E]',
    P4: 'border-[#A7F3D0] bg-[#ECFDF5] text-[#059669]',
  }
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-xs font-medium',
        styles[severity],
      )}
    >
      <ShieldAlert className="h-3 w-3" strokeWidth={1.75} />
      {severity}
    </span>
  )
}

export function RoleBadge({ role }: { role: Role }) {
  const styles: Record<Role, string> = {
    ADMIN: 'border-[#FECACA] bg-[#FEF2F2] text-[#DC2626]',
    ON_CALL_ENGINEER: 'border-[#A7F3D0] bg-[#ECFDF5] text-[#059669]',
    VIEWER: 'border-[#E7E5E4] bg-[#F5F5F4] text-[#57534E]',
  }
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-md border px-2 py-0.5 font-mono text-[10px] font-medium tracking-wide',
        styles[role],
      )}
    >
      {role}
    </span>
  )
}
