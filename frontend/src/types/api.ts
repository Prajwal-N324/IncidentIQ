export type Role = 'ADMIN' | 'ON_CALL_ENGINEER' | 'VIEWER'

export type IncidentStatus = 'OPEN' | 'TRIAGED' | 'RESOLVED'

export type Severity = 'P1' | 'P2' | 'P3' | 'P4'

export interface AuthResponse {
  token: string
  email: string
  fullName: string
  role: Role
}

export interface RegisterRequest {
  email: string
  password: string
  fullName: string
  role: Role
}

export interface LoginRequest {
  email: string
  password: string
}

export interface CreateIncidentRequest {
  title: string
  serviceName: string
  rawLog: string
}

export interface IncidentResponse {
  id: string
  title: string
  serviceName: string
  status: IncidentStatus
  reportedByEmail: string | null
  createdAt: string
}

export interface TriageReportResponse {
  id: string
  severity: Severity
  rootCauseSummary: string
  affectedComponent: string
  remediationSteps: string[]
  referencedRunbooks: string[]
  confidenceScore: number
  latencyMs: number | null
  createdAt: string
}

export interface IncidentDetailResponse {
  id: string
  title: string
  serviceName: string
  rawLog: string
  redactedLog: string | null
  status: IncidentStatus
  reportedByEmail: string | null
  createdAt: string
  triageReport: TriageReportResponse | null
}

export interface PagedResponse<T> {
  content: T[]
  page: number
  size: number
  totalElements: number
  totalPages: number
  last: boolean
}

export interface CreateRunbookRequest {
  title: string
  serviceName: string
  category: string
  content: string
}

export interface RunbookResponse {
  id: string
  title: string
  serviceName: string
  category: string
  content: string
  uploadedByEmail: string | null
  createdAt: string
}

export interface RunbookChunkResponse {
  content: string
  score: number | null
  metadata: Record<string, unknown>
}

export interface DashboardSummaryResponse {
  totalIncidents: number
  openIncidents: number
  triagedIncidents: number
  resolvedIncidents: number
  totalRunbooks: number
  averageTriageLatencyMs: number
  severityBreakdown: Record<Severity, number>
}

export interface ProblemDetail {
  type?: string
  title?: string
  status?: number
  detail?: string
  instance?: string
  errors?: Record<string, string>
}
