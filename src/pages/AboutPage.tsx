import { useTranslation } from 'react-i18next'
import { legalData, dataHealth } from '@/data'
import { formatDate } from '@/utils/format'
import { Alert, Badge, Card, PageHeader } from '@/components/ui'

const VERSION = '0.1.0'

export function AboutPage() {
  const { t, i18n } = useTranslation()
  const health = dataHealth()

  return (
    <div>
      <PageHeader
        title={t('about.title')}
        subtitle={t('app.subtitle')}
        actions={<Badge tone="slate">{t('about.version', { version: VERSION })}</Badge>}
      />

      <Card className="mb-4">
        <h2 className="mb-1 text-lg font-semibold text-slate-900">{t('about.privacyTitle')}</h2>
        <p className="text-sm text-slate-700">{t('about.privacyText')}</p>
      </Card>

      <Card className="mb-4">
        <h2 className="mb-1 text-lg font-semibold text-slate-900">{t('about.limitsTitle')}</h2>
        <p className="text-sm text-slate-700">{t('about.limitsText')}</p>
      </Card>

      <Card className="mb-4">
        <h2 className="mb-1 text-lg font-semibold text-slate-900">{t('about.dataTitle')}</h2>
        <p className="mb-2 text-sm text-slate-700">{t('about.dataText')}</p>
        <p className="text-sm text-slate-700">
          {t('footer.rules', {
            date: formatDate(legalData.rules.effectiveFrom, i18n.language),
            version: legalData.rules.version,
          })}
        </p>
        <ul className="mt-3 space-y-1 text-sm">
          {health.items.map((item) => (
            <li key={item.id} className="flex items-center justify-between gap-2">
              <span className="text-slate-700">{item.label}</span>
              {item.verified ? (
                <Badge tone="green">{t('settings.verified')}</Badge>
              ) : (
                <Badge tone="amber">{t('settings.unverified')}</Badge>
              )}
            </li>
          ))}
        </ul>
      </Card>

      <Card className="mb-4">
        <h2 className="mb-2 text-lg font-semibold text-slate-900">{t('about.sourcesTitle')}</h2>
        <ul className="space-y-1 text-sm">
          {health.sources.map((source) => (
            <li key={source.id}>
              <a
                className="text-brand-700 underline"
                href={source.url}
                target="_blank"
                rel="noreferrer noopener"
              >
                {source.title}
              </a>
            </li>
          ))}
        </ul>
      </Card>

      <Alert tone="amber">{t('app.disclaimer')}</Alert>
    </div>
  )
}
