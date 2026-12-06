import { describe, expect, it } from 'vitest'
import { dataHealth, legalData } from '@/data'
import { classifyProduct } from '@/engine/classify'

describe('legal datasets', () => {
  it('loads and validates every JSON file against its schema', () => {
    expect(legalData.annexI.length).toBeGreaterThan(0)
    expect(legalData.obligations.length).toBeGreaterThan(0)
    expect(legalData.rules.rules.length).toBeGreaterThan(0)
    expect(legalData.legalSources.length).toBeGreaterThan(0)
  })

  it('declares a source and a verification flag for every annex entry', () => {
    for (const entry of legalData.annexI) {
      expect(entry.source).toBeTruthy()
      expect(typeof entry.verified).toBe('boolean')
      expect(entry.effectiveFrom).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    }
  })

  it('keeps the low-risk and high-risk country lists disjoint', () => {
    expect(
      legalData.countryRisk.low.filter((code) => legalData.countryRisk.high.includes(code)),
    ).toEqual([])
  })

  it('uses unique rule and obligation identifiers', () => {
    const ruleIds = legalData.rules.rules.map((rule) => rule.id)
    expect(new Set(ruleIds).size).toBe(ruleIds.length)
    const obligationIds = legalData.obligations.map((obligation) => obligation.id)
    expect(new Set(obligationIds).size).toBe(obligationIds.length)
  })

  it('applies the dates of Article 38 as replaced by 2025/2650', () => {
    expect(legalData.dates.default).toBe('2026-12-30')
    expect(legalData.dates.deferred).toBe('2027-06-30')
    expect(legalData.dates.addedProducts).toBe('2027-12-30')
    expect(legalData.dates.verified).toBe(true)
  })

  it('reports unverified datasets instead of hiding them', () => {
    const health = dataHealth()
    expect(health.unverified.length).toBeGreaterThan(0)
    /* Rules catalogues (obligations, qualification) still await a legal review. */
    expect(health.unverified.some((item) => item.id === 'obligations' || item.id === 'rules')).toBe(true)
    expect(health.unverified.some((item) => item.id === 'country-risk')).toBe(false)
  })

  it('carries the country classification of Implementing Regulation 2025/1093', () => {
    const { low, high } = legalData.countryRisk
    expect(legalData.countryRisk.verified).toBe(true)
    expect(low.length).toBe(139)
    expect([...high].sort()).toEqual(['BY', 'KP', 'MM', 'RU'])
    expect(low).toEqual(expect.arrayContaining(['FR', 'DE', 'US', 'CN']))
    /* Standard-risk countries are not listed. */
    for (const code of ['BR', 'ID', 'CI', 'CO']) {
      expect(low).not.toContain(code)
      expect(high).not.toContain(code)
    }
    expect(low.filter((c) => high.includes(c))).toEqual([])
  })

  it('never classifies a partial annex entry as in scope with production data', () => {
    const partials = legalData.annexI.filter((entry) => entry.partial === true)
    expect(partials.length).toBeGreaterThan(0)
    for (const entry of partials) {
      const result = classifyProduct(
        { label: entry.label.fr, cn: entry.cn },
        legalData,
        entry.effectiveFrom,
      )
      expect(result.status).not.toBe('in_scope')
    }
  })
})
