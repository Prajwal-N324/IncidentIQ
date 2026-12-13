import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Toaster } from 'sonner'
import { WorkspaceLayout, type WorkspaceTab } from '@/components/WorkspaceLayout'
import { AuthProvider, useAuth } from '@/context/AuthContext'
import { AuthPage } from '@/pages/AuthPage'
import { IncidentsTab } from '@/pages/IncidentsTab'
import { OverviewTab } from '@/pages/OverviewTab'
import { RunbooksTab } from '@/pages/RunbooksTab'

function AuthenticatedWorkspace() {
  const { isAuthenticated } = useAuth()
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('overview')
  const [selectedIncidentId, setSelectedIncidentId] = useState<string | null>(null)
  const [createModalOpen, setCreateModalOpen] = useState(false)

  if (!isAuthenticated) {
    return <AuthPage />
  }

  function handleSelectIncidentFromOverview(incidentId: string) {
    setSelectedIncidentId(incidentId)
    setActiveTab('incidents')
  }

  function handleReportIncidentFromOverview() {
    setActiveTab('incidents')
    setCreateModalOpen(true)
  }

  return (
    <WorkspaceLayout activeTab={activeTab} onTabChange={setActiveTab}>
      <AnimatePresence mode="wait">
        <motion.div
          key={activeTab}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
        >
          {activeTab === 'overview' && (
            <OverviewTab
              onSelectIncident={handleSelectIncidentFromOverview}
              onReportIncident={handleReportIncidentFromOverview}
              onNavigateIncidents={() => setActiveTab('incidents')}
            />
          )}

          {activeTab === 'incidents' && (
            <IncidentsTab
              selectedIncidentId={selectedIncidentId}
              onSelectIncident={setSelectedIncidentId}
              createModalOpen={createModalOpen}
              onSetCreateModalOpen={setCreateModalOpen}
            />
          )}

          {activeTab === 'runbooks' && <RunbooksTab />}
        </motion.div>
      </AnimatePresence>
    </WorkspaceLayout>
  )
}

export function App() {
  return (
    <AuthProvider>
      <Toaster position="top-right" richColors />
      <AuthenticatedWorkspace />
    </AuthProvider>
  )
}

export default App
