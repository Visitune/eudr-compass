import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { useTranslation } from 'react-i18next'
import { db } from '@/db/db'
import { legalData } from '@/data'
import { qualify } from '@/engine/qualify'
import { saveDecision } from '@/db/repositories'
import { useWorkspaceData } from '@/hooks/useWorkspaceData'
import { useAppStore } from '@/store/appStore'
import { formatDate, formatDateTime } from '@/utils/format'
import { nowIso, uid } from '@/utils/id'
import { RoleBadge, StatusBadge } from '@/components/Badges'
import { LegalRefList, ObligationList, WarningList } from '@/components/Legal'
import { SourcesPanel } from '@/components/Sources'
import { Timeline } from '@/components/Timeline'
import { Alert, Button, Card, EmptyState, PageHeader } from '@/components/ui'

export function FlowResultPage() {
  const { flowId } = useParams<{ flowId: string }>()
  const navigate = useNavigate()
  const { t, i18n } = useTranslation()
  const workspaceId = useAppStore((s) => s.currentWorkspaceId)
  const { entities, products } = useWorkspaceData(workspaceId)
  const flow = useLiveQuery(() => (flowId ? db.flows.get(flowId) : undefined), [flowId])
  const [saved, setSaved] = useState(false)

  if (!flow) {
    return <EmptyState title={t('common.loading')} />
  }

  const entity = entities.find((item) => item.id === flow.entityId) ?? entities[0]
  if (!entity) {
    return (
      <Alert tone="amber">
        {t('entity.missing')}{' '}
        <Link className="font-semibold underline" to="/qualification">
          {t('qualifier.emptyEntityCta')}
        </Link>
      </Alert>
    )
  }

  const result = qualify(entity, flow, legalData, { products })

  async function save() {
    await saveDecision({
      id: uid('dec'),
      workspaceId: flow!.workspaceId,
      flowId: flow!.id,
      type: 'qualification',
      input: { flow, entity },
      result,
      rulePackVersion: result.rulePackVersion,
      createdAt: nowIso(),
    })
    setSaved(true)
  }

  return (
    <div>
      <div className="no-print">
        <PageHeader
          title={t('wizard.resultTitle')}
          subtitle={flow.label ?? `${t(`activity.${flow.activity}`)} · ${t(`commodity.${flow.commodity}`)}`}
          actions={
            <>
              <Button variant="secondary" onClick={() => navigate(`/qualification/${flow.id}/edit`)}>
                {t('common.edit')}
              </Button>
              <Button variant="secondary" onClick={() => window.print()}>
                {t('app.print')}
              </Button>
              <Button variant="primary" onClick={save}>
                {t('wizard.saveDecision')}
              </Button>
            </>
          }
        />
        {saved ? (
          <Alert tone="green" className="mb-4">
            {t('wizard.decisionSaved')}
          </Alert>
        ) : null}
      </div>

      {result.blocking ? (
        <Alert tone="red" title={t('wizard.blocking')} className="mb-4">
          <WarningList warnings={result.warnings.filter((w) => w === 'W_KNOWN_OPERATOR_NO_REF')} blocking />
        </Alert>
      ) : null}

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="grid gap-4 sm:grid-cols-3 xl:order-2 xl:grid-cols-1 xl:sticky xl:top-6">
        <Card>
          <p className="text-xs uppercase tracking-wide text-slate-500">{t('wizard.roleLabel')}</p>
          <div className="mt-1">
            <RoleBadge role={result.role} />
          </div>
          <p className="mt-2 text-xs text-slate-600">{t(`role.${result.role}_desc`)}</p>
        </Card>
        <Card>
          <p className="text-xs uppercase tracking-wide text-slate-500">{t('wizard.dateLabel')}</p>
          <p className="mt-1 text-lg font-semibold text-slate-900">
            {formatDate(result.applicationDate, i18n.language)}
          </p>
          <p className="mt-2 text-xs text-slate-600">
            {t('wizard.registerLabel')} : {result.mustRegisterInInformationSystem ? t('common.yes') : t('common.no')}
          </p>
        </Card>
        <Card>
          <p className="text-xs uppercase tracking-wide text-slate-500">{t('qualifier.commodity')}</p>
          <p className="mt-1 text-lg font-semibold text-slate-900">{t(`commodity.${flow.commodity}`)}</p>
          <p className="mt-2 text-xs text-slate-600">
            {flow.originCountries.join(', ') || '—'} · {t(`activity.${flow.activity}`)}
          </p>
        </Card>
      </div>

      <div className="min-w-0 space-y-4 xl:order-1">
      <Timeline result={result} />

      <Card>
        <h2 className="mb-2 text-lg font-semibold text-slate-900">{t('wizard.obligationsLabel')}</h2>
        <ObligationList ids={result.obligations} />
      </Card>

      {result.warnings.length > 0 ? (
        <Card>
          <h2 className="mb-2 text-lg font-semibold text-slate-900">{t('wizard.warningsLabel')}</h2>
          <WarningList warnings={result.warnings} blocking={result.blocking} />
        </Card>
      ) : null}

      <Card>
        <h2 className="mb-2 text-lg font-semibold text-slate-900">{t('wizard.refsLabel')}</h2>
        <LegalRefList refs={result.legalRefs} />
      </Card>

      <Card>
        <SourcesPanel result={result} products={products.filter((p) => flow.productIds.includes(p.id))} />
      </Card>

      <Card>
        <h2 className="mb-2 text-lg font-semibold text-slate-900">{t('wizard.trace')}</h2>
        <div className="flex flex-wrap gap-2">
          {result.decisionTrace.map((trace) => (
            <span
              key={trace.ruleId}
              className={`rounded px-2 py-1 text-xs font-mono ${
                trace.matched ? 'bg-brand-50 text-brand-800' : 'bg-slate-100 text-slate-500'
              }`}
            >
              {trace.ruleId} {trace.matched ? '✓' : '·'}
            </span>
          ))}
        </div>
        <p className="mt-3 text-xs text-slate-500">
          {t('report.rulesVersion')} : {result.rulePackVersion} · {formatDateTime(result.computedAt, i18n.language)}
        </p>
        <p className="mt-1 text-xs text-slate-500">
          {t('qualifier.origin')} : {flow.originCountries.join(', ') || '—'} · {t('qualifier.riskLabel')}{' '}
          {result.derived.originRisk}
        </p>
        {result.productStatus ? (
          <p className="mt-1 flex items-center gap-2 text-xs text-slate-500">
            {t('products.result')} : <StatusBadge status={result.productStatus} />
          </p>
        ) : null}
      </Card>

      <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
        {t('app.disclaimer')} {t('wizard.resultDisclaimer')}
      </div>
      </div>
      </div>

      <div className="no-print mt-6">
        <Link to="/qualification" className="text-sm font-semibold text-brand-700 underline">
          ← {t('wizard.backToFlows')}
        </Link>
      </div>
    </div>
  )
}
