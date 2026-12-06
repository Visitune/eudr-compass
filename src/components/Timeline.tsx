import { useTranslation } from 'react-i18next'
import { legalData } from '@/data'
import { buildTimeline } from '@/engine/timeline'
import type { QualificationResult } from '@/domain/types'
import { daysUntil, formatDate } from '@/utils/format'
import { Card, cx } from './ui'

export function Timeline({ result }: { result: QualificationResult }) {
  const { t, i18n } = useTranslation()
  const timeline = buildTimeline(result, legalData.dates)
  if (timeline.length === 0) return null
  return (
    <Card>
      <h2 className="mb-1 text-lg font-semibold text-slate-900">{t('quick.whenTitle')}</h2>
      <p className="mb-4 text-sm text-slate-600">{t('quick.whenHelp')}</p>
      <ol className="space-y-3">
        {timeline.map((milestone) => {
          const days = daysUntil(milestone.date)
          return (
            <li
              key={milestone.kind}
              className={cx(
                'grid gap-x-4 gap-y-1 rounded-lg border p-3 sm:grid-cols-[10rem_minmax(0,1fr)]',
                milestone.own ? 'border-brand-300 bg-brand-50' : 'border-slate-200 bg-white',
              )}
            >
              <div>
                <p className="text-base font-semibold tabular-nums text-slate-900">
                  {formatDate(milestone.date, i18n.language)}
                </p>
                <p className="text-xs text-slate-600">
                  {days >= 0 ? t('quick.inDays', { count: days }) : t('quick.passed')}
                </p>
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-900">{t(`quick.milestone.${milestone.kind}.title`)}</p>
                <p className="text-sm text-slate-700">{t(`quick.milestone.${milestone.kind}.text`)}</p>
              </div>
            </li>
          )
        })}
      </ol>
    </Card>
  )
}
