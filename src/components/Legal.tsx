import { useTranslation } from 'react-i18next'
import { legalData } from '@/data'
import type { LegalRef } from '@/domain/types'

export function ObligationList({ ids }: { ids: string[] }) {
  const { t, i18n } = useTranslation()
  const lang = i18n.language.startsWith('en') ? 'en' : 'fr'
  const obligations = legalData.obligations.filter((o) => ids.includes(o.id))
  if (obligations.length === 0) {
    return <p className="text-sm text-slate-600">{t('common.none')}</p>
  }
  return (
    <ul className="space-y-3">
      {obligations.map((obligation) => (
        <li key={obligation.id} className="rounded-lg border border-slate-200 bg-white p-3">
          <p className="text-sm font-semibold text-slate-900">{obligation.label[lang]}</p>
          <p className="mt-0.5 text-sm text-slate-600">{obligation.description[lang]}</p>
          <p className="mt-1 text-xs text-slate-500">
            {obligation.legalRef.label}
            {obligation.legalRef.verified ? null : ` · ${t('sources.unverified')}`}
          </p>
        </li>
      ))}
    </ul>
  )
}

export function WarningList({ warnings, blocking }: { warnings: string[]; blocking?: boolean }) {
  const { t } = useTranslation()
  if (warnings.length === 0) return null
  return (
    <ul className="space-y-2">
      {warnings.map((warning) => {
        const isBlocking = warning === 'W_KNOWN_OPERATOR_NO_REF'
        return (
          <li
            key={warning}
            className={`rounded-lg border px-3 py-2 text-sm ${
              isBlocking
                ? 'border-red-200 bg-red-50 text-red-900'
                : 'border-amber-200 bg-amber-50 text-amber-900'
            }`}
          >
            {isBlocking && blocking ? <strong className="mr-1">⛔</strong> : null}
            {t(`warnings.${warning}`, { defaultValue: warning })}
          </li>
        )
      })}
    </ul>
  )
}

export function LegalRefList({ refs }: { refs: LegalRef[] }) {
  const { t } = useTranslation()
  return (
    <ul className="space-y-1 text-sm">
      {refs.map((ref) => (
        <li key={ref.ref} className="flex flex-wrap items-baseline gap-2">
          <span className="text-slate-700">{ref.label}</span>
          {ref.verified ? (
            <span className="text-xs text-brand-700">✓ {t('sources.verified')}</span>
          ) : (
            <span className="text-xs text-amber-700">{t('sources.unverified')}</span>
          )}
        </li>
      ))}
    </ul>
  )
}
