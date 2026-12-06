import { useTranslation } from 'react-i18next'
import { Select } from './ui'
import type { Tri } from '@/domain/types'

export function TriSelect({
  id,
  value,
  onChange,
  includeUnknown = true,
}: {
  id?: string
  value: Tri
  onChange: (value: Tri) => void
  includeUnknown?: boolean
}) {
  const { t } = useTranslation()
  return (
    <Select id={id} value={value} onChange={(event) => onChange(event.target.value as Tri)}>
      <option value="yes">{t('common.yes')}</option>
      <option value="no">{t('common.no')}</option>
      {includeUnknown ? <option value="unknown">{t('common.unknown')}</option> : null}
    </Select>
  )
}
