import { describe, expect, it } from 'vitest'
import { classifyProduct, normalizeCn, signalMatches } from '../classify'
import { testData } from './fixtures'

const TODAY = '2026-12-06'
const AFTER_2027 = '2028-01-15'

describe('classification engine — PRD §6.3', () => {
  it('rule 1 — malformed CN code: to_verify, never out of scope', () => {
    const result = classifyProduct({ label: 'Chocolat', cn: '18A6' }, testData, TODAY)
    expect(result.status).toBe('to_verify')
    expect(result.reasons[0].code).toBe('invalidCode')
  })

  it('rule 2 — removed entry: out_of_scope with the removal source', () => {
    const result = classifyProduct({ label: 'Cuirs bruts', cn: '4101' }, testData, TODAY)
    expect(result.status).toBe('out_of_scope')
    expect(result.reasons[0].code).toBe('removed')
    expect(result.matched?.cn).toBe('4101')
  })

  it('rule 2 — a removed entry was in scope before its removal date', () => {
    const result = classifyProduct({ label: 'Cuirs bruts', cn: '4101' }, testData, '2026-01-15')
    expect(result.status).toBe('in_scope')
    expect(result.reasons[0].code).toBe('exactMatch')
  })

  it('rule 2 — a removed entry stays out of scope even with a stray end date', () => {
    const data = {
      ...testData,
      annexI: testData.annexI.map((entry) =>
        entry.status === 'removed' ? { ...entry, effectiveTo: '2026-09-18' } : entry,
      ),
    }
    const result = classifyProduct({ label: 'Cuirs bruts', cn: '4101' }, data, TODAY)
    expect(result.status).toBe('out_of_scope')
    expect(result.reasons[0].code).toBe('removed')
  })

  it('rule 3 — exact entry in force: in_scope with justification', () => {
    const result = classifyProduct({ label: 'Chocolat', cn: '1806' }, testData, TODAY)
    expect(result.status).toBe('in_scope')
    expect(result.reasons[0].code).toBe('exactMatch')
    expect(result.matched?.label.fr).toBe('Chocolat')
  })

  it('rule 3 — 10-digit code resolved by prefix against a 4-digit entry', () => {
    const result = classifyProduct({ label: 'Chocolat au lait', cn: '1806 31 00' }, testData, TODAY)
    expect(result.status).toBe('in_scope')
    expect(result.matched?.cn).toBe('1806')
  })

  it('rule 3 — partial "ex" entry: to_verify, never in_scope', () => {
    const result = classifyProduct({ label: 'Graisses végétales', cn: '1516 20' }, testData, TODAY)
    expect(result.status).toBe('to_verify')
    expect(result.reasons[0].code).toBe('partial')
    expect(result.matched?.partial).toBe(true)
  })

  it('rule 3 — entry with exemption hints: to_verify', () => {
    const result = classifyProduct({ label: 'Médicament', cn: '3004' }, testData, TODAY)
    expect(result.status).toBe('to_verify')
    expect(result.reasons[0].code).toBe('exemption')
  })

  it('rule 4 — added entry not yet in force: out_of_scope with a dated warning', () => {
    const result = classifyProduct({ label: 'Café soluble', cn: '2101 11' }, testData, TODAY)
    expect(result.status).toBe('out_of_scope')
    expect(result.reasons[0].code).toBe('addedNotYetInForce')
    expect(result.reasons[0].params?.date).toBe('2027-12-30')
  })

  it('rule 4 — added entry becomes in_scope after 30/12/2027', () => {
    const result = classifyProduct({ label: 'Café soluble', cn: '2101 11' }, testData, AFTER_2027)
    expect(result.status).toBe('in_scope')
  })

  it('rule 4 — partial addition stays to_verify at any date', () => {
    const before = classifyProduct({ label: 'Huiles hydrogénées', cn: '1516 20' }, testData, TODAY)
    const after = classifyProduct({ label: 'Huiles hydrogénées', cn: '1516 20' }, testData, AFTER_2027)
    expect(before.status).toBe('to_verify')
    expect(after.status).toBe('to_verify')
    expect(after.matched?.partial).toBe(true)
  })

  it('rule 5 — heading or chapter contains entries but not this code: to_verify', () => {
    const result = classifyProduct({ label: 'Autre préparation de cacao', cn: '1807' }, testData, TODAY)
    expect(result.status).toBe('to_verify')
    expect(result.reasons[0].code).toBe('positionHasEntries')
  })

  it('rule 6 — valid code with no entry and no signal: out_of_scope', () => {
    const result = classifyProduct({ label: 'Jouet en plastique', cn: '9503' }, testData, TODAY)
    expect(result.status).toBe('out_of_scope')
    expect(result.reasons[0].code).toBe('noEntry')
  })

  it('rule 7 — no entry but a label signal: to_verify', () => {
    const result = classifyProduct({ label: 'Barre chocolatée', cn: '9503' }, testData, TODAY)
    expect(result.status).toBe('to_verify')
    expect(result.reasons[0].code).toBe('signal')
  })

  it('rule 8 — no code but a signal: to_verify', () => {
    const result = classifyProduct({ label: 'Chocolat noir 70%' }, testData, TODAY)
    expect(result.status).toBe('to_verify')
    expect(result.reasons[0].code).toBe('signal')
  })

  it('rule 9 — no code and no signal: to_verify with "code required"', () => {
    const result = classifyProduct({ label: 'Produit divers' }, testData, TODAY)
    expect(result.status).toBe('to_verify')
    expect(result.reasons[0].code).toBe('codeRequired')
  })

  it('never returns out_of_scope without a CN code', () => {
    for (const label of ['', 'chocolat', 'bois', 'produit neutre', 'café soluble']) {
      expect(classifyProduct({ label }, testData, TODAY).status).not.toBe('out_of_scope')
    }
  })

  it('normalises separators and accents', () => {
    expect(normalizeCn('1806 31 00')).toBe('18063100')
    expect(normalizeCn('18.06.31')).toBe('180631')
    const signals = signalMatches('Chocolat au lait', testData.signals)
    expect(signals.map((signal) => signal.id)).toContain('sig_cocoa')
  })

  it('reports the rule pack version and the reference date', () => {
    const result = classifyProduct({ label: 'Chocolat', cn: '1806' }, testData, TODAY)
    expect(result.rulePackVersion).toBe(`annex:${testData.annexI.length}`)
    expect(result.referenceDate).toBe(TODAY)
  })
})
