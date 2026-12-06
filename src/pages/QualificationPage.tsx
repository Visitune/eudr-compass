import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { legalData } from '@/data'
import { qualify } from '@/engine/qualify'
import { useWorkspaceData } from '@/hooks/useWorkspaceData'
import { useAppStore } from '@/store/appStore'
import { deleteFlow } from '@/db/repositories'
import { formatDate } from '@/utils/format'
import type { Flow } from '@/domain/types'
import { EntityForm } from '@/components/EntityForm'
import { RoleBadge } from '@/components/Badges'
import {
  Alert,
  Button,
  Card,
  EmptyState,
  PageHeader,
  Table,
} from '@/components/ui'

export function QualificationPage() {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const workspaceId = useAppStore((s) => s.currentWorkspaceId)
  const { entities, flows, products } = useWorkspaceData(workspaceId)
  const [editEntity, setEditEntity] = useState(false)
  const entity = entities[0]

  if (!workspaceId) return null

  function flowLabel(flow: Flow): string {
    if (flow.label) return flow.label
    const commodity = t(`commodity.${flow.commodity}`)
    const origins = flow.originCountries.length > 0 ? ` — ${flow.originCountries.join(', ')}` : ''
    return `${t(`activity.${flow.activity}`)} · ${commodity}${origins}`
  }

  async function removeFlow(flow: Flow) {
    if (!window.confirm(t('qualifier.deleteConfirm'))) return
    await deleteFlow(flow.id, flow.workspaceId)
  }

  return (
    <div>
      <PageHeader
        title={t('qualifier.title')}
        subtitle={t('qualifier.intro')}
        actions={
          <Button
            variant="primary"
            onClick={() => navigate('/qualification/new')}
            disabled={!entity}
            title={!entity ? t('qualifier.entityMissing') : undefined}
          >
            {t('qualifier.newFlow')}
          </Button>
        }
      />

      {!entity ? (
        <Alert tone="amber" className="mb-6">
          {t('entity.missing')} {t('qualifier.entityMissing')}
        </Alert>
      ) : null}

      <Card className="mb-6">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">{t('entity.title')}</h2>
            {entity ? (
              <p className="mt-1 text-sm text-slate-600">
                <span className="font-medium text-slate-900">{entity.legalName}</span> ·{' '}
                {t(`entity.${entity.size}`)} ·{' '}
                {entity.establishment === 'eu' ? t('entity.eu') : t('entity.nonEu')}
                {entity.country ? ` · ${entity.country}` : ''}
              </p>
            ) : (
              <p className="mt-1 text-sm text-slate-600">{t('entity.notSet')}</p>
            )}
          </div>
          <Button variant="secondary" onClick={() => setEditEntity((value) => !value)}>
            {entity ? t('entity.edit') : t('qualifier.emptyEntityCta')}
          </Button>
        </div>
        {editEntity || !entity ? (
          <EntityForm
            key={entity?.id ?? 'new'}
            workspaceId={workspaceId}
            entity={entity}
            onSaved={() => setEditEntity(false)}
          />
        ) : null}
      </Card>

      <h2 className="mb-3 text-lg font-semibold text-slate-900">{t('qualifier.flows')}</h2>

      {flows.length === 0 ? (
        <EmptyState title={t('qualifier.noFlows')}>
          {entity ? (
            <Button variant="primary" onClick={() => navigate('/qualification/new')}>
              {t('qualifier.newFlow')}
            </Button>
          ) : null}
        </EmptyState>
      ) : (
        <Table
          caption={t('qualifier.flows')}
          head={[
            t('qualifier.tableLabel'),
            t('qualifier.activity'),
            t('qualifier.commodity'),
            t('qualifier.role'),
            t('qualifier.date'),
            t('common.actions'),
          ]}
        >
          {flows.map((flow) => {
            const result = entity ? qualify(entity, flow, legalData, { products }) : null
            return (
              <tr key={flow.id} className="align-top">
                <td className="px-4 py-3">
                  <p className="font-medium text-slate-900">{flowLabel(flow)}</p>
                  <p className="text-xs text-slate-500">{flow.originCountries.join(', ') || '—'}</p>
                </td>
                <td className="px-4 py-3 text-slate-600">{t(`activity.${flow.activity}`)}</td>
                <td className="px-4 py-3 text-slate-600">{t(`commodity.${flow.commodity}`)}</td>
                <td className="px-4 py-3">{result ? <RoleBadge role={result.role} /> : '—'}</td>
                <td className="px-4 py-3 text-slate-700">
                  {result ? formatDate(result.applicationDate, i18n.language) : '—'}
                </td>
                <td className="px-4 py-3">
                  <div className="flex gap-2">
                    <Button
                      variant="ghost"
                      className="px-2 py-1"
                      onClick={() => navigate(`/qualification/${flow.id}`)}
                    >
                      {t('qualifier.view')}
                    </Button>
                    <Button
                      variant="ghost"
                      className="px-2 py-1"
                      onClick={() => navigate(`/qualification/${flow.id}/edit`)}
                    >
                      {t('common.edit')}
                    </Button>
                    <Button
                      variant="ghost"
                      className="px-2 py-1 text-red-700"
                      onClick={() => removeFlow(flow)}
                    >
                      {t('common.delete')}
                    </Button>
                  </div>
                </td>
              </tr>
            )
          })}
        </Table>
      )}
    </div>
  )
}
