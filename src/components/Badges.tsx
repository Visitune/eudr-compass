import { useTranslation } from 'react-i18next'
import { Badge, type Tone } from './ui'
import type { ProductStatus, Role } from '@/domain/types'

const statusTone: Record<ProductStatus, Tone> = {
  in_scope: 'green',
  out_of_scope: 'slate',
  to_verify: 'amber',
}

export function StatusBadge({ status }: { status: ProductStatus }) {
  const { t } = useTranslation()
  return <Badge tone={statusTone[status]}>{t(`status.${status}`)}</Badge>
}

const roleTone: Record<Role, Tone> = {
  operator: 'blue',
  operator_simplified: 'green',
  downstream_operator: 'slate',
  trader: 'slate',
  out_of_scope: 'slate',
  to_verify: 'amber',
}

export function RoleBadge({ role }: { role: Role }) {
  const { t } = useTranslation()
  return <Badge tone={roleTone[role]}>{t(`role.${role}`)}</Badge>
}
