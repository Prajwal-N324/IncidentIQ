import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  BookOpen,
  Clock,
  Loader2,
  Lock,
  Plus,
  Search,
  Sparkles,
  Tag,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@/context/AuthContext'
import { ApiError, apiClient } from '@/lib/api'
import { canMutateResources, formatSimilarityScore, formatTimestamp } from '@/lib/formatters'
import { cn } from '@/lib/utils'
import type { RunbookChunkResponse, RunbookResponse } from '@/types/api'

function metadataString(meta: Record<string, unknown>, key: string, fallback: string): string {
  const value = meta[key]
  return typeof value === 'string' && value.trim().length > 0 ? value : fallback
}

export function RunbooksTab() {
  const { user } = useAuth()
  const canAccessRunbooks = canMutateResources(user?.role)

  const [runbooks, setRunbooks] = useState<RunbookResponse[]>([])
  const [loadingLibrary, setLoadingLibrary] = useState(true)

  // Semantic search state
  const [searchQuery, setSearchQuery] = useState('')
  const [searching, setSearching] = useState(false)
  const [chunks, setChunks] = useState<RunbookChunkResponse[] | null>(null)

  // Slide-over reader state
  const [activeRunbook, setActiveRunbook] = useState<RunbookResponse | null>(null)

  // Upload modal state
  const [uploadOpen, setUploadOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [serviceName, setServiceName] = useState('')
  const [category, setCategory] = useState('Database')
  const [content, setContent] = useState('')
  const [uploading, setUploading] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})

  const loadRunbooks = useCallback(async () => {
    if (!canAccessRunbooks) {
      setLoadingLibrary(false)
      return
    }
    setLoadingLibrary(true)
    try {
      const data = await apiClient.listRunbooks()
      setRunbooks(data)
    } catch (error) {
      const message = error instanceof ApiError ? error.message : 'Failed to load runbooks.'
      toast.error(message)
    } finally {
      setLoadingLibrary(false)
    }
  }, [canAccessRunbooks])

  useEffect(() => {
    void loadRunbooks()
  }, [loadRunbooks])

  useEffect(() => {
    if (!activeRunbook && !uploadOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setActiveRunbook(null)
        setUploadOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [activeRunbook, uploadOpen])

  async function handleSemanticSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const trimmed = searchQuery.trim()
    if (!trimmed) {
      toast.error('Enter a symptom or error message to search pgvector.')
      return
    }
    setSearching(true)
    try {
      const results = await apiClient.searchRunbooks(trimmed, 4)
      setChunks(results)
    } catch (error) {
      const message = error instanceof ApiError ? error.message : 'Vector search failed.'
      toast.error(message)
    } finally {
      setSearching(false)
    }
  }

  function validateUpload(): boolean {
    const next: Record<string, string> = {}
    if (!title.trim()) next.title = 'Title is required.'
    if (!serviceName.trim()) next.serviceName = 'Service name is required.'
    if (!category.trim()) next.category = 'Category is required.'
    if (!content.trim() || content.trim().length < 20) {
      next.content = 'Runbook content must be at least 20 characters.'
    }
    setErrors(next)
    return Object.keys(next).length === 0
  }

  async function handleUploadSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!validateUpload()) return

    setUploading(true)
    setErrors({})
    try {
      await apiClient.createRunbook({
        title: title.trim(),
        serviceName: serviceName.trim(),
        category: category.trim(),
        content,
      })
      toast.success('Runbook saved and indexed into pgvector.')
      setTitle('')
      setServiceName('')
      setCategory('Database')
      setContent('')
      setUploadOpen(false)
      await loadRunbooks()
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.fieldErrors) setErrors(error.fieldErrors)
        toast.error(error.message)
      } else {
        toast.error('Failed to upload runbook.')
      }
    } finally {
      setUploading(false)
    }
  }

  if (!canAccessRunbooks) {
    return (
      <div className="editorial-card mx-auto max-w-xl rounded-2xl p-8 text-center">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-[#E7E5E4] bg-[#F5F5F4]">
          <Lock className="h-5 w-5 text-[#57534E]" strokeWidth={1.5} />
        </div>
        <h2 className="mt-4 text-lg font-semibold text-[#18181B]">
          Runbook RAG Explorer Restricted
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-[#57534E]">
          Your account has the <span className="font-mono text-[#18181B]">{user?.role}</span>{' '}
          role. Managing and searching operational runbooks requires{' '}
          <span className="font-mono text-[#18181B]">ON_CALL_ENGINEER</span> or{' '}
          <span className="font-mono text-[#18181B]">ADMIN</span> permissions.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.14em] text-[#78716C]">
            RAG Knowledge Base
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#18181B] sm:text-3xl">
            Runbooks & Vector Explorer
          </h1>
          <p className="mt-1 text-sm text-[#57534E]">
            Test live pgvector cosine-similarity retrieval and manage team remediation runbooks.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setUploadOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#18181B] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#27272A]"
        >
          <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
          Upload Runbook
        </button>
      </div>

      {/* Live Semantic Search Box */}
      <section className="editorial-card rounded-2xl p-6">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-[#059669]" strokeWidth={1.75} />
          <h2 className="text-base font-semibold text-[#18181B]">
            Live pgvector Similarity Search
          </h2>
        </div>
        <p className="mt-1 text-xs text-[#57534E]">
          Query indexed token chunks using natural-language symptoms or stack trace fragments.
        </p>

        <form onSubmit={handleSemanticSearch} className="mt-4 flex flex-wrap gap-2.5">
          <div className="relative min-w-[240px] flex-1">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#78716C]"
              strokeWidth={1.5}
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="e.g., HikariPool connection timed out after 30000ms..."
              className="w-full rounded-xl border border-[#E7E5E4] bg-[#FAF9F6] py-2.5 pl-10 pr-4 text-sm text-[#18181B] placeholder:text-[#78716C] focus:border-[#18181B] focus:bg-white focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={searching}
            className="inline-flex items-center gap-2 rounded-xl bg-[#18181B] px-5 py-2.5 text-xs font-medium text-white transition-colors hover:bg-[#27272A] disabled:opacity-60"
          >
            {searching && <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.75} />}
            {searching ? 'Searching...' : 'Search Vector Store'}
          </button>
        </form>

        {chunks !== null && (
          <div className="mt-6 space-y-3">
            <div className="flex items-center justify-between text-xs text-[#57534E]">
              <span>
                Retrieved <strong className="text-[#18181B]">{chunks.length}</strong> top matching
                chunk{chunks.length === 1 ? '' : 's'}
              </span>
              <button
                type="button"
                onClick={() => setChunks(null)}
                className="text-xs font-medium text-[#57534E] hover:text-[#18181B]"
              >
                Clear results
              </button>
            </div>

            {chunks.length === 0 ? (
              <div className="rounded-xl border border-[#E7E5E4] bg-[#FAF9F6] p-6 text-center text-xs text-[#57534E]">
                No matching chunks found in pgvector. Try uploading or seeding runbooks first.
              </div>
            ) : (
              <div className="grid gap-3 md:grid-cols-2">
                {chunks.map((chunk, idx) => {
                  const chunkTitle = metadataString(chunk.metadata, 'title', 'Runbook Excerpt')
                  const chunkService = metadataString(
                    chunk.metadata,
                    'serviceName',
                    'unknown-service',
                  )
                  const chunkCategory = metadataString(chunk.metadata, 'category', 'General')

                  return (
                    <motion.div
                      key={idx}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.25, delay: idx * 0.05 }}
                      className="rounded-xl border border-[#E7E5E4] bg-[#FAF9F6] p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#18181B]">{chunkTitle}</span>
                        <span className="rounded-md border border-[#A7F3D0] bg-[#ECFDF5] px-2 py-0.5 font-mono text-[11px] font-medium text-[#059669]">
                          score: {formatSimilarityScore(chunk.score)}
                        </span>
                      </div>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        <span className="rounded border border-[#E7E5E4] bg-white px-2 py-0.5 font-mono text-[10px] text-[#18181B]">
                          {chunkService}
                        </span>
                        <span className="rounded border border-[#E7E5E4] bg-white px-2 py-0.5 text-[10px] text-[#57534E]">
                          {chunkCategory}
                        </span>
                      </div>
                      <p className="mt-3 line-clamp-5 whitespace-pre-wrap font-mono text-[11px] leading-relaxed text-[#57534E]">
                        {chunk.content}
                      </p>
                    </motion.div>
                  )
                })}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Runbooks Library Grid */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-[#18181B]">
            Runbooks Library ({runbooks.length})
          </h2>
        </div>

        {loadingLibrary ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div key={idx} className="editorial-card h-44 animate-pulse rounded-2xl p-5" />
            ))}
          </div>
        ) : runbooks.length === 0 ? (
          <div className="editorial-card rounded-2xl p-12 text-center">
            <BookOpen className="mx-auto h-6 w-6 text-[#78716C]" strokeWidth={1.5} />
            <p className="mt-3 text-sm font-medium text-[#18181B]">No runbooks uploaded yet</p>
            <p className="mt-1 text-xs text-[#57534E]">
              Upload your first operational runbook to enable grounded RAG remediation.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {runbooks.map((rb, idx) => (
              <motion.button
                key={rb.id}
                type="button"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.28, delay: idx * 0.04 }}
                whileHover={{ y: -2 }}
                onClick={() => setActiveRunbook(rb)}
                className="editorial-card flex flex-col justify-between rounded-2xl p-5 text-left transition-shadow hover:shadow-md"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded border border-[#E7E5E4] bg-[#F5F5F4] px-2 py-0.5 font-mono text-[11px] text-[#18181B]">
                      {rb.serviceName}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded border border-[#E7E5E4] bg-white px-2 py-0.5 text-[11px] text-[#57534E]">
                      <Tag className="h-3 w-3" strokeWidth={1.5} />
                      {rb.category}
                    </span>
                  </div>

                  <h3 className="mt-3 text-sm font-semibold text-[#18181B]">{rb.title}</h3>
                  <p className="mt-2 line-clamp-3 font-mono text-[11px] leading-relaxed text-[#57534E]">
                    {rb.content}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-[#E7E5E4] pt-3 text-[11px] text-[#78716C]">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3 w-3" strokeWidth={1.5} />
                    {formatTimestamp(rb.createdAt)}
                  </span>
                  <span className="font-medium text-[#18181B]">Read →</span>
                </div>
              </motion.button>
            ))}
          </div>
        )}
      </section>

      {/* Runbook Slide-Over Reader */}
      <AnimatePresence>
        {activeRunbook && (
          <div className="fixed inset-0 z-50 flex justify-end">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setActiveRunbook(null)}
              className="fixed inset-0 bg-[#18181B]/25 backdrop-blur-xs"
            />
            <motion.aside
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', stiffness: 360, damping: 36 }}
              className="relative z-10 flex h-full w-full max-w-2xl flex-col border-l border-[#E7E5E4] bg-[#FAF9F6] shadow-2xl"
            >
              <div className="flex items-start justify-between gap-4 border-b border-[#E7E5E4] bg-white px-6 py-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded border border-[#E7E5E4] bg-[#F5F5F4] px-2 py-0.5 font-mono text-[11px] text-[#18181B]">
                      {activeRunbook.serviceName}
                    </span>
                    <span className="rounded border border-[#E7E5E4] bg-white px-2 py-0.5 text-[11px] text-[#57534E]">
                      {activeRunbook.category}
                    </span>
                  </div>
                  <h2 className="mt-2 text-lg font-semibold text-[#18181B]">
                    {activeRunbook.title}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveRunbook(null)}
                  className="rounded-lg border border-[#E7E5E4] bg-white p-1.5 text-[#57534E] hover:bg-[#F5F5F4]"
                >
                  <X className="h-4 w-4" strokeWidth={1.5} />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-6">
                <div className="editorial-card rounded-2xl p-6">
                  <pre className="whitespace-pre-wrap font-mono text-xs leading-relaxed text-[#18181B]">
                    {activeRunbook.content}
                  </pre>
                </div>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Upload Runbook Modal */}
      <AnimatePresence>
        {uploadOpen && (
          <div className="fixed inset-0 z-50 flex justify-end">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setUploadOpen(false)}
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
                  <h2 className="text-base font-semibold text-[#18181B]">Upload Runbook</h2>
                  <p className="mt-0.5 text-xs text-[#57534E]">
                    Markdown content will be split into token chunks and embedded in pgvector.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setUploadOpen(false)}
                  className="rounded-lg border border-[#E7E5E4] bg-white p-1.5 text-[#57534E] hover:bg-[#F5F5F4]"
                >
                  <X className="h-4 w-4" strokeWidth={1.5} />
                </button>
              </div>

              <form
                onSubmit={handleUploadSubmit}
                noValidate
                className="flex flex-1 flex-col justify-between overflow-y-auto p-6"
              >
                <div className="space-y-4">
                  <div>
                    <label
                      htmlFor="rb-title"
                      className="block text-xs font-medium uppercase tracking-wide text-[#57534E]"
                    >
                      Runbook Title
                    </label>
                    <input
                      id="rb-title"
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="e.g., Kafka Consumer Lag & Rebalance Recovery"
                      className={cn(
                        'mt-1.5 w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm text-[#18181B] focus:outline-none focus:ring-2 focus:ring-[#18181B]/15',
                        errors.title ? 'border-[#DC2626]' : 'border-[#E7E5E4] focus:border-[#18181B]',
                      )}
                    />
                    {errors.title && <p className="mt-1 text-xs text-[#DC2626]">{errors.title}</p>}
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="rb-service"
                        className="block text-xs font-medium uppercase tracking-wide text-[#57534E]"
                      >
                        Service Name
                      </label>
                      <input
                        id="rb-service"
                        type="text"
                        value={serviceName}
                        onChange={(e) => setServiceName(e.target.value)}
                        placeholder="notification-service"
                        className={cn(
                          'mt-1.5 w-full rounded-lg border bg-white px-3.5 py-2.5 font-mono text-sm text-[#18181B] focus:outline-none focus:ring-2 focus:ring-[#18181B]/15',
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
                        htmlFor="rb-category"
                        className="block text-xs font-medium uppercase tracking-wide text-[#57534E]"
                      >
                        Category
                      </label>
                      <input
                        id="rb-category"
                        type="text"
                        value={category}
                        onChange={(e) => setCategory(e.target.value)}
                        placeholder="Messaging"
                        className={cn(
                          'mt-1.5 w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm text-[#18181B] focus:outline-none focus:ring-2 focus:ring-[#18181B]/15',
                          errors.category
                            ? 'border-[#DC2626]'
                            : 'border-[#E7E5E4] focus:border-[#18181B]',
                        )}
                      />
                      {errors.category && (
                        <p className="mt-1 text-xs text-[#DC2626]">{errors.category}</p>
                      )}
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="rb-content"
                      className="block text-xs font-medium uppercase tracking-wide text-[#57534E]"
                    >
                      Runbook Markdown Content
                    </label>
                    <textarea
                      id="rb-content"
                      rows={12}
                      value={content}
                      onChange={(e) => setContent(e.target.value)}
                      placeholder="SYMPTOMS:&#10;- ...&#10;&#10;DIAGNOSIS:&#10;1. ...&#10;&#10;REMEDIATION:&#10;1. ..."
                      className={cn(
                        'mt-1.5 w-full rounded-xl border bg-white p-3.5 font-mono text-xs leading-relaxed text-[#18181B] focus:outline-none focus:ring-2 focus:ring-[#18181B]/15',
                        errors.content
                          ? 'border-[#DC2626]'
                          : 'border-[#E7E5E4] focus:border-[#18181B]',
                      )}
                    />
                    {errors.content && (
                      <p className="mt-1 text-xs text-[#DC2626]">{errors.content}</p>
                    )}
                  </div>
                </div>

                <div className="mt-6 flex items-center justify-end gap-2.5 border-t border-[#E7E5E4] pt-4">
                  <button
                    type="button"
                    onClick={() => setUploadOpen(false)}
                    className="rounded-lg border border-[#E7E5E4] bg-white px-4 py-2 text-xs font-medium text-[#18181B] hover:bg-[#F5F5F4]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={uploading}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#18181B] px-4 py-2 text-xs font-medium text-white hover:bg-[#27272A] disabled:opacity-60"
                  >
                    {uploading && <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.75} />}
                    {uploading ? 'Indexing...' : 'Save & Index Runbook'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  )
}
