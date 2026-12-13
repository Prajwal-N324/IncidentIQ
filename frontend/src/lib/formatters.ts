import type { Role } from '@/types/api'

export function canMutateResources(role: Role | undefined): boolean {
  return role === 'ADMIN' || role === 'ON_CALL_ENGINEER'
}

export function formatTimestamp(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

export function formatLatencyMs(ms: number | null | undefined): string {
  if (ms === null || ms === undefined || Number.isNaN(ms)) return '—'
  if (ms >= 1000) {
    return `${(ms / 1000).toFixed(2)}s`
  }
  return `${Math.round(ms)} ms`
}

export function formatSimilarityScore(score: number | null | undefined): string {
  if (score === null || score === undefined || Number.isNaN(score)) return 'N/A'
  return `${(score * 100).toFixed(1)}%`
}
