import type {
  Entity,
  Flow,
  LegalData,
  OriginRisk,
  ProductStatus,
  Role,
} from '@/domain/types'
import { computeApplicationDate, mustRegister, obligationsForRole } from '../evaluator'

/**
 * Named post-processing steps of the rule pack (`data/rules/qualification.json`,
 * `postProcessing`). Each one is pure and independently testable.
 */
export interface PostContext {
  data: LegalData
  entity: Entity
  flow: Flow
  role: Role
  productStatus: ProductStatus
  originRisk: OriginRisk
  isEutrProduct: boolean
  /** True when the Annex match could not be made on a CN code (prudent assumption). */
  eutrProxy?: boolean
  addedProduct: boolean
}

export function attachObligationsByRole(ctx: PostContext): string[] {
  return obligationsForRole(ctx.data.obligations, ctx.role, {
    size: ctx.entity.size,
    supplierUpstreamOperator: ctx.flow.supplierUpstreamOperator,
  }).map((obligation) => obligation.id)
}

export function resolveApplicationDate(ctx: PostContext): string {
  return computeApplicationDate(
    {
      role: ctx.role,
      size: ctx.entity.size,
      commodity: ctx.flow.commodity,
      isNaturalPerson: ctx.entity.isNaturalPerson,
      establishedSmeBy31122024: ctx.entity.establishedSmeBy31122024,
      isEutrProduct: ctx.isEutrProduct,
      addedProduct: ctx.addedProduct,
    },
    ctx.data.dates,
  )
}

export function setRegistrationFlag(ctx: PostContext): boolean {
  return mustRegister(ctx.role, ctx.entity.size)
}

export function addWarningIfProductScopeToVerify(warnings: Set<string>, ctx: PostContext): void {
  if (ctx.productStatus === 'to_verify' && ctx.role !== 'out_of_scope') {
    warnings.add('W_PRODUCT_TO_VERIFY')
  }
}

export function addWarningIfSupplierUpstreamUnknownForFirstDownstream(
  warnings: Set<string>,
  ctx: PostContext,
): void {
  const downstream = ctx.role === 'downstream_operator' || ctx.role === 'trader'
  if (downstream && ctx.flow.supplierUpstreamOperator === 'unknown') {
    warnings.add('W_SUPPLIER_UPSTREAM_UNKNOWN')
  }
}

export function addBlockingWarningIfKnownOperatorWithoutReference(
  warnings: Set<string>,
  ctx: PostContext,
): void {
  if (ctx.flow.supplierKnownOperatorWithoutReference === 'yes') {
    warnings.add('W_KNOWN_OPERATOR_NO_REF')
  }
}

/**
 * Reg. 2023/1115 Art. 37: Reg. 995/2010 keeps applying until 31/12/2029 to timber produced
 * before 29/06/2023 AND placed on the market from 30/12/2026 (Art. 37(2)); the same timber
 * placed on the market from 31/12/2029 must comply with Art. 3 (Art. 37(3)).
 * Unknown answers keep the warning (zero false negatives).
 */
export function addEutrTransitionWarningIfWood(warnings: Set<string>, ctx: PostContext): void {
  if (!ctx.isEutrProduct) return
  if (ctx.eutrProxy !== false) warnings.add('W_EUTR_PROXY')
  const produced = ctx.flow.timberProducedBefore29062023 ?? 'unknown'
  const period = ctx.flow.timberPlacedPeriod ?? 'unknown'
  if (produced === 'no') return
  if (period === 'before_2026_12_30') return
  if (period === 'from_2029_12_31') {
    warnings.add('W_EUTR_ART3_FROM_2029')
    return
  }
  warnings.add('W_EUTR_TRANSITION')
}

/**
 * Commission notice C/2026/3896 (§3): products placed on the market during the transition
 * period are not subject to the Regulation further down the chain. Keep the evidence.
 */
export function addWarningTransitionStockForDownstream(warnings: Set<string>, ctx: PostContext): void {
  if (ctx.role === 'downstream_operator' || ctx.role === 'trader') warnings.add('W_TRANSITION_STOCK')
}

export function addWarningIfRulesUnverified(warnings: Set<string>, ctx: PostContext): void {
  if (!ctx.data.rules.verified) warnings.add('W_RULES_UNVERIFIED')
  /* Every annex entry must be verified: one unverified row is enough to hide a risk. */
  const annexVerified = ctx.data.annexI.every((entry) => entry.verified)
  if (!annexVerified && ctx.productStatus !== 'out_of_scope') {
    warnings.add('W_ANNEX_DATA_UNVERIFIED')
  }
}

/** Runs every post-processing step in the order declared by the rule pack. */
export function runPostProcessing(
  data: LegalData,
  ctx: PostContext,
  baseWarnings: string[],
): {
  warnings: string[]
  obligations: string[]
  applicationDate: string
  mustRegisterInInformationSystem: boolean
  blocking: boolean
} {
  const warnings = new Set(baseWarnings)
  const steps: Record<string, () => void> = {
    attachObligationsByRole: () => undefined,
    computeApplicationDate: () => undefined,
    setRegistrationFlag: () => undefined,
    addWarningIfProductScopeToVerify: () => addWarningIfProductScopeToVerify(warnings, ctx),
    addWarningIfSupplierUpstreamUnknownForFirstDownstream: () =>
      addWarningIfSupplierUpstreamUnknownForFirstDownstream(warnings, ctx),
    addBlockingWarningIfKnownOperatorWithoutReference: () =>
      addBlockingWarningIfKnownOperatorWithoutReference(warnings, ctx),
    addEutrTransitionWarningIfWood: () => addEutrTransitionWarningIfWood(warnings, ctx),
    addWarningTransitionStockForDownstream: () => addWarningTransitionStockForDownstream(warnings, ctx),
    addWarningIfRulesUnverified: () => addWarningIfRulesUnverified(warnings, ctx),
  }
  for (const step of data.rules.postProcessing) {
    steps[step]?.()
  }
  return {
    warnings: [...warnings],
    obligations: attachObligationsByRole(ctx),
    applicationDate: resolveApplicationDate(ctx),
    mustRegisterInInformationSystem: setRegistrationFlag(ctx),
    blocking: warnings.has('W_KNOWN_OPERATOR_NO_REF'),
  }
}
