import { useId, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { legalData } from '@/data'
import { fold } from '@/engine/classify'
import { countryRiskLevel, type CountryRiskLevel } from '@/engine/evaluator'
import { countryOptions, countryName } from '@/utils/countries'
import { Badge, cx, type Tone } from './ui'

const riskTone: Record<CountryRiskLevel, Tone> = { low: 'green', standard: 'slate', high: 'amber' }

export function RiskBadge({ code }: { code: string }) {
  const { t } = useTranslation()
  const level = countryRiskLevel(code, legalData.countryRisk)
  return <Badge tone={riskTone[level]}>{t(`country.risk.${level}`)}</Badge>
}

/**
 * Searchable country picker (by name or ISO code) showing the Art. 29 risk level.
 * `multiple` keeps a list of chips; otherwise the selection is replaced.
 */
export function CountrySelect({
  id,
  value,
  onChange,
  multiple = false,
}: {
  id: string
  value: string[]
  onChange: (value: string[]) => void
  multiple?: boolean
}) {
  const { t, i18n } = useTranslation()
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const listId = useId()

  const options = useMemo(() => countryOptions(i18n.language), [i18n.language])
  const results = useMemo(() => {
    const q = fold(query.trim())
    if (!q) return []
    return options
      .filter((c) => !value.includes(c.code) && (fold(c.name).includes(q) || c.code.toLowerCase() === q))
      .slice(0, 8)
  }, [options, query, value])

  function pick(code: string) {
    onChange(multiple ? [...value, code] : [code])
    setQuery('')
    setOpen(false)
  }

  return (
    <div className="space-y-2">
      {value.length > 0 ? (
        <ul className="flex flex-wrap gap-2" aria-label={t('country.selected')}>
          {value.map((code) => (
            <li
              key={code}
              className="inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white py-1 pl-3 pr-1 text-sm"
            >
              <span>
                {countryName(code, i18n.language)} <span className="text-slate-600">({code})</span>
              </span>
              <RiskBadge code={code} />
              {multiple || value.length > 0 ? (
                <button
                  type="button"
                  className="flex h-6 w-6 items-center justify-center rounded-full text-slate-600 hover:bg-slate-100"
                  aria-label={t('country.remove', { name: countryName(code, i18n.language) })}
                  onClick={() => onChange(value.filter((c) => c !== code))}
                >
                  ×
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
      {multiple || value.length === 0 ? (
        <div className="relative">
          <input
            id={id}
            type="text"
            role="combobox"
            aria-expanded={open && results.length > 0}
            aria-controls={listId}
            aria-autocomplete="list"
            autoComplete="off"
            value={query}
            placeholder={t('country.placeholder')}
            className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-600 focus:border-brand-600 focus:outline-none focus:ring-1 focus:ring-brand-600"
            onChange={(event) => {
              setQuery(event.target.value)
              setOpen(true)
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && results[0]) {
                event.preventDefault()
                pick(results[0].code)
              }
              if (event.key === 'Escape') setOpen(false)
            }}
            onBlur={() => window.setTimeout(() => setOpen(false), 150)}
          />
          {open && query.trim() ? (
            <ul
              id={listId}
              role="listbox"
              className="absolute z-20 mt-1 max-h-64 w-full overflow-auto rounded-lg border border-slate-200 bg-white shadow-lg"
            >
              {results.length === 0 ? (
                <li className="px-3 py-2 text-sm text-slate-600">{t('country.none')}</li>
              ) : (
                results.map((c) => (
                  <li key={c.code} role="option" aria-selected="false">
                    <button
                      type="button"
                      className={cx('flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-slate-50')}
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => pick(c.code)}
                    >
                      <span>
                        {c.name} <span className="text-slate-600">({c.code})</span>
                      </span>
                      <RiskBadge code={c.code} />
                    </button>
                  </li>
                ))
              )}
            </ul>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
