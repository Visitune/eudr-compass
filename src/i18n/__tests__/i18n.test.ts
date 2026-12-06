import { describe, expect, it } from 'vitest'
import fr from '../fr.json'
import en from '../en.json'

function flatten(value: unknown, prefix = ''): string[] {
  if (value === null || typeof value !== 'object') return [prefix]
  const record = value as Record<string, unknown>
  return Object.keys(record)
    .sort()
    .flatMap((key) => flatten(record[key], prefix ? `${prefix}.${key}` : key))
}

describe('i18n catalogues', () => {
  const frKeys = flatten(fr)
  const enKeys = flatten(en)

  it('has the same keys in French and English', () => {
    const missingInEn = frKeys.filter((key) => !enKeys.includes(key))
    const missingInFr = enKeys.filter((key) => !frKeys.includes(key))
    expect({ missingInEn, missingInFr }).toEqual({ missingInEn: [], missingInFr: [] })
  })

  it('contains no empty translation', () => {
    const empties = frKeys.filter((key) => {
      const value = key
        .split('.')
        .reduce<unknown>((acc, part) => (acc as Record<string, unknown>)?.[part], fr)
      return typeof value === 'string' && value.trim() === ''
    })
    expect(empties).toEqual([])
  })

  it('does not claim compliance', () => {
    const texts = JSON.stringify(fr) + JSON.stringify(en)
    expect(/prêt à déclarer|ready to declare/i.test(texts)).toBe(false)
    const values: string[] = []
    const collect = (value: unknown) => {
      if (typeof value === 'string') values.push(value.trim())
      else if (value && typeof value === 'object') Object.values(value).forEach(collect)
    }
    collect(fr)
    collect(en)
    expect(values.filter((value) => /^(conforme|compliant)$/i.test(value))).toEqual([])
  })
})
