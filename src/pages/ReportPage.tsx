import { useTranslation } from 'react-i18next'
import { legalData } from '@/data'
import { qualify } from '@/engine/qualify'
import { useWorkspaceData } from '@/hooks/useWorkspaceData'
import { useAppStore } from '@/store/appStore'
import { formatDate, formatDateTime } from '@/utils/format'
import { LegalRefList, ObligationList, WarningList } from '@/components/Legal'
import { SourcesPanel } from '@/components/Sources'
import { RoleBadge, StatusBadge } from '@/components/Badges'
import { Alert, Button, Card, EmptyState, PageHeader } from '@/components/ui'

export function ReportPage() {
  const { t, i18n } = useTranslation()
  const workspaceId = useAppStore((s) => s.currentWorkspaceId)
  const { workspace, entities, flows, products } = useWorkspaceData(workspaceId)

  if (!workspaceId) return null

  const entity = entities[0]
  const generatedAt = new Date().toISOString()

  if (!entity || flows.length === 0) {
    return (
      <div>
        <PageHeader title={t('report.title')} />
        <EmptyState title={t('report.noData')} />
      </div>
    )
  }

  const results = flows.map((flow) => ({
    flow,
    result: qualify(entity, flow, legalData, { products }),
  }))

  return (
    <div>
      <div className="no-print">
        <PageHeader
          title={t('report.title')}
          subtitle={t('report.printHint')}
          actions={
            <Button variant="primary" onClick={() => window.print()}>
              {t('app.print')}
            </Button>
          }
        />
      </div>

      <div className="mb-4 rounded-lg border border-slate-300 bg-white p-4 text-sm print-break">
        <h2 className="text-lg font-semibold text-slate-900">{workspace?.name}</h2>
        <p className="mt-1 text-slate-700">
          {t('report.generatedAt', { date: formatDateTime(generatedAt, i18n.language) })}
        </p>
        <p className="mt-1 text-slate-700">
          {t('report.rulesVersion')} : {legalData.rules.version} ·{' '}
          {formatDate(legalData.rules.effectiveFrom, i18n.language)}
        </p>
      </div>

      <Card className="mb-4 print-break">
        <h2 className="mb-2 text-lg font-semibold text-slate-900">{t('report.entity')}</h2>
        <dl className="grid gap-2 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs uppercase text-slate-500">{t('entity.name')}</dt>
            <dd className="font-medium text-slate-900">{entity.legalName}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase text-slate-500">{t('entity.establishment')}</dt>
            <dd className="font-medium text-slate-900">
              {entity.establishment === 'eu' ? t('entity.eu') : t('entity.nonEu')}
            </dd>
          </div>
          <div>
            <dt className="text-xs uppercase text-slate-500">{t('entity.size')}</dt>
            <dd className="font-medium text-slate-900">{t(`entity.${entity.size}`)}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase text-slate-500">{t('entity.country')}</dt>
            <dd className="font-medium text-slate-900">{entity.country || '—'}</dd>
          </div>
        </dl>
      </Card>

      {results.map(({ flow, result }, index) => (
        <Card key={flow.id} className="mb-4 print-break">
          <div className="mb-3 flex flex-wrap items-start justify-between gap-2 border-b border-slate-200 pb-2">
            <h2 className="text-lg font-semibold text-slate-900">
              {index + 1}. {flow.label ?? `${t(`activity.${flow.activity}`)} · ${t(`commodity.${flow.commodity}`)}`}
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <RoleBadge role={result.role} />
              {result.productStatus ? <StatusBadge status={result.productStatus} /> : null}
            </div>
          </div>

          <dl className="mb-3 grid gap-2 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-xs uppercase text-slate-500">{t('report.date')}</dt>
              <dd className="font-medium text-slate-900">
                {formatDate(result.applicationDate, i18n.language)}
              </dd>
            </div>
            <div>
              <dt className="text-xs uppercase text-slate-500">{t('report.role')}</dt>
              <dd className="font-medium text-slate-900">{t(`role.${result.role}`)}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase text-slate-500">{t('report.register')}</dt>
              <dd className="font-medium text-slate-900">
                {result.mustRegisterInInformationSystem ? t('common.yes') : t('common.no')}
              </dd>
            </div>
          </dl>

          <h3 className="mb-1 text-sm font-semibold text-slate-900">{t('report.obligations')}</h3>
          <ObligationList ids={result.obligations} />

          {result.warnings.length > 0 ? (
            <div className="mt-3">
              <h3 className="mb-1 text-sm font-semibold text-slate-900">{t('report.warnings')}</h3>
              <WarningList warnings={result.warnings} blocking={result.blocking} />
            </div>
          ) : null}

          <div className="mt-3">
            <h3 className="mb-1 text-sm font-semibold text-slate-900">{t('report.legalRefs')}</h3>
            <LegalRefList refs={result.legalRefs} />
          </div>

          <div className="mt-4">
            <SourcesPanel result={result} products={products.filter((p) => flow.productIds.includes(p.id))} />
          </div>
        </Card>
      ))}

      <Alert tone="amber" className="mt-4 print-break">
        {t('report.disclaimer')}
      </Alert>
    </div>
  )
}
