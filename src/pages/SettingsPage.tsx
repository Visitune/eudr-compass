import { useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { dataHealth, legalData } from '@/data'
import { useWorkspaceData } from '@/hooks/useWorkspaceData'
import { useAppStore } from '@/store/appStore'
import {
  createWorkspace,
  deleteWorkspace,
  exportWorkspaceBundle,
  importWorkspaceBundle,
  listWorkspaces,
  updateWorkspace,
} from '@/db/repositories'
import { useLiveQuery } from 'dexie-react-hooks'
import { downloadJson } from '@/utils/download'
import { formatDate } from '@/utils/format'
import { changeLanguage } from '@/i18n'
import { EntityForm } from '@/components/EntityForm'
import {
  Alert,
  Badge,
  Button,
  Card,
  Field,
  Input,
  PageHeader,
  Table,
} from '@/components/ui'

export function SettingsPage() {
  const { t, i18n } = useTranslation()
  const workspaceId = useAppStore((s) => s.currentWorkspaceId)
  const setCurrentWorkspace = useAppStore((s) => s.setCurrentWorkspace)
  const workspaces = useLiveQuery(() => listWorkspaces(), [], [])
  const { workspace, entities } = useWorkspaceData(workspaceId)
  const health = useMemo(() => dataHealth(), [])
  const [newName, setNewName] = useState('')
  const [clientName, setClientName] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [editing, setEditing] = useState(false)
  const importRef = useRef<HTMLInputElement>(null)

  const entity = entities[0]

  async function create(event: React.FormEvent) {
    event.preventDefault()
    if (!newName.trim()) {
      setError(t('common.requiredField'))
      return
    }
    const created = await createWorkspace(newName.trim(), clientName.trim() || undefined)
    setCurrentWorkspace(created.id)
    setNewName('')
    setClientName('')
    setError('')
    setMessage(t('common.saved'))
  }

  async function renameWorkspace() {
    if (!workspaceId) return
    const name = window.prompt(t('workspace.name'), workspace?.name ?? '')
    if (!name?.trim()) return
    await updateWorkspace(workspaceId, { name: name.trim() })
    setMessage(t('common.saved'))
  }

  async function removeWorkspace() {
    if (!workspaceId) return
    if (!window.confirm(t('workspace.deleteConfirm'))) return
    await deleteWorkspace(workspaceId)
    const remaining = (await listWorkspaces()).filter((item) => item.id !== workspaceId)
    if (remaining[0]) setCurrentWorkspace(remaining[0].id)
    setMessage(t('common.deleted'))
  }

  async function exportWorkspace() {
    if (!workspaceId) return
    const bundle = await exportWorkspaceBundle(workspaceId, t('app.disclaimer'))
    downloadJson(`eudr-compass-${workspaceId}.json`, bundle)
  }

  async function importWorkspace(file: File) {
    try {
      const raw = JSON.parse(await file.text()) as unknown
      const imported = await importWorkspaceBundle(raw)
      setCurrentWorkspace(imported.id)
      setMessage(t('workspace.importSuccess'))
      setError('')
    } catch (caught) {
      const key = caught instanceof Error ? caught.message : 'UNKNOWN'
      const known = ['WORKSPACE_NOT_FOUND', 'AUDIT_CHAIN_BROKEN'].includes(key)
      setError(t('workspace.importError', { message: known ? t(`errors.${key}`) : key }))
    } finally {
      if (importRef.current) importRef.current.value = ''
    }
  }

  return (
    <div>
      <PageHeader title={t('settings.title')} />

      {message ? (
        <Alert tone="green" className="mb-4">
          {message}
        </Alert>
      ) : null}
      {error ? (
        <Alert tone="red" className="mb-4">
          {error}
        </Alert>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="mb-2 text-lg font-semibold text-slate-900">{t('settings.workspaces')}</h2>
          <ul className="mb-4 divide-y divide-slate-100">
            {workspaces.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <div>
                  <p className="text-sm font-medium text-slate-900">{item.name}</p>
                  <p className="text-xs text-slate-500">
                    {t('workspace.created', { date: formatDate(item.createdAt, i18n.language) })}
                  </p>
                </div>
                <Button
                  className="px-2 py-1"
                  variant={item.id === workspaceId ? 'primary' : 'ghost'}
                  onClick={() => setCurrentWorkspace(item.id)}
                >
                  {item.id === workspaceId ? t('workspace.current') : t('common.select')}
                </Button>
              </li>
            ))}
          </ul>

          <form className="space-y-3" onSubmit={create}>
            <Field label={t('workspace.name')} htmlFor="new-workspace" required>
              <Input
                id="new-workspace"
                value={newName}
                onChange={(event) => {
                  setNewName(event.target.value)
                  setError('')
                }}
              />
            </Field>
            <Field label={t('workspace.client')} htmlFor="new-client">
              <Input
                id="new-client"
                value={clientName}
                onChange={(event) => setClientName(event.target.value)}
              />
            </Field>
            <Button type="submit" variant="primary">
              {t('workspace.create')}
            </Button>
          </form>

          <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-200 pt-3">
            <Button onClick={renameWorkspace} disabled={!workspaceId}>
              {t('workspace.rename')}
            </Button>
            <Button onClick={exportWorkspace} disabled={!workspaceId}>
              {t('workspace.export')}
            </Button>
            <Button onClick={() => importRef.current?.click()}>{t('workspace.import')}</Button>
            <Button variant="danger" onClick={removeWorkspace} disabled={!workspaceId}>
              {t('settings.deleteWorkspace')}
            </Button>
          </div>
          <input
            ref={importRef}
            type="file"
            accept="application/json,.json"
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0]
              if (file) void importWorkspace(file)
            }}
          />

          <Alert tone="blue" className="mt-4">
            {t('settings.storageText')}
          </Alert>
        </Card>

        <Card>
          <h2 className="mb-2 text-lg font-semibold text-slate-900">{t('settings.entity')}</h2>
          {entity ? (
            <p className="mb-3 text-sm text-slate-600">
              {entity.legalName} · {t(`entity.${entity.size}`)}
            </p>
          ) : (
            <p className="mb-3 text-sm text-slate-600">{t('entity.notSet')}</p>
          )}
          <Button className="mb-4" onClick={() => setEditing((value) => !value)}>
            {entity ? t('entity.edit') : t('qualifier.emptyEntityCta')}
          </Button>
          {workspaceId && (editing || !entity) ? (
            <EntityForm
              key={entity?.id ?? 'new'}
              workspaceId={workspaceId}
              entity={entity}
              onSaved={() => {
                setEditing(false)
                setMessage(t('entity.saved'))
              }}
            />
          ) : null}
        </Card>
      </div>

      <Card className="mt-4">
        <h2 className="mb-1 text-lg font-semibold text-slate-900">{t('settings.dataTitle')}</h2>
        <p className="mb-3 text-sm text-slate-600">{t('settings.dataIntro')}</p>
        <Table
          caption={t('settings.dataTitle')}
          head={[t('about.dataTitle'), t('common.status'), t('settings.todo')]}
        >
          {health.items.map((item) => (
            <tr key={item.id}>
              <td className="px-4 py-2 text-sm text-slate-900">{item.label}</td>
              <td className="px-4 py-2">
                {item.verified ? (
                  <Badge tone="green">{t('settings.verified')}</Badge>
                ) : (
                  <Badge tone="amber">{t('settings.unverified')}</Badge>
                )}
              </td>
              <td className="px-4 py-2 text-xs text-slate-600">{item.todo ?? '—'}</td>
            </tr>
          ))}
        </Table>
        <p className="mt-3 text-xs text-slate-500">
          {t('footer.rules', {
            date: formatDate(legalData.rules.effectiveFrom, i18n.language),
            version: legalData.rules.version,
          })}
        </p>
      </Card>

      <Card className="mt-4">
        <h2 className="mb-2 text-lg font-semibold text-slate-900">{t('settings.sources')}</h2>
        <ul className="space-y-2 text-sm">
          {health.sources.map((source) => (
            <li key={source.id} className="flex flex-wrap items-baseline gap-2">
              <span className="font-medium text-slate-900">{source.id}</span>
              <a
                className="text-brand-700 underline"
                href={source.url}
                target="_blank"
                rel="noreferrer noopener"
              >
                {source.title}
              </a>
              {source.verified ? (
                <Badge tone="green">{t('settings.verified')}</Badge>
              ) : (
                <Badge tone="amber">{t('settings.unverified')}</Badge>
              )}
            </li>
          ))}
        </ul>
      </Card>

      <Card className="mt-4">
        <h2 className="mb-2 text-lg font-semibold text-slate-900">{t('settings.language')}</h2>
        <div className="flex gap-2">
          <Button
            variant={i18n.language.startsWith('fr') ? 'primary' : 'secondary'}
            onClick={() => changeLanguage('fr')}
          >
            {t('common.french')}
          </Button>
          <Button
            variant={i18n.language.startsWith('en') ? 'primary' : 'secondary'}
            onClick={() => changeLanguage('en')}
          >
            {t('common.english')}
          </Button>
        </div>
      </Card>

      <p className="mt-6 text-xs text-slate-500">{t('app.disclaimer')}</p>
    </div>
  )
}
