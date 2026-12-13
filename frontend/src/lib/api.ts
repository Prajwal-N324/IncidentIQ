import type {
  AuthResponse,
  CreateIncidentRequest,
  CreateRunbookRequest,
  DashboardSummaryResponse,
  IncidentDetailResponse,
  IncidentResponse,
  IncidentStatus,
  LoginRequest,
  PagedResponse,
  ProblemDetail,
  RegisterRequest,
  RunbookChunkResponse,
  RunbookResponse,
  TriageReportResponse,
} from '@/types/api'

export const AUTH_STORAGE_KEY = 'incidentiq_auth'

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080').replace(/\/$/, '')

export class ApiError extends Error {
  status: number
  fieldErrors?: Record<string, string>

  constructor(message: string, status: number, fieldErrors?: Record<string, string>) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.fieldErrors = fieldErrors
  }
}

function getStoredToken(): string | null {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<AuthResponse>
    return typeof parsed.token === 'string' && parsed.token.length > 0 ? parsed.token : null
  } catch {
    return null
  }
}

function formatProblemDetail(problem: ProblemDetail | null, fallbackStatus: number): string {
  if (!problem) {
    return `Request failed with status ${fallbackStatus}`
  }
  if (problem.errors && Object.keys(problem.errors).length > 0) {
    const messages = Object.entries(problem.errors).map(([field, msg]) => `${field}: ${msg}`)
    return messages.join(' · ')
  }
  if (problem.detail && problem.detail.trim().length > 0) {
    return problem.detail
  }
  if (problem.title && problem.title.trim().length > 0) {
    return problem.title
  }
  return `Request failed with status ${fallbackStatus}`
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getStoredToken()
  const headers = new Headers(init.headers)

  if (!headers.has('Content-Type') && init.body !== undefined) {
    headers.set('Content-Type', 'application/json')
  }
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`)
  }

  let response: Response
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers,
    })
  } catch {
    throw new ApiError('Unable to reach the IncidentIQ API server. Please verify the backend is running.', 0)
  }

  if (!response.ok) {
    let problem: ProblemDetail | null = null
    try {
      problem = (await response.json()) as ProblemDetail
    } catch {
      problem = null
    }
    throw new ApiError(formatProblemDetail(problem, response.status), response.status, problem?.errors)
  }

  if (response.status === 204) {
    return undefined as T
  }

  return (await response.json()) as T
}

export const apiClient = {
  register(payload: RegisterRequest): Promise<AuthResponse> {
    return request<AuthResponse>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  login(payload: LoginRequest): Promise<AuthResponse> {
    return request<AuthResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  listIncidents(params?: {
    page?: number
    size?: number
    serviceName?: string
    status?: IncidentStatus
  }): Promise<PagedResponse<IncidentResponse>> {
    const query = new URLSearchParams()
    if (params?.page !== undefined) query.set('page', String(params.page))
    if (params?.size !== undefined) query.set('size', String(params.size))
    if (params?.serviceName) query.set('serviceName', params.serviceName)
    if (params?.status) query.set('status', params.status)
    const qs = query.toString()
    return request<PagedResponse<IncidentResponse>>(`/api/incidents${qs ? `?${qs}` : ''}`)
  },

  getIncidentDetail(id: string): Promise<IncidentDetailResponse> {
    return request<IncidentDetailResponse>(`/api/incidents/${id}`)
  },

  createIncident(payload: CreateIncidentRequest): Promise<IncidentResponse> {
    return request<IncidentResponse>('/api/incidents', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  triageIncident(id: string): Promise<TriageReportResponse> {
    return request<TriageReportResponse>(`/api/incidents/${id}/triage`, {
      method: 'POST',
    })
  },

  resolveIncident(id: string): Promise<IncidentResponse> {
    return request<IncidentResponse>(`/api/incidents/${id}/resolve`, {
      method: 'PATCH',
    })
  },

  listRunbooks(): Promise<RunbookResponse[]> {
    return request<RunbookResponse[]>('/api/runbooks')
  },

  createRunbook(payload: CreateRunbookRequest): Promise<RunbookResponse> {
    return request<RunbookResponse>('/api/runbooks', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  searchRunbooks(query: string, topK = 4): Promise<RunbookChunkResponse[]> {
    const params = new URLSearchParams({ query, topK: String(topK) })
    return request<RunbookChunkResponse[]>(`/api/runbooks/search?${params.toString()}`)
  },

  getDashboardSummary(): Promise<DashboardSummaryResponse> {
    return request<DashboardSummaryResponse>('/api/dashboard/summary')
  },
}
