import { describe, expect, it } from 'vitest'
import {
  addBlockingWarningIfKnownOperatorWithoutReference,
  addEutrTransitionWarningIfWood,
  addWarningIfProductScopeToVerify,
  addWarningIfRulesUnverified,
  addWarningIfSupplierUpstreamUnknownForFirstDownstream,
  attachObligationsByRole,
  resolveApplicationDate,
  runPostProcessing,
  setRegistrationFlag,
  type PostContext,
} from '../post'
import { makeEntity, makeFlow, testData } from './fixtures'

function context(overrides: Partial<PostContext> = {}): PostContext {
  return {
    data: testData,
    entity: makeEntity(),
    flow: makeFlow(),
    role: 'operator',
    productStatus: 'in_scope',
    originRisk: 'mixed_or_standard',
    isEutrProduct: false,
    addedProduct: false,
    ...overrides,
  }
}

describe('post-processing steps — PRD §7.5', () => {
  it('attaches obligations to the role and filters non-PME duties', () => {
    const large = attachObligationsByRole(context({ entity: makeEntity({ size: 'large' }) }))
    const medium = attachObligationsByRole(context({ entity: makeEntity({ size: 'medium' }) }))
    expect(large).toContain('OBL_PUBLIC_REPORT')
    expect(medium).not.toContain('OBL_PUBLIC_REPORT')
  })

  it('resolves the application date from the role and the entity', () => {
    expect(
      resolveApplicationDate(
        context({
          entity: makeEntity({ size: 'small', establishedSmeBy31122024: 'yes' }),
        }),
      ),
    ).toBe('2027-06-30')
    expect(
      resolveApplicationDate(
        context({ entity: makeEntity({ size: 'small', establishedSmeBy31122024: 'yes' }), isEutrProduct: true }),
      ),
    ).toBe('2026-12-30')
  })

  it('sets the registration flag according to role and size', () => {
    expect(setRegistrationFlag(context({ role: 'operator', entity: makeEntity({ size: 'micro' }) }))).toBe(
      true,
    )
    expect(
      setRegistrationFlag(context({ role: 'trader', entity: makeEntity({ size: 'medium' }) })),
    ).toBe(false)
    expect(
      setRegistrationFlag(context({ role: 'trader', entity: makeEntity({ size: 'large' }) })),
    ).toBe(true)
  })

  it('warns when the product scope still has to be verified', () => {
    const warnings = new Set<string>()
    addWarningIfProductScopeToVerify(warnings, context({ productStatus: 'to_verify' }))
    expect(warnings.has('W_PRODUCT_TO_VERIFY')).toBe(true)

    const scopedOut = new Set<string>()
    addWarningIfProductScopeToVerify(
      scopedOut,
      context({ productStatus: 'to_verify', role: 'out_of_scope' }),
    )
    expect(scopedOut.has('W_PRODUCT_TO_VERIFY')).toBe(false)
  })

  it('warns about an unknown upstream supplier only for first downstream actors', () => {
    const warnings = new Set<string>()
    addWarningIfSupplierUpstreamUnknownForFirstDownstream(
      warnings,
      context({ role: 'downstream_operator' }),
    )
    expect(warnings.has('W_SUPPLIER_UPSTREAM_UNKNOWN')).toBe(true)

    const operatorWarnings = new Set<string>()
    addWarningIfSupplierUpstreamUnknownForFirstDownstream(
      operatorWarnings,
      context({ role: 'operator' }),
    )
    expect(operatorWarnings.size).toBe(0)
  })

  it('adds the blocking warning when the upstream operator provides no reference', () => {
    const warnings = new Set<string>()
    addBlockingWarningIfKnownOperatorWithoutReference(
      warnings,
      context({ flow: makeFlow({ supplierKnownOperatorWithoutReference: 'yes' }) }),
    )
    expect(warnings.has('W_KNOWN_OPERATOR_NO_REF')).toBe(true)
  })

  it('adds the EUTR transition warning for wood only', () => {
    const warnings = new Set<string>()
    addEutrTransitionWarningIfWood(warnings, context({ isEutrProduct: true }))
    expect(warnings.has('W_EUTR_TRANSITION')).toBe(true)
    expect(warnings.has('W_EUTR_PROXY')).toBe(true)

    const other = new Set<string>()
    addEutrTransitionWarningIfWood(other, context({ isEutrProduct: false }))
    expect(other.size).toBe(0)
  })

  it.each([
    ['yes', 'from_2026_12_30_to_2029', ['W_EUTR_TRANSITION']],
    ['yes', 'unknown', ['W_EUTR_TRANSITION']],
    ['unknown', 'from_2026_12_30_to_2029', ['W_EUTR_TRANSITION']],
    ['no', 'from_2026_12_30_to_2029', []],
    ['yes', 'before_2026_12_30', []],
    ['yes', 'from_2029_12_31', ['W_EUTR_ART3_FROM_2029']],
  ] as const)(
    'EUTR transition: produced before 2023 = %s, placed %s',
    (produced, period, expected) => {
      const warnings = new Set<string>()
      addEutrTransitionWarningIfWood(
        warnings,
        context({
          isEutrProduct: true,
          flow: makeFlow({ timberProducedBefore29062023: produced, timberPlacedPeriod: period }),
        }),
      )
      warnings.delete('W_EUTR_PROXY')
      expect([...warnings]).toEqual(expected)
    },
  )

  it('flags unverified legal data', () => {
    const warnings = new Set<string>()
    const unverified = context({
      data: {
        ...testData,
        annexI: testData.annexI.map((entry) => ({ ...entry, verified: false })),
      },
    })
    addWarningIfRulesUnverified(warnings, unverified)
    expect(warnings.has('W_RULES_UNVERIFIED')).toBe(true)
    expect(warnings.has('W_ANNEX_DATA_UNVERIFIED')).toBe(true)

    const verified = new Set<string>()
    addWarningIfRulesUnverified(
      verified,
      context({
        data: {
          ...testData,
          annexI: testData.annexI.map((entry) => ({ ...entry, verified: true })),
          rules: { ...testData.rules, verified: true },
        },
      }),
    )
    expect(verified.size).toBe(0)
  })

  it('runs the steps declared by the rule pack, in order', () => {
    const result = runPostProcessing(
      testData,
      context({
        role: 'trader',
        flow: makeFlow({
          activity: 'trading',
          supplierKnownOperatorWithoutReference: 'yes',
          supplierUpstreamOperator: 'unknown',
        }),
      }),
      [],
    )
    expect(result.blocking).toBe(true)
    expect(result.warnings).toEqual(
      expect.arrayContaining(['W_KNOWN_OPERATOR_NO_REF', 'W_SUPPLIER_UPSTREAM_UNKNOWN']),
    )
    expect(result.obligations).toContain('OBL_COLLECT_PARTNERS')
    expect(result.mustRegisterInInformationSystem).toBe(true)
  })
})
