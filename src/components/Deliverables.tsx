import { useTranslation } from 'react-i18next'
import { legalData } from '@/data'

/** Documents and data to produce or prepare, grouped by obligation, with the article that requires them. */
export function DeliverablesList({ ids }: { ids: string[] }) {
  const { t, i18n } = useTranslation()
  const lang = i18n.language.startsWith('en') ? 'en' : 'fr'
  const groups = legalData.obligations.filter((o) => ids.includes(o.id) && o.deliverables.length > 0)
  if (groups.length === 0) return <p className="text-sm text-slate-600">{t('common.none')}</p>
  return (
    <ul className="space-y-4" data-testid="deliverables">
      {groups.map((obligation) => (
        <li key={obligation.id}>
          <p className="text-sm font-semibold text-slate-900">
            {obligation.label[lang]}
            <span className="ml-2 text-xs font-normal text-slate-600">{obligation.legalRef.label}</span>
          </p>
          <ul className="mt-1.5 space-y-1.5">
            {obligation.deliverables.map((item) => (
              <li key={item.fr} className="flex items-start gap-2 text-sm text-slate-700">
                <span
                  aria-hidden="true"
                  className="mt-1 h-3.5 w-3.5 shrink-0 rounded border border-slate-400 bg-white"
                />
                <span>{item[lang]}</span>
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  )
}
