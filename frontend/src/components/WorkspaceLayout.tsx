import type { ReactNode } from 'react'
import { motion } from 'framer-motion'
import { Activity, BookOpen, LayoutDashboard, LogOut, Terminal } from 'lucide-react'
import { RoleBadge } from '@/components/StatusBadges'
import { useAuth } from '@/context/AuthContext'
import { cn } from '@/lib/utils'

export type WorkspaceTab = 'overview' | 'incidents' | 'runbooks'

const NAV_TABS: Array<{ id: WorkspaceTab; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'incidents', label: 'Incidents', icon: Terminal },
  { id: 'runbooks', label: 'Runbooks', icon: BookOpen },
]

interface WorkspaceLayoutProps {
  activeTab: WorkspaceTab
  onTabChange: (tab: WorkspaceTab) => void
  children: ReactNode
}

export function WorkspaceLayout({ activeTab, onTabChange, children }: WorkspaceLayoutProps) {
  const { user, logout } = useAuth()

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#18181B]">
      <header className="sticky top-0 z-30 border-b border-[#E7E5E4] bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
          {/* Brand + Nav Tabs */}
          <div className="flex flex-wrap items-center gap-6 sm:gap-8">
            <button
              type="button"
              onClick={() => onTabChange('overview')}
              className="flex items-center gap-2.5 text-left focus:outline-none"
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E7E5E4] bg-[#FAF9F6]">
                <Activity className="h-4 w-4 text-[#18181B]" strokeWidth={1.75} />
              </div>
              <div>
                <span className="text-base font-semibold tracking-tight text-[#18181B]">
                  IncidentIQ
                </span>
              </div>
            </button>

            <nav aria-label="Workspace sections" className="flex items-center gap-1">
              {NAV_TABS.map((tab) => {
                const Icon = tab.icon
                const isActive = activeTab === tab.id
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => onTabChange(tab.id)}
                    className={cn(
                      'relative inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors',
                      isActive ? 'text-[#18181B]' : 'text-[#57534E] hover:text-[#18181B]',
                    )}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="workspace-tab-pill"
                        transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                        className="absolute inset-0 rounded-lg border border-[#E7E5E4] bg-[#F5F5F4]"
                      />
                    )}
                    <Icon className="relative z-10 h-4 w-4" strokeWidth={1.5} />
                    <span className="relative z-10">{tab.label}</span>
                  </button>
                )
              })}
            </nav>
          </div>

          {/* User Profile Pill + Sign Out */}
          {user && (
            <div className="flex items-center gap-2.5">
              <div className="flex items-center gap-2.5 rounded-full border border-[#E7E5E4] bg-[#FAF9F6] py-1 pl-3 pr-2">
                <span className="text-xs font-medium text-[#18181B]">{user.fullName}</span>
                <RoleBadge role={user.role} />
              </div>
              <button
                type="button"
                onClick={logout}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E7E5E4] bg-white px-3 py-1.5 text-xs font-medium text-[#18181B] transition-colors hover:bg-[#F5F5F4]"
              >
                <LogOut className="h-3.5 w-3.5 text-[#57534E]" strokeWidth={1.5} />
                <span className="hidden sm:inline">Sign Out</span>
              </button>
            </div>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">{children}</main>
    </div>
  )
}
