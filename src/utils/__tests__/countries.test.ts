import { describe, expect, it } from 'vitest'
import { legalData } from '@/data'
import { countryRiskLevel } from '@/engine/evaluator'
import { countryName, countryOptions } from '@/utils/countries'

describe('countries', () => {
  it('lists named countries without the EU aggregate and finds names by locale', () => {
    const options = countryOptions('fr')
    expect(options.length).toBeGreaterThan(200)
    expect(options.some((o) => o.code === 'EU')).toBe(false)
    expect(countryName('FR', 'fr')).toBe('France')
    expect(countryName('DE', 'en')).toBe('Germany')
  })

  it('classifies countries from the Art. 29 data and defaults to standard', () => {
    const data = legalData.countryRisk
    expect(countryRiskLevel('RU', data)).toBe('high')
    expect(countryRiskLevel(data.low[0], data)).toBe('low')
    expect(countryRiskLevel('BR', data)).toBe('standard')
  })
})
