import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { createWorkspace, importWorkspaceBundle } from '@/db/repositories'
import { useAppStore } from '@/store/appStore'
import { changeLanguage } from '@/i18n'
import { Alert, Button, Card, Field, Input } from '@/components/ui'

export function OnboardingPage({ embedded = false }: { embedded?: boolean }) {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const setCurrentWorkspace = useAppStore((s) => s.setCurrentWorkspace)
  const [name, setName] = useState('')
  const [clientName, setClientName] = useState('')
  const [error, setError] = useState('')
  const [importError, setImportError] = useState('')
  const importRef = useRef<HTMLInputElement>(null)

  async function importBackup(file: File) {
    try {
      const imported = await importWorkspaceBundle(JSON.parse(await file.text()) as unknown)
      setCurrentWorkspace(imported.id)
      navigate('/dashboard')
    } catch (caught) {
      const key = caught instanceof Error ? caught.message : 'UNKNOWN'
      const known = ['WORKSPACE_NOT_FOUND', 'AUDIT_CHAIN_BROKEN'].includes(key)
      setImportError(t('workspace.importError', { message: known ? t(`errors.${key}`) : key }))
    } finally {
      if (importRef.current) importRef.current.value = ''
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (!name.trim()) {
      setError(t('common.requiredField'))
      return
    }
    const workspace = await createWorkspace(name.trim(), clientName.trim() || undefined)
    setCurrentWorkspace(workspace.id)
    navigate('/dashboard')
  }

  return (
    <div className={embedded ? 'flex items-center justify-center px-4 py-10' : 'flex min-h-screen items-center justify-center bg-slate-100 px-4 py-10'}>
      <div className="w-full max-w-lg">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-brand-700 text-2xl font-bold text-white">
            E
          </div>
          <h1 className="text-2xl font-semibold text-slate-900">{t('onboarding.title')}</h1>
          <p className="mt-2 text-sm text-slate-600">{t('onboarding.text')}</p>
        </div>
        <Card>
          <form className="space-y-4" onSubmit={submit}>
            <Field label={t('workspace.name')} htmlFor="ws-name" required error={error}>
              <Input
                id="ws-name"
                value={name}
                onChange={(event) => {
                  setName(event.target.value)
                  setError('')
                }}
                autoFocus
                required
              />
            </Field>
            <Field label={t('workspace.client')} htmlFor="ws-client">
              <Input
                id="ws-client"
                value={clientName}
                onChange={(event) => setClientName(event.target.value)}
              />
            </Field>
            <Button type="submit" variant="primary" className="w-full">
              {t('onboarding.cta')}
            </Button>
          </form>
        </Card>
        <Card className="mt-4 space-y-2">
          <p className="text-sm font-semibold text-slate-900">{t('onboarding.importTitle')}</p>
          <p className="text-sm text-slate-600">{t('onboarding.importText')}</p>
          <input
            ref={importRef}
            id="ws-import"
            type="file"
            accept="application/json,.json"
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0]
              if (file) void importBackup(file)
            }}
          />
          <Button onClick={() => importRef.current?.click()}>{t('onboarding.importCta')}</Button>
          {importError ? (
            <p role="alert" className="text-sm font-medium text-red-700">
              {importError}
            </p>
          ) : null}
        </Card>
        <div className="mt-4 flex items-center justify-center gap-3 text-xs text-slate-500">
          <button type="button" className="underline" onClick={() => changeLanguage('fr')} aria-pressed={i18n.language.startsWith('fr')}>
            {t('common.french')}
          </button>
          <button type="button" className="underline" onClick={() => changeLanguage('en')} aria-pressed={i18n.language.startsWith('en')}>
            {t('common.english')}
          </button>
        </div>
        <Alert tone="blue" className="mt-4">
          {t('app.disclaimer')}
        </Alert>
      </div>
    </div>
  )
}
