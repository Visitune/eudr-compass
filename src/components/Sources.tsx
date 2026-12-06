import { useTranslation } from 'react-i18next'
import { legalData } from '@/data'
import { annexLinesFor, citationsFor } from '@/engine/citations'
import type { Product, QualificationResult } from '@/domain/types'
import { Badge } from '@/components/ui'

/**
 * Exact sources of a result: every provision relied on, with the verbatim extract, the EUR-Lex link
 * and the working copy in sources-legales/. Shown on every result whatever the path (role, scope, warnings).
 */
export function SourcesPanel({
  result,
  products,
}: {
  result: Pick<QualificationResult, 'role' | 'warnings' | 'obligations' | 'derived' | 'rulePackVersion'>
  products: Product[]
}) {
  const { t, i18n } = useTranslation()
  const lang = i18n.language.startsWith('en') ? 'en' : 'fr'
  const { citations, missing } = citationsFor(result, legalData)
  const lines = annexLinesFor(products)
  const notes = legalData.annexNotes

  return (
    <section aria-labelledby="sources-title" data-testid="sources-panel">
      <h2 id="sources-title" className="mb-1 text-lg font-semibold text-slate-900">
        {t('sources.title')}
      </h2>
      <p className="mb-3 text-sm text-slate-600">{t('sources.intro')}</p>

      {lines.length > 0 ? (
        <div className="mb-3 rounded-lg border border-slate-200 bg-white p-3">
          <h3 className="mb-1 text-sm font-semibold text-slate-900">{t('sources.annexLines')}</h3>
          <ul className="space-y-1 text-sm text-slate-700">
            {lines.map((line) => (
              <li key={`${line.product}-${line.matched.cn}`}>
                <strong>{line.product}</strong> ({line.cn || '—'}) → {t('sources.annexLine')}{' '}
                <span className="font-mono">{line.matched.cn}</span> « {line.matched.label[lang]} »
                {line.matched.partial ? ` — ${t('sources.partial')}` : ''} · {t('sources.refDate')}{' '}
                {line.referenceDate}
              </li>
            ))}
          </ul>
          {notes.length > 0 ? (
            <details className="mt-2 text-sm">
              <summary className="cursor-pointer font-medium text-brand-700">{t('sources.annexNotes')}</summary>
              <ol className="mt-1 list-decimal space-y-1 pl-5 text-slate-700">
                {notes.map((note) => (
                  <li key={note.id}>{note[lang]}</li>
                ))}
              </ol>
            </details>
          ) : null}
        </div>
      ) : null}

      <ul className="space-y-2">
        {citations.map((citation) => (
          <li key={citation.id} className="rounded-lg border border-slate-200 bg-white p-3" data-citation={citation.id}>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-sm font-semibold text-slate-900">
                {citation.instrument} — {citation.article[lang]}
              </p>
              {citation.verified ? (
                <Badge tone="green">{t('sources.verified')}</Badge>
              ) : (
                <Badge tone="amber">{t('sources.unverified')}</Badge>
              )}
            </div>
            {citation.via ? <p className="text-xs text-slate-500">{citation.via}</p> : null}
            <details className="mt-1 text-sm">
              <summary className="cursor-pointer font-medium text-brand-700">
                {t('sources.showExtract', { lang: citation.extractLang.toUpperCase() })}
              </summary>
              <blockquote className="mt-1 whitespace-pre-line border-l-2 border-slate-300 pl-3 text-slate-700">
                {citation.extract}
              </blockquote>
            </details>
            <p className="mt-1 text-xs text-slate-600">
              <a className="text-brand-700 underline" href={citation.url} target="_blank" rel="noreferrer noopener">
                {t('sources.consult')}
              </a>{' '}
              · {t('sources.localCopy')} : <span className="font-mono">sources-legales/{citation.localFile}</span> ·{' '}
              {t('sources.retrieved')} {citation.retrievedAt}
            </p>
            {citation.todo ? <p className="mt-1 text-xs text-amber-800">{citation.todo}</p> : null}
          </li>
        ))}
      </ul>
      {missing.length > 0 ? (
        <p role="alert" className="mt-2 text-sm text-red-800">
          {t('sources.missing', { ids: missing.join(', ') })}
        </p>
      ) : null}
      <p className="mt-3 text-xs text-slate-500">
        {t('sources.footer', { version: result.rulePackVersion })}
      </p>
    </section>
  )
}
