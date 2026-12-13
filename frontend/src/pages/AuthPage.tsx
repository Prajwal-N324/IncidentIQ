import { useState, type FormEvent } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  Activity,
  BookOpenCheck,
  Eye,
  KeyRound,
  ListChecks,
  Loader2,
  ShieldCheck,
  Sparkles,
  Wrench,
} from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@/context/AuthContext'
import { ApiError } from '@/lib/api'
import { cn } from '@/lib/utils'
import type { Role } from '@/types/api'

type AuthMode = 'login' | 'register'

const FEATURE_CARDS = [
  {
    icon: ShieldCheck,
    accentClass: 'text-[#059669] bg-[#ECFDF5] border-[#A7F3D0]',
    title: 'Automatic PII & Secret Redaction',
    description:
      'Intercepts every outgoing prompt via Spring AI CallAdvisor to mask emails, IPv4 addresses, Bearer JWTs, and API keys before LLM dispatch.',
  },
  {
    icon: BookOpenCheck,
    accentClass: 'text-[#D97706] bg-[#FFFBEB] border-[#FDE68A]',
    title: 'Runbook RAG via pgvector',
    description:
      'Chunks operational runbooks into HNSW vector embeddings so root-cause hypotheses stay grounded in verified team procedures.',
  },
  {
    icon: ListChecks,
    accentClass: 'text-[#DC2626] bg-[#FEF2F2] border-[#FECACA]',
    title: 'Structured P1–P4 Remediation Plans',
    description:
      'Combines live service incident tools with deterministic JSON output to deliver severity ratings, confidence scores, and step-by-step fixes.',
  },
] as const

const ROLE_OPTIONS: Array<{
  value: Role
  label: string
  description: string
  icon: typeof Wrench
}> = [
  {
    value: 'ON_CALL_ENGINEER',
    label: 'On-Call Engineer',
    description: 'Report incidents, run AI triage, upload runbooks, and resolve outages.',
    icon: Wrench,
  },
  {
    value: 'ADMIN',
    label: 'Admin',
    description: 'Full operational access across incident triage, runbooks, and governance.',
    icon: KeyRound,
  },
  {
    value: 'VIEWER',
    label: 'Viewer',
    description: 'Read-only visibility into incident timelines, triage reports, and metrics.',
    icon: Eye,
  },
]

export function AuthPage() {
  const { login, register } = useAuth()
  const [mode, setMode] = useState<AuthMode>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fullName, setFullName] = useState('')
  const [role, setRole] = useState<Role>('ON_CALL_ENGINEER')
  const [submitting, setSubmitting] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})

  function switchMode(nextMode: AuthMode) {
    setMode(nextMode)
    setFieldErrors({})
  }

  function validate(): boolean {
    const errors: Record<string, string> = {}
    const trimmedEmail = email.trim()

    if (!trimmedEmail) {
      errors.email = 'Work email is required.'
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      errors.email = 'Enter a valid email address.'
    }

    if (!password) {
      errors.password = 'Password is required.'
    } else if (mode === 'register' && password.length < 8) {
      errors.password = 'Password must be at least 8 characters.'
    }

    if (mode === 'register' && !fullName.trim()) {
      errors.fullName = 'Full name is required.'
    }

    setFieldErrors(errors)
    return Object.keys(errors).length === 0
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!validate()) return

    setSubmitting(true)
    setFieldErrors({})

    try {
      if (mode === 'login') {
        const auth = await login({ email: email.trim(), password })
        toast.success(`Welcome back, ${auth.fullName}`)
      } else {
        const auth = await register({
          email: email.trim(),
          password,
          fullName: fullName.trim(),
          role,
        })
        toast.success(`Workspace ready for ${auth.fullName}`)
      }
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.fieldErrors) {
          setFieldErrors(error.fieldErrors)
        }
        toast.error(error.message)
      } else {
        toast.error('Authentication failed. Please try again.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#18181B] lg:grid lg:grid-cols-12">
      {/* Left Column: Editorial Brand Showcase */}
      <section className="relative flex flex-col justify-between overflow-hidden border-b border-[#E7E5E4] bg-[#F5F3EE] px-6 py-10 sm:px-10 lg:col-span-7 lg:border-b-0 lg:border-r lg:px-14 lg:py-14">
        <div className="pointer-events-none absolute inset-0 bg-dot-grid opacity-70" />
        <div className="pointer-events-none absolute inset-0 bg-paper-grain opacity-60" />

        <div className="relative z-10 max-w-2xl">
          {/* Wordmark + Badge */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: 'easeOut' }}
            className="flex flex-wrap items-center gap-3"
          >
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E7E5E4] bg-white shadow-xs">
                <Activity className="h-4 w-4 text-[#18181B]" strokeWidth={1.75} />
              </div>
              <span className="text-lg font-semibold tracking-tight text-[#18181B]">
                IncidentIQ
              </span>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E7E5E4] bg-white/90 px-3 py-1 font-mono text-[11px] font-medium text-[#57534E]">
              <Sparkles className="h-3 w-3 text-[#059669]" strokeWidth={1.75} />
              Spring AI · pgvector · Zero-Leak Triage
            </span>
          </motion.div>

          {/* Editorial Headline */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.08, ease: 'easeOut' }}
            className="mt-10 lg:mt-14"
          >
            <p className="font-mono text-xs font-medium uppercase tracking-[0.14em] text-[#78716C]">
              Production Reliability Workbench
            </p>
            <h1 className="mt-3 text-3xl font-semibold leading-[1.15] tracking-tight text-[#18181B] sm:text-4xl lg:text-[2.75rem]">
              Calm, grounded triage for production incidents.
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-[#57534E]">
              Turn noisy stack traces into auditable, runbook-backed remediation plans in
              seconds—without exposing customer PII or infrastructure secrets.
            </p>
          </motion.div>

          {/* Three Staggered Feature Cards */}
          <div className="mt-10 grid gap-3.5 sm:mt-12">
            {FEATURE_CARDS.map((feature, index) => {
              const Icon = feature.icon
              return (
                <motion.div
                  key={feature.title}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.4,
                    delay: 0.16 + index * 0.09,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  className="editorial-card flex items-start gap-4 rounded-xl p-4 sm:p-5"
                >
                  <div
                    className={cn(
                      'mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border',
                      feature.accentClass,
                    )}
                  >
                    <Icon className="h-4 w-4" strokeWidth={1.5} />
                  </div>
                  <div>
                    <h2 className="text-sm font-semibold text-[#18181B]">{feature.title}</h2>
                    <p className="mt-1 text-sm leading-relaxed text-[#57534E]">
                      {feature.description}
                    </p>
                  </div>
                </motion.div>
              )
            })}
          </div>
        </div>

        {/* Footer Caption */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.4, delay: 0.45 }}
          className="relative z-10 mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-[#E7E5E4]/80 pt-5 text-xs text-[#78716C]"
        >
          <span className="inline-flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-[#059669]" />
            PII Redaction Advisor Active
          </span>
          <span className="font-mono">RBAC · RFC-7807 · Micrometer Telemetry</span>
        </motion.div>
      </section>

      {/* Right Column: Auth Card */}
      <main className="flex items-center justify-center bg-[#FAF9F6] px-6 py-10 sm:px-10 lg:col-span-5 lg:px-12 lg:py-14">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
          className="editorial-card w-full max-w-md rounded-2xl p-6 sm:p-8"
        >
          {/* Animated Segmented Mode Toggle */}
          <div className="relative grid grid-cols-2 rounded-xl border border-[#E7E5E4] bg-[#F5F5F4] p-1">
            {(['login', 'register'] as const).map((tab) => {
              const active = mode === tab
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => switchMode(tab)}
                  className={cn(
                    'relative z-10 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                    active ? 'text-[#18181B]' : 'text-[#57534E] hover:text-[#18181B]',
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="auth-mode-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                      className="absolute inset-0 -z-10 rounded-lg border border-[#E7E5E4] bg-white shadow-xs"
                    />
                  )}
                  {tab === 'login' ? 'Sign In' : 'Create Account'}
                </button>
              )
            })}
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={mode}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              className="mt-6"
            >
              <div className="mb-6">
                <h2 className="text-xl font-semibold tracking-tight text-[#18181B]">
                  {mode === 'login' ? 'Sign in to IncidentIQ' : 'Create your responder account'}
                </h2>
                <p className="mt-1 text-sm text-[#57534E]">
                  {mode === 'login'
                    ? 'Enter your credentials to access live incident triage.'
                    : 'Choose your operational role to join the IncidentIQ workspace.'}
                </p>
              </div>

              <form onSubmit={handleSubmit} noValidate className="space-y-4">
                {mode === 'register' && (
                  <div>
                    <label
                      htmlFor="fullName"
                      className="block text-xs font-medium uppercase tracking-wide text-[#57534E]"
                    >
                      Full Name
                    </label>
                    <input
                      id="fullName"
                      type="text"
                      autoComplete="name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Alex Rivera"
                      className={cn(
                        'mt-1.5 w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm text-[#18181B] placeholder:text-[#78716C]/70 focus:outline-none focus:ring-2 focus:ring-[#18181B]/15',
                        fieldErrors.fullName
                          ? 'border-[#DC2626] focus:border-[#DC2626]'
                          : 'border-[#E7E5E4] focus:border-[#18181B]',
                      )}
                    />
                    {fieldErrors.fullName && (
                      <p className="mt-1 text-xs text-[#DC2626]">{fieldErrors.fullName}</p>
                    )}
                  </div>
                )}

                <div>
                  <label
                    htmlFor="email"
                    className="block text-xs font-medium uppercase tracking-wide text-[#57534E]"
                  >
                    Email Address
                  </label>
                  <input
                    id="email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="oncall@company.dev"
                    className={cn(
                      'mt-1.5 w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm text-[#18181B] placeholder:text-[#78716C]/70 focus:outline-none focus:ring-2 focus:ring-[#18181B]/15',
                      fieldErrors.email
                        ? 'border-[#DC2626] focus:border-[#DC2626]'
                        : 'border-[#E7E5E4] focus:border-[#18181B]',
                    )}
                  />
                  {fieldErrors.email && (
                    <p className="mt-1 text-xs text-[#DC2626]">{fieldErrors.email}</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="password"
                    className="block text-xs font-medium uppercase tracking-wide text-[#57534E]"
                  >
                    Password
                  </label>
                  <input
                    id="password"
                    type="password"
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === 'login' ? 'Enter your password' : 'Minimum 8 characters'}
                    className={cn(
                      'mt-1.5 w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm text-[#18181B] placeholder:text-[#78716C]/70 focus:outline-none focus:ring-2 focus:ring-[#18181B]/15',
                      fieldErrors.password
                        ? 'border-[#DC2626] focus:border-[#DC2626]'
                        : 'border-[#E7E5E4] focus:border-[#18181B]',
                    )}
                  />
                  {fieldErrors.password && (
                    <p className="mt-1 text-xs text-[#DC2626]">{fieldErrors.password}</p>
                  )}
                </div>

                {mode === 'register' && (
                  <div className="pt-1">
                    <span className="block text-xs font-medium uppercase tracking-wide text-[#57534E]">
                      Workspace Role
                    </span>
                    <div className="mt-2 grid gap-2">
                      {ROLE_OPTIONS.map((option) => {
                        const selected = role === option.value
                        const RoleIcon = option.icon
                        return (
                          <button
                            key={option.value}
                            type="button"
                            onClick={() => setRole(option.value)}
                            className={cn(
                              'flex items-start gap-3 rounded-xl border p-3 text-left transition-all',
                              selected
                                ? 'border-[#18181B] bg-[#F5F5F4]/80 ring-1 ring-[#18181B]/10'
                                : 'border-[#E7E5E4] bg-white hover:bg-[#F5F5F4]/50',
                            )}
                          >
                            <div
                              className={cn(
                                'mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md border',
                                selected
                                  ? 'border-[#18181B] bg-[#18181B] text-white'
                                  : 'border-[#E7E5E4] bg-[#FAF9F6] text-[#57534E]',
                              )}
                            >
                              <RoleIcon className="h-3.5 w-3.5" strokeWidth={1.5} />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-sm font-medium text-[#18181B]">
                                  {option.label}
                                </span>
                                <span className="font-mono text-[10px] text-[#78716C]">
                                  {option.value}
                                </span>
                              </div>
                              <p className="mt-0.5 text-xs leading-relaxed text-[#57534E]">
                                {option.description}
                              </p>
                            </div>
                          </button>
                        )
                      })}
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#18181B] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#27272A] disabled:cursor-not-allowed disabled:opacity-65"
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.75} />}
                  {mode === 'login'
                    ? submitting
                      ? 'Signing in...'
                      : 'Sign In'
                    : submitting
                      ? 'Creating account...'
                      : 'Create Account'}
                </button>
              </form>
            </motion.div>
          </AnimatePresence>
        </motion.div>
      </main>
    </div>
  )
}
