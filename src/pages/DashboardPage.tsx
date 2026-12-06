import { useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { legalData, dataHealth } from '@/data'
import { qualify } from '@/engine/qualify'
import { useWorkspaceData } from '@/hooks/useWorkspaceData'
import { useAppStore } from '@/store/appStore'
import { exportWorkspaceBundle } from '@/db/repositories'
import { downloadJson } from '@/utils/download'
import { daysUntil, formatDate } from '@/utils/format'
import type { Flow, ProductStatus } from '@/domain/types'
import { RoleBadge, StatusBadge } from '@/components/Badges'
import {
  Alert,
  Button,
  Card,
  EmptyState,
  PageHeader,
  Stat,
  Table,
} from '@/components/ui'

export function DashboardPage() {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const workspaceId = useAppStore((s) => s.currentWorkspaceId)
  const lastBackupAt = useAppStore((s) => s.lastBackupAt)
  const markBackup = useAppStore((s) => s.markBackup)
  const { workspace, entities, flows, products, partners, lots, references } =
    useWorkspaceData(workspaceId)

  const health = useMemo(() => dataHealth(), [])
  const entity = entities[0]

  const statusCounts = useMemo(() => {
    const counts: Record<ProductStatus, number> = { in_scope: 0, out_of_scope: 0, to_verify: 0 }
    for (const product of products) {
      const status = product.classification?.status ?? 'to_verify'
      counts[status] += 1
    }
    return counts
  }, [products])

  const flowsWithResult = useMemo(
    () =>
      flows.map((flow) => ({
        flow,
        result: entity ? qualify(entity, flow, legalData, { products }) : null,
      })),
    [flows, entity, products],
  )

  const lotsWithoutReference = useMemo(() => {
    const referenced = new Set(references.map((reference) => reference.lotId))
    return lots.filter((lot) => !referenced.has(lot.id)).length
  }, [lots, references])

  const backupAgeDays = lastBackupAt
    ? Math.floor((Date.now() - new Date(lastBackupAt).getTime()) / 86_400_000)
    : null
  const backupFresh = backupAgeDays !== null && backupAgeDays <= 30
  const steps = [
    { id: 'entity', done: entities.length > 0, to: '/settings' },
    { id: 'flows', done: flows.length > 0, to: '/qualification/new' },
    { id: 'products', done: products.length > 0 && statusCounts.to_verify === 0, to: '/products' },
    { id: 'register', done: partners.length > 0, to: '/register' },
    { id: 'backup', done: backupFresh, to: '' },
  ] as const

  if (!workspaceId) return null

  const deadline = legalData.dates.default
  const days = daysUntil(deadline)
  const unverified = health.unverified.length
  const flowWarnings = flowsWithResult.filter(
    ({ result }) => result && (result.warnings.length > 0 || result.blocking),
  ).length

  async function exportBackup() {
    if (!workspaceId) return
    const bundle = await exportWorkspaceBundle(workspaceId, t('app.disclaimer'))
    downloadJson(`eudr-compass-${workspaceId}.json`, bundle)
    markBackup()
  }

  function flowLabel(flow: Flow): string {
    if (flow.label) return flow.label
    return `${t(`activity.${flow.activity}`)} · ${t(`commodity.${flow.commodity}`)}`
  }

  return (
    <div>
      <PageHeader
        title={t('dashboard.title')}
        subtitle={t('dashboard.intro')}
        actions={
          <>
            <Button onClick={exportBackup}>{t('workspace.exportAll')}</Button>
            <Button variant="primary" onClick={() => navigate('/report')}>
              {t('dashboard.viewReport')}
            </Button>
          </>
        }
      />

      {!backupFresh && (flows.length > 0 || products.length > 0) ? (
        <Alert tone="amber" className="mb-4">
          <p>{lastBackupAt ? t('dashboard.backupOld', { days: backupAgeDays }) : t('dashboard.backupNever')}</p>
          <Button className="mt-2" onClick={exportBackup}>
            {t('workspace.exportAll')}
          </Button>
        </Alert>
      ) : null}

      <div className="mb-4 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Card className="col-span-2 border-brand-200 bg-brand-50 lg:col-span-1">
          <p className="text-xs font-medium uppercase tracking-wide text-brand-800">
            {t('workspace.current')}
          </p>
          <p className="mt-1 text-lg font-semibold text-brand-900">{workspace?.name ?? '—'}</p>
          {workspace?.createdAt ? (
            <p className="mt-1 text-xs text-brand-800">
              {t('workspace.created', { date: formatDate(workspace.createdAt, i18n.language) })}
            </p>
          ) : null}
        </Card>
        <Stat
          label={t('dashboard.days', { date: formatDate(deadline, i18n.language) })}
          value={days >= 0 ? days : '—'}
          hint={
            days < 0
              ? t('dashboard.daysPast', { date: formatDate(deadline, i18n.language) })
              : formatDate(deadline, i18n.language)
          }
        />
        <Stat label={t('dashboard.flows')} value={flows.length} />
        <Stat label={t('dashboard.products')} value={products.length} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <h2 className="text-lg font-semibold text-slate-900">{t('dashboard.stepsTitle')}</h2>
          <p className="mb-3 mt-1 text-sm text-slate-600">{t('dashboard.stepsHelp')}</p>
          <ol className="space-y-2" data-testid="steps">
            {steps.map((step) => (
              <li key={step.id} className="flex items-center gap-3 text-sm">
                <span
                  aria-hidden="true"
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs font-bold ${step.done ? 'bg-brand-700 text-white' : 'border border-slate-400 text-transparent'}`}
                >
                  ✓
                </span>
                <span className="text-slate-800">{t(`dashboard.steps.${step.id}`)}</span>
                <span className="sr-only">{step.done ? t('dashboard.stepDone') : t('dashboard.stepTodo')}</span>
                {!step.done && step.id === 'backup' ? (
                  <button type="button" onClick={exportBackup} className="ml-auto text-sm font-semibold text-brand-800 underline">
                    {t('workspace.exportAll')}
                  </button>
                ) : null}
                {!step.done && step.id !== 'backup' ? (
                  <Link to={step.to} className="ml-auto text-sm font-semibold text-brand-800 underline">
                    {t('dashboard.stepGo')}
                  </Link>
                ) : null}
              </li>
            ))}
          </ol>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button onClick={() => navigate('/qualification')}>{t('dashboard.openQualification')}</Button>
            <Button onClick={() => navigate('/products')}>{t('dashboard.openProducts')}</Button>
            <Button onClick={() => navigate('/register')}>{t('dashboard.openRegister')}</Button>
          </div>
        </Card>

        <Card>
          <h2 className="mb-2 text-lg font-semibold text-slate-900">{t('dashboard.alerts')}</h2>
          <ul className="space-y-2 text-sm">
            <li className="flex items-start justify-between gap-2 rounded-lg bg-slate-50 p-2">
              <span className="text-slate-700">{t('dashboard.toVerify')}</span>
              <span className="font-semibold text-slate-900">{statusCounts.to_verify}</span>
            </li>
            <li className="flex items-start justify-between gap-2 rounded-lg bg-slate-50 p-2">
              <span className="text-slate-700">{t('dashboard.lotsWithoutRef')}</span>
              <span className="font-semibold text-slate-900">{lotsWithoutReference}</span>
            </li>
            <li className="flex items-start justify-between gap-2 rounded-lg bg-slate-50 p-2">
              <span className="text-slate-700">{t('dashboard.unverifiedData')}</span>
              <span className="font-semibold text-slate-900">{unverified}</span>
            </li>
            <li className="flex items-start justify-between gap-2 rounded-lg bg-slate-50 p-2">
              <span className="text-slate-700">{t('wizard.warningsLabel')}</span>
              <span className="font-semibold text-slate-900">{flowWarnings}</span>
            </li>
          </ul>
          {unverified > 0 ? (
            <Alert tone="amber" className="mt-3">
              {t('warnings.W_RULES_UNVERIFIED')}{' '}
              <Link to="/settings" className="font-semibold underline">
                {t('settings.dataTitle')}
              </Link>
            </Alert>
          ) : null}
        </Card>
      </div>

      <div className="mt-6 grid grid-cols-3 gap-3 sm:gap-4">
        <Stat label={t('status.in_scope')} value={statusCounts.in_scope} />
        <Stat label={t('status.out_of_scope')} value={statusCounts.out_of_scope} />
        <Stat label={t('status.to_verify')} value={statusCounts.to_verify} />
      </div>

      <div className="mt-6">
        <h2 className="mb-3 text-lg font-semibold text-slate-900">{t('dashboard.flowTable')}</h2>
        {flows.length === 0 ? (
          <EmptyState title={t('dashboard.noFlows')}>
            <Button variant="primary" className="mt-3" onClick={() => navigate('/qualification/new')}>
              {t('dashboard.openQualification')}
            </Button>
          </EmptyState>
        ) : (
          <Table
            caption={t('dashboard.flowTable')}
            head={[
              t('qualifier.tableLabel'),
              t('qualifier.role'),
              t('qualifier.date'),
              t('common.status'),
              t('wizard.warningsLabel'),
              '',
            ]}
          >
            {flowsWithResult.map(({ flow, result }) => (
              <tr key={flow.id} className="align-top">
                <td className="px-4 py-3">
                  <Link to={`/qualification/${flow.id}`} className="font-medium text-brand-800 underline">
                    {flowLabel(flow)}
                  </Link>
                  <p className="text-xs text-slate-500">{flow.originCountries.join(', ') || '—'}</p>
                </td>
                <td className="px-4 py-3">{result ? <RoleBadge role={result.role} /> : '—'}</td>
                <td className="px-4 py-3 text-slate-700">
                  {result ? formatDate(result.applicationDate, i18n.language) : '—'}
                </td>
                <td className="px-4 py-3">
                  {result?.productStatus ? <StatusBadge status={result.productStatus} /> : '—'}
                </td>
                <td className="px-4 py-3 text-sm text-slate-600">{result ? result.warnings.length : '—'}</td>
                <td className="px-4 py-3 text-right">
                  <Link to={`/qualification/${flow.id}`} className="text-sm text-brand-700 underline">
                    {t('qualifier.view')}
                  </Link>
                </td>
              </tr>
            ))}
          </Table>
        )}
      </div>

      <p className="mt-6 text-xs text-slate-500">{t('app.disclaimer')}</p>
    </div>
  )
}
