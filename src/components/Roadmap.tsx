import { useTranslation } from 'react-i18next'
import { legalData } from '@/data'
import { citationsFor } from '@/engine/citations'
import { buildTimeline, verdictOf } from '@/engine/timeline'
import type { QualificationResult } from '@/domain/types'
import { formatDate, formatDateTime } from '@/utils/format'

export interface RoadmapProfile {
  establishment: 'eu' | 'non_eu'
  country: string
  size: string
  isNaturalPerson: string
  activity: string
  commodity: string
  kind: string
  productLabel: string
  cn: string
  origin: string
}

/** Print-only summary sheet ("feuille de route"): hidden on screen, shown when printing or saving as PDF. */
export function Roadmap({ result, profile }: { result: QualificationResult; profile: RoadmapProfile }) {
  const { t, i18n } = useTranslation()
  const lang = i18n.language.startsWith('en') ? 'en' : 'fr'
  const verdict = verdictOf(result)
  const timeline = buildTimeline(result, legalData.dates)
  const obligations = legalData.obligations.filter((o) => result.obligations.includes(o.id))
  const withItems = obligations.filter((o) => o.deliverables.length > 0)
  const { citations } = citationsFor(result, legalData)
  const none = '—'

  const rows: [string, string][] = [
    [t('entity.establishment'), `${t(profile.establishment === 'eu' ? 'entity.eu' : 'entity.nonEu')} (${profile.country.toUpperCase() || none})`],
    [t('entity.size'), t(`entity.${profile.size}`)],
    [t('entity.naturalPerson'), profile.isNaturalPerson === 'yes' ? t('common.yes') : t('common.no')],
    [t('qualifier.activity'), t(`activity.${profile.activity}`)],
    [t('qualifier.commodity'), t(`commodity.${profile.commodity}`)],
    [t('quick.kind.label'), t(`quick.kind.${profile.kind}`)],
    [t('quick.productLabel'), profile.productLabel || none],
    [t('quick.cn'), profile.cn || none],
    [t('quick.origin'), profile.origin || none],
  ]

  return (
    <article className="hidden text-[11pt] leading-snug text-black print:block" data-testid="roadmap">
      <header className="mb-4 border-b-2 border-black pb-2">
        <h1 className="text-2xl font-bold">{t('roadmap.title')}</h1>
        <p className="text-sm">
          {t('app.name')} · {t('roadmap.generated', { date: formatDateTime(new Date().toISOString(), i18n.language) })} ·{' '}
          {t('report.rulesVersion')} {result.rulePackVersion}
        </p>
        <p className="mt-1 text-sm font-semibold">{t('app.disclaimer')}</p>
      </header>

      <section className="mb-4 break-inside-avoid">
        <h2 className="mb-1 text-lg font-bold">{t('roadmap.profile')}</h2>
        <table className="w-full border-collapse text-sm">
          <tbody>
            {rows.map(([label, value]) => (
              <tr key={label} className="border-b border-slate-400">
                <th scope="row" className="w-2/5 py-0.5 pr-2 text-left font-semibold">{label}</th>
                <td className="py-0.5">{value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="mb-4 break-inside-avoid">
        <h2 className="mb-1 text-lg font-bold">{t('roadmap.conclusion')}</h2>
        <p className="font-semibold">{t(`quick.verdict.${verdict}.title`)}</p>
        <p className="text-sm">{t(`quick.verdict.${verdict}.text`)}</p>
        <p className="mt-1 text-sm">
          {t('qualifier.role')} : <strong>{t(`role.${result.role}`)}</strong> — {t(`role.${result.role}_desc`)}
        </p>
        <p className="text-sm">
          {t('wizard.registerLabel')} : {result.mustRegisterInInformationSystem ? t('common.yes') : t('common.no')}
        </p>
      </section>

      {timeline.length > 0 ? (
        <section className="mb-4 break-inside-avoid">
          <h2 className="mb-1 text-lg font-bold">{t('quick.whenTitle')}</h2>
          <ul className="space-y-1 text-sm">
            {timeline.map((m) => (
              <li key={m.kind}>
                <strong className="tabular-nums">{formatDate(m.date, i18n.language)}</strong> — {t(`quick.milestone.${m.kind}.title`)}.{' '}
                {t(`quick.milestone.${m.kind}.text`)}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {withItems.length > 0 ? (
        <section className="mb-4">
          <h2 className="mb-1 text-lg font-bold">{t('quick.produceTitle')}</h2>
          <ul className="space-y-2 text-sm">
            {withItems.map((o) => (
              <li key={o.id} className="break-inside-avoid">
                <p className="font-semibold">
                  {o.label[lang]} <span className="font-normal">({o.legalRef.label})</span>
                </p>
                <ul className="mt-0.5 space-y-0.5">
                  {o.deliverables.map((d) => (
                    <li key={d.fr} className="flex gap-2">
                      <span aria-hidden="true" className="mt-0.5 h-3 w-3 shrink-0 border border-black" />
                      <span>{d[lang]}</span>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
          {result.role !== 'out_of_scope' ? (
            <p className="mt-2 text-sm">
              <strong>{t(`quick.kind.${profile.kind}`)}.</strong> {t(`quick.kind.${profile.kind}_note`)}
            </p>
          ) : null}
        </section>
      ) : null}

      {result.warnings.length > 0 ? (
        <section className="mb-4 break-inside-avoid">
          <h2 className="mb-1 text-lg font-bold">{t('wizard.warningsLabel')}</h2>
          <ul className="list-disc space-y-0.5 pl-5 text-sm">
            {result.warnings.map((w) => (
              <li key={w}>{t(`warnings.${w}`, { defaultValue: w })}</li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="mb-4">
        <h2 className="mb-1 text-lg font-bold">{t('roadmap.sources')}</h2>
        <ul className="space-y-0.5 text-xs">
          {citations.map((c) => (
            <li key={c.id}>
              {c.instrument} — {c.article[lang]}
              {c.verified ? '' : ` (${t('sources.unverified')})`} · {c.url}
            </li>
          ))}
        </ul>
        <p className="mt-2 text-xs">{t('roadmap.sourcesNote')}</p>
      </section>

      <footer className="border-t border-black pt-2 text-xs">{t('app.disclaimer')}</footer>
    </article>
  )
}
