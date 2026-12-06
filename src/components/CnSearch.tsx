import { useMemo, useState } from 'react'
import Fuse from 'fuse.js'
import { useTranslation } from 'react-i18next'
import { legalData } from '@/data'
import { fold } from '@/engine/classify'
import type { AnnexIEntry } from '@/domain/types'
import { formatDate } from '@/utils/format'
import { Badge, Input } from './ui'

interface Doc {
  entry: AnnexIEntry
  text: string
  cn: string
}

/**
 * Keyword search in Annex I (consolidated 18.09.2026). It only suggests a CN code:
 * the scope verdict always comes from the classification rules, never from a search hit.
 */
export function CnSearch({ id, onPick }: { id: string; onPick: (entry: AnnexIEntry) => void }) {
  const { t, i18n } = useTranslation()
  const lang = i18n.language.startsWith('en') ? 'en' : 'fr'
  const [query, setQuery] = useState('')

  const fuse = useMemo(() => {
    const docs: Doc[] = legalData.annexI
      .filter((entry) => entry.status !== 'removed')
      .map((entry) => ({
        entry,
        text: fold(`${entry.label.fr} ${entry.label.en}`),
        cn: entry.cn.replace(/\D/g, ''),
      }))
    return new Fuse(docs, {
      keys: [
        { name: 'text', weight: 2 },
        { name: 'cn', weight: 1 },
      ],
      threshold: 0.3,
      ignoreLocation: true,
      minMatchCharLength: 3,
    })
  }, [])

  const results = useMemo(() => {
    const q = fold(query.trim())
    if (q.length < 3) return []
    return fuse.search(q, { limit: 6 }).map((r) => r.item.entry)
  }, [fuse, query])

  return (
    <div>
      <Input
        id={id}
        type="search"
        value={query}
        placeholder={t('cnSearch.placeholder')}
        onChange={(event) => setQuery(event.target.value)}
        aria-describedby={`${id}-hint`}
      />
      <p id={`${id}-hint`} className="mt-1 text-xs text-slate-600">
        {t('cnSearch.hint')}
      </p>
      {query.trim().length >= 3 ? (
        results.length === 0 ? (
          <p className="mt-2 text-sm text-slate-700" role="status">
            {t('cnSearch.none')}
          </p>
        ) : (
          <ul className="mt-2 divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white" aria-label={t('cnSearch.results')}>
            {results.map((entry) => (
              <li key={`${entry.cn}-${entry.status}`}>
                <button
                  type="button"
                  className="flex w-full flex-col gap-1 px-3 py-2 text-left hover:bg-slate-50"
                  onClick={() => {
                    onPick(entry)
                    setQuery('')
                  }}
                >
                  <span className="text-sm text-slate-900">
                    <span className="font-semibold tabular-nums">{entry.cn}</span> — {entry.label[lang]}
                  </span>
                  <span className="flex flex-wrap items-center gap-2">
                    <Badge tone="slate">{t(`commodity.${entry.commodity}`)}</Badge>
                    {entry.partial ? <Badge tone="amber">{t('cnSearch.partial')}</Badge> : null}
                    {entry.status === 'added' ? (
                      <Badge tone="blue">{t('cnSearch.added', { date: formatDate(entry.effectiveFrom, i18n.language) })}</Badge>
                    ) : null}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )
      ) : null}
    </div>
  )
}
