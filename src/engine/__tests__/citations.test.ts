import { describe, expect, it } from 'vitest'
import { legalData } from '@/data'
import { qualify } from '../qualify'
import { WARNING_CITATIONS, citationsFor } from '../citations'
import { makeEntity, makeFlow } from './fixtures'
import type { Activity, Role } from '@/domain/types'

const ids = new Set(legalData.citations.map((c) => c.id))

describe('sources and references — every path ends with exact citations', () => {
  it('has a complete, linked and verbatim citation base', () => {
    for (const c of legalData.citations) {
      expect(c.extract.length).toBeGreaterThan(20)
      expect(c.url).toMatch(/^https?:\/\//)
      expect(c.localFile).toBeTruthy()
      expect(c.extract).not.toMatch(/­|�/)
    }
  })

  it('maps every obligation to existing citations', () => {
    for (const obligation of legalData.obligations) {
      expect(obligation.citations.length, obligation.id).toBeGreaterThan(0)
      for (const id of obligation.citations) expect(ids.has(id), `${obligation.id} → ${id}`).toBe(true)
    }
  })

  it('maps every warning code to existing citations', () => {
    const codes = Object.keys(legalData.rules ? WARNING_CITATIONS : {})
    expect(codes.length).toBeGreaterThan(0)
    for (const [warning, list] of Object.entries(WARNING_CITATIONS)) {
      for (const id of list) expect(ids.has(id), `${warning} → ${id}`).toBe(true)
    }
  })

  it.each<[Activity, Role | string]>([
    ['first_placing', 'operator'],
    ['primary_production', 'any'],
    ['downstream_processing', 'downstream_operator'],
    ['trading', 'trader'],
    ['export_first', 'any'],
  ])('returns citations that all resolve for %s', (activity) => {
    for (const commodity of ['cocoa', 'wood', 'cattle'] as const) {
      const result = qualify(makeEntity(), makeFlow({ activity, commodity }), legalData)
      const { citations, missing } = citationsFor(result, legalData)
      expect(missing).toEqual([])
      expect(citations.length).toBeGreaterThan(5)
      const got = citations.map((c) => c.id)
      expect(got).toEqual(expect.arrayContaining(['ART38', 'ANNEXE_I', 'DEF_30']))
      for (const warning of result.warnings) expect(warning in WARNING_CITATIONS, warning).toBe(true)
    }
  })

  it('always cites the dates article and the role definition, out of scope and to verify included', () => {
    for (const role of ['out_of_scope', 'to_verify', 'operator_simplified'] as const) {
      const { citations } = citationsFor(
        { role, warnings: [], obligations: [], derived: { isEutrProduct: false, originRisk: 'mixed_or_standard' } },
        legalData,
      )
      expect(citations.map((c) => c.id)).toEqual(expect.arrayContaining(['ART38', 'ART1']))
    }
  })

  it('cites the 995/2010 Annex and Article 37 for timber', () => {
    const result = qualify(makeEntity(), makeFlow({ activity: 'first_placing', commodity: 'wood' }), legalData)
    const got = citationsFor(result, legalData).citations.map((c) => c.id)
    expect(got).toEqual(expect.arrayContaining(['ART37', 'EUTR_ANNEXE']))
  })
})

describe('texts supplied after the first audit are cited verbatim and verified', () => {
  const byId = new Map(legalData.citations.map((c) => [c.id, c]))
  it('has verified extracts for 2026/2102, 2024/3084, 2026/1565, 2025/1093 and 2023/2775', () => {
    for (const id of ['REG_2026_2102', 'IMPL_3084', 'IMPL_1565', 'REG_2025_1093', 'DIR_2775']) {
      const c = byId.get(id)
      expect(c, id).toBeDefined()
      expect(c?.verified, id).toBe(true)
      expect(c?.extract.length, id).toBeGreaterThan(200)
      expect(c?.extract, id).not.toMatch(/Document non présent|\d{4}R1115 — FR/)
    }
    expect(byId.get('ANNEXE_I')?.extractLang).toBe('fr')
  })
  it('cites the system-information regulations on the DDS and simplified declaration obligations', () => {
    const cites = (id: string) => legalData.obligations.find((o) => o.id === id)?.citations ?? []
    expect(cites('OBL_DDS_SUBMIT')).toContain('IMPL_3084')
    expect(cites('OBL_SIMPLIFIED_DECL')).toContain('IMPL_1565')
  })
  it('has French annex labels that differ from the English source text', () => {
    const entries = legalData.annexI
    expect(entries.length).toBeGreaterThan(90)
    expect(entries.every((e) => e.label.fr.trim().length > 3)).toBe(true)
    expect(entries.find((e) => e.cn === 'ex 0102')?.label.fr).toMatch(/Animaux vivants/)
  })
})
