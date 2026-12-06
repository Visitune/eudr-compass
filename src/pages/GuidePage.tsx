import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { legalData } from '@/data'
import { formatDate } from '@/utils/format'
import { Card } from '@/components/ui'

const steps = [
  { id: 'quick', to: '/quick' },
  { id: 'entity', to: '/qualification' },
  { id: 'flow', to: '/qualification/new' },
  { id: 'products', to: '/products' },
  { id: 'result', to: '/qualification' },
  { id: 'register', to: '/register' },
  { id: 'report', to: '/report' },
] as const

const roles = ['operator', 'operator_simplified', 'downstream_operator', 'trader'] as const

/* HashRouter owns the URL hash: scroll programmatically instead of using #anchors. */
function jump(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

const tocLink = 'text-left text-slate-700 hover:text-brand-800 hover:underline'

export function GuidePage() {
  const { t, i18n } = useTranslation()
  const dates = legalData.dates
  const lang = i18n.language

  const keyDates = [
    { id: 'default', date: dates.default },
    { id: 'deferred', date: dates.deferred },
    { id: 'added', date: dates.addedProducts },
    { id: 'eutr', date: dates.eutrEnd },
  ] as const

  const extraToc = [
    { id: 'roles', label: t('guide.rolesTitle') },
    { id: 'dates', label: t('guide.datesTitle') },
    { id: 'limits', label: t('guide.limitsTitle') },
  ]

  return (
    <div>
      <header className="mb-6 max-w-3xl">
        <h1 className="text-xl font-semibold tracking-tight sm:text-2xl text-slate-900 text-balance">{t('guide.title')}</h1>
        <p className="mt-1 text-sm text-slate-600">{t('guide.intro')}</p>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="min-w-0 space-y-6">
          <Card>
            <h2 className="text-lg font-semibold text-slate-900">{t('guide.flowTitle')}</h2>
            <ol className="mt-4 space-y-5">
              {steps.map((step, index) => (
                <li key={step.id} id={`step-${step.id}`} className="grid grid-cols-[2rem_minmax(0,1fr)] gap-3">
                  <span
                    aria-hidden="true"
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-700 text-sm font-semibold text-white tabular-nums"
                  >
                    {index + 1}
                  </span>
                  <div>
                    <h3 className="text-base font-semibold text-slate-900">{t(`guide.steps.${step.id}.title`)}</h3>
                    <p className="mt-0.5 max-w-prose text-sm text-slate-700">{t(`guide.steps.${step.id}.text`)}</p>
                    <Link to={step.to} className="mt-1 inline-block text-sm font-semibold text-brand-800 underline">
                      {t(`guide.steps.${step.id}.cta`)}
                    </Link>
                  </div>
                </li>
              ))}
            </ol>
          </Card>

          <Card id="roles">
            <h2 className="text-lg font-semibold text-slate-900">{t('guide.rolesTitle')}</h2>
            <p className="mt-1 max-w-prose text-sm text-slate-600">{t('guide.rolesIntro')}</p>
            <dl className="mt-4 grid gap-3 md:grid-cols-2">
              {roles.map((role) => (
                <div key={role} className="rounded-lg border border-slate-200 p-3">
                  <dt className="text-sm font-semibold text-slate-900">{t(`role.${role}`)}</dt>
                  <dd className="mt-0.5 text-sm text-slate-700">{t(`role.${role}_desc`)}</dd>
                </div>
              ))}
            </dl>
          </Card>

          <Card id="dates">
            <h2 className="text-lg font-semibold text-slate-900">{t('guide.datesTitle')}</h2>
            <p className="mt-1 max-w-prose text-sm text-slate-600">{t('guide.datesIntro')}</p>
            <ul className="mt-4 divide-y divide-slate-200 rounded-lg border border-slate-200">
              {keyDates.map((item) => (
                <li key={item.id} className="grid gap-1 p-3 sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-4">
                  <span className="text-sm font-semibold tabular-nums text-slate-900">{formatDate(item.date, lang)}</span>
                  <span className="text-sm text-slate-700">{t(`guide.dates.${item.id}`)}</span>
                </li>
              ))}
            </ul>
          </Card>

          <Card id="limits" className="bg-slate-50 shadow-none">
            <h2 className="text-lg font-semibold text-slate-900">{t('guide.limitsTitle')}</h2>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-700">
              <li>{t('guide.limits1')}</li>
              <li>{t('guide.limits2')}</li>
              <li>{t('guide.limits3')}</li>
            </ul>
            <p className="mt-3 text-xs text-slate-600">{t('app.disclaimer')}</p>
          </Card>
        </div>

        <nav aria-label={t('guide.toc')} className="lg:sticky lg:top-6">
          <Card className="space-y-2">
            <p className="text-sm font-semibold text-slate-900">{t('guide.toc')}</p>
            <ul className="space-y-1 text-sm">
              {steps.map((step) => (
                <li key={step.id}>
                  <button type="button" onClick={() => jump(`step-${step.id}`)} className={tocLink}>
                    {t(`guide.steps.${step.id}.title`)}
                  </button>
                </li>
              ))}
              {extraToc.map((item) => (
                <li key={item.id}>
                  <button type="button" onClick={() => jump(item.id)} className={tocLink}>
                    {item.label}
                  </button>
                </li>
              ))}
            </ul>
          </Card>
        </nav>
      </div>
    </div>
  )
}
