import { describe, expect, it } from 'vitest'
import { qualify } from '../qualify'
import { makeEntity, makeFlow, makeProduct, testData } from './fixtures'
import { computeApplicationDate } from '../evaluator'
import type { Product } from '@/domain/types'

const NOW = '2026-12-06T10:00:00.000Z'

function run(entity = makeEntity(), flow = makeFlow(), products: Product[] = []) {
  return qualify(entity, flow, testData, { products, now: NOW })
}

function expectTrace(result: ReturnType<typeof run>) {
  expect(result.rulePackVersion).toBe(testData.rules.version)
  expect(result.decisionTrace.length).toBeGreaterThan(0)
  expect(result.decisionTrace.some((entry) => entry.matched)).toBe(true)
}

describe('qualification engine — PRD §7.6', () => {
  it('T1 — EU large first placing cocoa: operator, 30/12/2026, full DD obligations', () => {
    const result = run(makeEntity({ size: 'large' }))
    expect(result.role).toBe('operator')
    expect(result.applicationDate).toBe('2026-12-30')
    expect(result.obligations).toEqual(expect.arrayContaining(['OBL_DD_SYSTEM', 'OBL_DDS_SUBMIT']))
    expect(result.mustRegisterInInformationSystem).toBe(true)
    expectTrace(result)
  })

  it('T2 — EU medium downstream soy: downstream operator, no DDS, no registration', () => {
    const result = run(
      makeEntity({ size: 'medium' }),
      makeFlow({ activity: 'downstream_processing', commodity: 'soy' }),
    )
    expect(result.role).toBe('downstream_operator')
    expect(result.applicationDate).toBe('2026-12-30')
    expect(result.obligations).not.toContain('OBL_DDS_SUBMIT')
    expect(result.obligations).toContain('OBL_COLLECT_PARTNERS')
    expect(result.mustRegisterInInformationSystem).toBe(false)
    expectTrace(result)
  })

  it('T3 — EU large trading coffee: trader, registration, act on concern', () => {
    const result = run(
      makeEntity({ size: 'large' }),
      makeFlow({ activity: 'trading', commodity: 'coffee' }),
    )
    expect(result.role).toBe('trader')
    expect(result.mustRegisterInInformationSystem).toBe(true)
    expect(result.obligations).toContain('OBL_ACT_ON_CONCERN')
    expectTrace(result)
  })

  it('T4 — EU small primary producer, own cattle, low-risk origin: simplified operator, 30/06/2027', () => {
    const result = run(
      makeEntity({ size: 'small', establishedSmeBy31122024: 'yes' }),
      makeFlow({
        activity: 'primary_production',
        commodity: 'cattle',
        originCountries: ['FR'],
        producesOwnCommodity: 'yes',
      }),
    )
    expect(result.role).toBe('operator_simplified')
    expect(result.applicationDate).toBe('2027-06-30')
    expect(result.obligations).toContain('OBL_SIMPLIFIED_DECL')
    expectTrace(result)
  })

  it('T5 — same producer in wood: EUTR overrides the deferral, 30/12/2026', () => {
    const result = run(
      makeEntity({ size: 'small', establishedSmeBy31122024: 'yes' }),
      makeFlow({
        activity: 'primary_production',
        commodity: 'wood',
        originCountries: ['FR'],
        producesOwnCommodity: 'yes',
      }),
    )
    expect(result.role).toBe('operator_simplified')
    expect(result.applicationDate).toBe('2026-12-30')
    expect(result.warnings).toContain('W_EUTR_TRANSITION')
    expectTrace(result)
  })

  it('T6 — small producer with a standard-risk origin: operator, deferral kept, warning', () => {
    const result = run(
      makeEntity({ size: 'small', establishedSmeBy31122024: 'yes' }),
      makeFlow({
        activity: 'primary_production',
        commodity: 'cattle',
        originCountries: ['CI'],
        producesOwnCommodity: 'yes',
      }),
    )
    expect(result.role).toBe('operator')
    expect(result.applicationDate).toBe('2027-06-30')
    expect(result.warnings).toContain('W_SIMPLIFIED_NOT_ELIGIBLE')
    expectTrace(result)
  })

  it('T7 — non-EU first placing: to verify with Article 7 warning', () => {
    const result = run(makeEntity({ establishment: 'non_eu' }))
    expect(result.role).toBe('to_verify')
    expect(result.warnings).toContain('W_NON_EU_ART7')
    expectTrace(result)
  })

  it('T8 — EU small trader: 30/12/2026 because Article 38(3) only covers operators', () => {
    const result = run(
      makeEntity({ size: 'small', establishedSmeBy31122024: 'yes' }),
      makeFlow({ activity: 'trading', commodity: 'cocoa' }),
    )
    expect(result.role).toBe('trader')
    expect(result.applicationDate).toBe('2026-12-30')
    expect(result.mustRegisterInInformationSystem).toBe(false)
    expectTrace(result)
  })

  it('T9 — out-of-scope product: role out_of_scope, legal references kept', () => {
    const product = makeProduct('out_of_scope')
    const result = run(makeEntity(), makeFlow({ productIds: [product.id] }), [product])
    expect(result.role).toBe('out_of_scope')
    expect(result.productStatus).toBe('out_of_scope')
    expect(result.legalRefs.length).toBeGreaterThan(0)
    expect(result.warnings).not.toContain('W_PRODUCT_TO_VERIFY')
    expectTrace(result)
  })

  it('T10 — first downstream with unknown supplier: good-faith warning, passive obligation', () => {
    const result = run(
      makeEntity({ size: 'large' }),
      makeFlow({
        activity: 'downstream_processing',
        commodity: 'soy',
        supplierUpstreamOperator: 'unknown',
      }),
    )
    expect(result.role).toBe('downstream_operator')
    expect(result.warnings).toContain('W_SUPPLIER_UPSTREAM_UNKNOWN')
    expect(result.obligations).toContain('OBL_COLLECT_REF')
    expectTrace(result)
  })

  it('T11 — product added by 2026/2102: application date 30/12/2027', () => {
    const product = makeProduct('out_of_scope', {
      status: 'out_of_scope',
      matched: {
        cn: '2101 11',
        label: { fr: 'Café soluble', en: 'Soluble coffee' },
        status: 'added',
        partial: false,
        effectiveFrom: '2027-12-30',
      },
      reasons: [{ code: 'addedNotYetInForce', params: { cn: '2101 11', date: '2027-12-30' } }],
    })
    const result = run(
      makeEntity({ size: 'medium' }),
      makeFlow({
        activity: 'downstream_processing',
        commodity: 'soy',
        productIds: [product.id],
      }),
      [product],
    )
    expect(result.role).toBe('downstream_operator')
    expect(result.applicationDate).toBe('2027-12-30')
    expect(result.derived.addedProduct).toBe(true)
    expectTrace(result)
  })

  it('T12 — EU large direct export of soy: operator, 30/12/2026', () => {
    const result = run(
      makeEntity({ size: 'large' }),
      makeFlow({ activity: 'export_first', commodity: 'soy' }),
    )
    expect(result.role).toBe('operator')
    expect(result.applicationDate).toBe('2026-12-30')
    expectTrace(result)
  })

  it('T13 — product to verify: role is still computed, product warning added', () => {
    const product = makeProduct('to_verify')
    const result = run(makeEntity(), makeFlow({ productIds: [product.id] }), [product])
    expect(result.role).toBe('operator')
    expect(result.warnings).toContain('W_PRODUCT_TO_VERIFY')
    expectTrace(result)
  })

  it('T14 — EU small downstream: 30/12/2026, no deferral', () => {
    const result = run(
      makeEntity({ size: 'small', establishedSmeBy31122024: 'yes' }),
      makeFlow({ activity: 'downstream_processing', commodity: 'cocoa' }),
    )
    expect(result.role).toBe('downstream_operator')
    expect(result.applicationDate).toBe('2026-12-30')
    expectTrace(result)
  })

  it('T15 — company created in 2025: no deferral, 30/12/2026', () => {
    const result = run(
      makeEntity({ size: 'small', establishedSmeBy31122024: 'no' }),
      makeFlow({ activity: 'first_placing', commodity: 'cocoa' }),
    )
    expect(result.role).toBe('operator')
    expect(result.applicationDate).toBe('2026-12-30')
    expectTrace(result)
  })

  it('T16 — natural person, micro, established before 31/12/2024: deferral applies', () => {
    const result = run(
      makeEntity({
        size: 'micro',
        isNaturalPerson: true,
        establishedSmeBy31122024: 'yes',
      }),
      makeFlow({ activity: 'first_placing', commodity: 'cocoa' }),
    )
    expect(result.role).toBe('operator')
    expect(result.applicationDate).toBe('2027-06-30')
    expectTrace(result)
  })

  it('T17 — export of a product already covered by a DDS: downstream operator', () => {
    const result = run(
      makeEntity({ size: 'large' }),
      makeFlow({
        activity: 'export_first',
        commodity: 'soy',
        exportProductAlreadyCovered: 'yes',
      }),
    )
    expect(result.role).toBe('downstream_operator')
    expect(result.warnings).toContain('W_EXPORT_COVERED')
    expectTrace(result)
  })

  it('T18 — known upstream operator without reference: blocking warning', () => {
    const result = run(
      makeEntity({ size: 'large' }),
      makeFlow({
        activity: 'trading',
        commodity: 'cocoa',
        supplierKnownOperatorWithoutReference: 'yes',
      }),
    )
    expect(result.role).toBe('trader')
    expect(result.blocking).toBe(true)
    expect(result.warnings).toContain('W_KNOWN_OPERATOR_NO_REF')
    expectTrace(result)
  })
})

describe('computeApplicationDate — PRD §7.2', () => {
  const dates = testData.dates

  it('keeps 30/12/2026 for operators not established as SME by 31/12/2024', () => {
    expect(
      computeApplicationDate(
        {
          role: 'operator',
          size: 'small',
          commodity: 'cocoa',
          isNaturalPerson: false,
          establishedSmeBy31122024: 'unknown',
          isEutrProduct: false,
          addedProduct: false,
        },
        dates,
      ),
    ).toBe('2026-12-30')
  })

  it('applies the deferral to natural persons established before the cut-off', () => {
    expect(
      computeApplicationDate(
        {
          role: 'operator',
          size: 'large',
          commodity: 'cocoa',
          isNaturalPerson: true,
          establishedSmeBy31122024: 'yes',
          isEutrProduct: false,
          addedProduct: false,
        },
        dates,
      ),
    ).toBe('2027-06-30')
  })

  it('never defers downstream operators or traders, whatever their size', () => {
    for (const role of ['downstream_operator', 'trader'] as const) {
      expect(
        computeApplicationDate(
          {
            role,
            size: 'micro',
            commodity: 'cocoa',
            isNaturalPerson: true,
            establishedSmeBy31122024: 'yes',
            isEutrProduct: false,
            addedProduct: false,
          },
          dates,
        ),
      ).toBe('2026-12-30')
    }
  })

  it('gives priority to added products (30/12/2027)', () => {
    expect(
      computeApplicationDate(
        {
          role: 'operator',
          size: 'large',
          commodity: 'coffee',
          isNaturalPerson: false,
          establishedSmeBy31122024: 'no',
          isEutrProduct: false,
          addedProduct: true,
        },
        dates,
      ),
    ).toBe('2027-12-30')
  })

  it('keeps EUTR products on 30/12/2026', () => {
    expect(
      computeApplicationDate(
        {
          role: 'operator',
          size: 'micro',
          commodity: 'wood',
          isNaturalPerson: true,
          establishedSmeBy31122024: 'yes',
          isEutrProduct: true,
          addedProduct: false,
        },
        dates,
      ),
    ).toBe('2026-12-30')
  })
})
