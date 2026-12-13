import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { apiClient, AUTH_STORAGE_KEY } from '@/lib/api'
import type { AuthResponse, LoginRequest, RegisterRequest } from '@/types/api'

interface AuthContextValue {
  user: AuthResponse | null
  isAuthenticated: boolean
  login: (payload: LoginRequest) => Promise<AuthResponse>
  register: (payload: RegisterRequest) => Promise<AuthResponse>
  logout: () => void
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

function readStoredAuth(): AuthResponse | null {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<AuthResponse>
    if (
      typeof parsed.token === 'string' &&
      typeof parsed.email === 'string' &&
      typeof parsed.fullName === 'string' &&
      typeof parsed.role === 'string'
    ) {
      return parsed as AuthResponse
    }
    return null
  } catch {
    return null
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthResponse | null>(() => readStoredAuth())

  const persistAuth = useCallback((auth: AuthResponse) => {
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(auth))
    setUser(auth)
  }, [])

  const login = useCallback(
    async (payload: LoginRequest) => {
      const auth = await apiClient.login(payload)
      persistAuth(auth)
      return auth
    },
    [persistAuth],
  )

  const register = useCallback(
    async (payload: RegisterRequest) => {
      const auth = await apiClient.register(payload)
      persistAuth(auth)
      return auth
    },
    [persistAuth],
  )

  const logout = useCallback(() => {
    localStorage.removeItem(AUTH_STORAGE_KEY)
    setUser(null)
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: Boolean(user?.token),
      login,
      register,
      logout,
    }),
    [user, login, register, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
