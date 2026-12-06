/** ISO 3166-1 alpha-2 codes with localized names, from the browser's own Intl data (no list to maintain, no network). */
const NOT_COUNTRIES = new Set(['EU', 'EZ', 'UN', 'AC', 'CP', 'DG', 'EA', 'IC', 'TA', 'XA', 'XB', 'ZZ', 'QO', 'XK'])

export interface CountryOption {
  code: string
  name: string
}

const cache = new Map<string, CountryOption[]>()

export function countryOptions(locale: string): CountryOption[] {
  const lang = locale.startsWith('en') ? 'en' : 'fr'
  const hit = cache.get(lang)
  if (hit) return hit
  const names = new Intl.DisplayNames([lang], { type: 'region' })
  const list: CountryOption[] = []
  for (let a = 65; a <= 90; a += 1) {
    for (let b = 65; b <= 90; b += 1) {
      const code = String.fromCharCode(a, b)
      if (NOT_COUNTRIES.has(code)) continue
      let name: string | undefined
      try {
        name = names.of(code)
      } catch {
        name = undefined
      }
      if (name && name !== code) list.push({ code, name })
    }
  }
  list.sort((x, y) => x.name.localeCompare(y.name, lang))
  cache.set(lang, list)
  return list
}

export function countryName(code: string, locale: string): string {
  return countryOptions(locale).find((c) => c.code === code.toUpperCase())?.name ?? code.toUpperCase()
}
