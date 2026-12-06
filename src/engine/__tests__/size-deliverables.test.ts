import { describe, expect, it } from 'vitest'
import { legalData } from '@/data'
import { qualify } from '../qualify'
import { suggestSize } from '../size'
import { makeEntity, makeFlow } from './fixtures'

describe('size helper', () => {
  const t = legalData.smeThresholds
  it('picks the smallest category respecting two of three criteria', () => {
    expect(suggestSize({ employees: 5, turnover: 500_000, balanceSheet: 300_000 }, t)).toBe('micro')
    expect(suggestSize({ employees: 30, turnover: 9_000_000, balanceSheet: 4_000_000 }, t)).toBe('small')
    expect(suggestSize({ employees: 300, turnover: 40_000_000, balanceSheet: 20_000_000 }, t)).toBe('medium')
    expect(suggestSize({ employees: 400, turnover: 90_000_000, balanceSheet: 80_000_000 }, t)).toBe('large')
  })
  it('uses the amounts of Delegated Directive 2023/2775 (Art. 1)', () => {
    expect(t.verified).toBe(true)
    expect(t.categories.micro).toMatchObject({ balanceSheetMax: 450_000, turnoverMax: 900_000, employeesMax: 10 })
    expect(t.categories.small).toMatchObject({ balanceSheetMax: 5_000_000, turnoverMax: 10_000_000, employeesMax: 50 })
    expect(t.categories.medium).toMatchObject({ balanceSheetMax: 25_000_000, turnoverMax: 50_000_000, employeesMax: 250 })
  })
})

describe('deliverables', () => {
  it('are bilingual and every obligation with deliverables has citations', () => {
    const withItems = legalData.obligations.filter((o) => o.deliverables.length > 0)
    expect(withItems.length).toBeGreaterThan(5)
    for (const o of withItems) {
      expect(o.citations.length, o.id).toBeGreaterThan(0)
      for (const d of o.deliverables) {
        expect(d.fr.length).toBeGreaterThan(10)
        expect(d.en.length).toBeGreaterThan(10)
      }
    }
  })
  it('give an operator the DDS and information file, and a trader the partner records', () => {
    const op = qualify(makeEntity({ size: 'large' }), makeFlow({ productStatus: 'in_scope' }), legalData)
    const ids = (r: typeof op) => legalData.obligations.filter((o) => r.obligations.includes(o.id) && o.deliverables.length).map((o) => o.id)
    expect(ids(op)).toEqual(expect.arrayContaining(['OBL_COLLECT_INFO', 'OBL_DDS_SUBMIT']))
    const trader = qualify(makeEntity({ size: 'large' }), makeFlow({ activity: 'trading', productStatus: 'in_scope' }), legalData)
    expect(ids(trader)).toContain('OBL_COLLECT_PARTNERS')
  })
})

describe('country classification (Implementing Regulation 2025/1093) drives the simplified regime', () => {
  const entity = makeEntity({ size: 'small', country: 'FR', isNaturalPerson: false })
  const base = { activity: 'primary_production' as const, producesOwnCommodity: 'yes' as const, productStatus: 'in_scope' as const }

  it('gives the simplified operator regime for low-risk origin and low-risk establishment', () => {
    const r = qualify(entity, makeFlow({ ...base, originCountries: ['FR'] }), legalData)
    expect(r.role).toBe('operator_simplified')
    expect(r.derived.originRisk).toBe('all_low')
  })

  it('keeps the full operator role for a standard-risk origin', () => {
    const r = qualify(entity, makeFlow({ ...base, originCountries: ['BR'] }), legalData)
    expect(r.role).toBe('operator')
    expect(r.derived.originRisk).toBe('mixed_or_standard')
  })

  it('flags a high-risk origin', () => {
    const r = qualify(entity, makeFlow({ ...base, originCountries: ['RU'] }), legalData)
    expect(r.derived.originRisk).toBe('has_high')
    expect(r.role).toBe('operator')
  })
})
