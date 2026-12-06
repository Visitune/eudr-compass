import { describe, expect, it } from 'vitest'
import { legalData } from '@/data'
import { eutrAnnexMatch } from '../evaluator'
import { addWarningTransitionStockForDownstream, type PostContext } from '../post'
import { makeEntity, makeFlow, testData } from './fixtures'

const annex = legalData.dates.eutrAnnex

describe('Annex to Regulation (EU) 995/2010 — CN matching (list read in sources-legales/)', () => {
  it('matches listed headings', () => {
    expect(eutrAnnexMatch(['4407 11 10'], annex)).toBe('yes')
    expect(eutrAnnexMatch(['4812 00 00'], annex)).toBe('yes') // chapter 48
    expect(eutrAnnexMatch(['9403 30 11'], annex)).toBe('yes')
  })

  it('does not match wood headings absent from the 995/2010 Annex', () => {
    for (const code of ['4402 90 00', '4404 10 00', '4417 00 00', '4419 11 00', '4421 99 98']) {
      expect(eutrAnnexMatch([code], annex)).toBe('no')
    }
  })

  it('stays unknown (prudent) without a usable code or on a partial overlap', () => {
    expect(eutrAnnexMatch([undefined], annex)).toBe('unknown')
    expect(eutrAnnexMatch([], annex)).toBe('unknown')
    expect(eutrAnnexMatch(['9403'], annex)).toBe('unknown')
    expect(eutrAnnexMatch(['4402 90 00', undefined], annex)).toBe('unknown')
  })
})

describe('transition stock warning (notice C/2026/3896)', () => {
  const ctx = (role: PostContext['role']): PostContext => ({
    data: testData,
    entity: makeEntity(),
    flow: makeFlow(),
    role,
    productStatus: 'in_scope',
    originRisk: 'mixed_or_standard',
    isEutrProduct: false,
    addedProduct: false,
  })

  it('applies to traders and downstream operators only', () => {
    for (const [role, expected] of [
      ['trader', true],
      ['downstream_operator', true],
      ['operator', false],
    ] as const) {
      const warnings = new Set<string>()
      addWarningTransitionStockForDownstream(warnings, ctx(role))
      expect(warnings.has('W_TRANSITION_STOCK')).toBe(expected)
    }
  })
})
