import { useEffect } from 'react'
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { useTranslation } from 'react-i18next'
import { listWorkspaces } from '@/db/repositories'
import { useAppStore } from '@/store/appStore'
import { Layout } from '@/components/Layout'
import { OnboardingPage } from '@/pages/OnboardingPage'
import { DashboardPage } from '@/pages/DashboardPage'
import { QualificationPage } from '@/pages/QualificationPage'
import { FlowWizardPage } from '@/pages/FlowWizardPage'
import { FlowResultPage } from '@/pages/FlowResultPage'
import { ProductsPage } from '@/pages/ProductsPage'
import { RegisterPage } from '@/pages/RegisterPage'
import { ReportPage } from '@/pages/ReportPage'
import { SettingsPage } from '@/pages/SettingsPage'
import { AboutPage } from '@/pages/AboutPage'
import { QuickCheckPage } from '@/pages/QuickCheckPage'
import { GuidePage } from '@/pages/GuidePage'

export function App() {
  const { t } = useTranslation()
  const workspaces = useLiveQuery(() => listWorkspaces(), [], undefined)
  const currentWorkspaceId = useAppStore((state) => state.currentWorkspaceId)
  const setCurrentWorkspace = useAppStore((state) => state.setCurrentWorkspace)

  const current = workspaces?.find((workspace) => workspace.id === currentWorkspaceId)

  useEffect(() => {
    if (!workspaces) return
    if (workspaces.length === 0) return
    if (!current) setCurrentWorkspace(workspaces[0].id)
  }, [workspaces, current, setCurrentWorkspace])

  if (workspaces === undefined) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-slate-500" role="status">
        {t('common.loading')}
      </div>
    )
  }

  /* Without a workspace, the quick check and the guide stay open; the other screens ask for one. */
  const gate = (page: JSX.Element) => (current ? page : <OnboardingPage embedded />)

  return (
    <HashRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Navigate to="/quick" replace />} />
          <Route path="/quick" element={<QuickCheckPage />} />
          <Route path="/guide" element={<GuidePage />} />
          <Route path="/dashboard" element={gate(<DashboardPage />)} />
          <Route path="/qualification" element={gate(<QualificationPage />)} />
          <Route path="/qualification/new" element={gate(<FlowWizardPage />)} />
          <Route path="/qualification/:flowId/edit" element={gate(<FlowWizardPage />)} />
          <Route path="/qualification/:flowId" element={gate(<FlowResultPage />)} />
          <Route path="/products" element={gate(<ProductsPage />)} />
          <Route path="/register" element={gate(<RegisterPage />)} />
          <Route path="/report" element={gate(<ReportPage />)} />
          <Route path="/settings" element={gate(<SettingsPage />)} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="*" element={<Navigate to="/quick" replace />} />
        </Route>
      </Routes>
    </HashRouter>
  )
}
