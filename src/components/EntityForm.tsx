import { CountrySelect } from '@/components/CountrySelect'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { saveEntity } from '@/db/repositories'
import { uid } from '@/utils/id'
import type { Entity, Size, Tri } from '@/domain/types'
import { Alert, Button, Field, Input, Select } from './ui'
import { TriSelect } from './TriSelect'

const sizes: Size[] = ['micro', 'small', 'medium', 'large']

export function EntityForm({
  workspaceId,
  entity,
  onSaved,
}: {
  workspaceId: string
  entity?: Entity
  onSaved?: () => void
}) {
  const { t } = useTranslation()
  const [form, setForm] = useState<Entity>(
    entity ?? {
      id: uid('ent'),
      workspaceId,
      legalName: '',
      establishment: 'eu',
      size: 'small',
      country: '',
      isNaturalPerson: false,
      establishedSmeBy31122024: 'unknown',
    },
  )
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState('')

  function update<K extends keyof Entity>(key: K, value: Entity[K]) {
    setForm((previous) => ({ ...previous, [key]: value }))
    setSaved(false)
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (!form.legalName.trim()) {
      setError(t('common.requiredField'))
      return
    }
    setError('')
    await saveEntity({ ...form, legalName: form.legalName.trim() })
    setSaved(true)
    onSaved?.()
  }

  return (
    <form className="space-y-4" onSubmit={submit}>
      <Field label={t('entity.name')} htmlFor="entity-name" required error={error}>
        <Input
          id="entity-name"
          value={form.legalName}
          onChange={(event) => update('legalName', event.target.value)}
          required
        />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t('entity.establishment')} htmlFor="entity-establishment">
          <Select
            id="entity-establishment"
            value={form.establishment}
            onChange={(event) =>
              update('establishment', event.target.value === 'non_eu' ? 'non_eu' : 'eu')
            }
          >
            <option value="eu">{t('entity.eu')}</option>
            <option value="non_eu">{t('entity.nonEu')}</option>
          </Select>
        </Field>

        <Field label={t('entity.size')} htmlFor="entity-size" help={t('entity.sizeHelp')}>
          <Select
            id="entity-size"
            value={form.size}
            onChange={(event) => update('size', event.target.value as Size)}
          >
            {sizes.map((size) => (
              <option key={size} value={size}>
                {t(`entity.${size}`)}
              </option>
            ))}
          </Select>
        </Field>
      </div>

      {form.establishment === 'non_eu' ? (
        <Field label={t('entity.hasRepresentative')} htmlFor="entity-representative" help={t('entity.hasRepresentativeHelp')}>
          <Select
            id="entity-representative"
            value={form.hasEuRepresentative ? 'yes' : 'no'}
            onChange={(event) => update('hasEuRepresentative', event.target.value === 'yes')}
          >
            <option value="yes">{t('common.yes')}</option>
            <option value="no">{t('common.no')}</option>
          </Select>
        </Field>
      ) : null}

      <Field label={t('entity.naturalPerson')} htmlFor="entity-natural" help={t('entity.naturalPersonHelp')}>
        <Select
          id="entity-natural"
          value={form.isNaturalPerson ? 'yes' : 'no'}
          onChange={(event) => update('isNaturalPerson', event.target.value === 'yes')}
        >
          <option value="no">{t('common.no')}</option>
          <option value="yes">{t('common.yes')}</option>
        </Select>
      </Field>

      <Field
        label={t('entity.established2024')}
        htmlFor="entity-established"
        help={t('entity.established2024Help')}
      >
        <TriSelect
          id="entity-established"
          value={form.establishedSmeBy31122024 ?? 'unknown'}
          onChange={(value: Tri) => update('establishedSmeBy31122024', value)}
        />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t('entity.country')} htmlFor="entity-country">
          <CountrySelect
            id="entity-country"
            value={form.country ? [form.country] : []}
            onChange={(value) => update('country', value[0] ?? '')}
          />
        </Field>
        <Field label={t('entity.eori')} htmlFor="entity-eori">
          <Input
            id="entity-eori"
            value={form.eori ?? ''}
            onChange={(event) => update('eori', event.target.value)}
          />
        </Field>
      </div>

      {form.establishment === 'non_eu' ? (
        <Alert tone="amber">{t('entity.hasRepresentativeHelp')}</Alert>
      ) : null}

      <div className="flex items-center gap-3">
        <Button type="submit" variant="primary">
          {t('entity.save')}
        </Button>
        {saved ? <span className="text-sm text-brand-700">{t('entity.saved')}</span> : null}
      </div>
    </form>
  )
}
