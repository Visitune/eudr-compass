import { deriveFlowProductStatus } from './classify'
import { dedupeRefs, eutrAnnexMatch, evaluateRules, originRisk } from './evaluator'
import { runPostProcessing } from './post'
import type {
  Entity,
  Flow,
  LegalData,
  LegalRef,
  Product,
  ProductStatus,
  QualificationResult,
  Role,
} from '@/domain/types'

export interface QualifyOptions {
  products?: Product[]
  now?: string
}

function isAddedProduct(product: Product): boolean {
  const classification = product.classification
  if (!classification) return false
  if (classification.matched?.status === 'added' && classification.matched.partial === false) {
    return true
  }
  return classification.reasons.some((reason) => reason.code === 'addedNotYetInForce')
}

export function deriveProductScope(flow: Flow, products: Product[]): ProductStatus {
  if (flow.productStatus) return flow.productStatus
  const linked = products.filter((product) => flow.productIds.includes(product.id))
  if (linked.length === 0) return 'to_verify'
  return deriveFlowProductStatus(linked.map((product) => product.classification?.status ?? 'to_verify'))
}

export function qualify(
  entity: Entity,
  flow: Flow,
  data: LegalData,
  options: QualifyOptions = {},
): QualificationResult {
  const now = options.now ?? new Date().toISOString()
  const products = options.products ?? []
  const linked = products.filter((product) => flow.productIds.includes(product.id))
  const productScope = deriveProductScope(flow, products)

  const risk = originRisk(flow.originCountries, data.countryRisk)
  /* Products of the Annex to Regulation (EU) 995/2010, matched on CN code (data/rules/dates.json).
     Without a usable CN code, wood is assumed to be listed (prudent proxy, unverified). */
  const eutrMatch =
    flow.commodity === 'wood'
      ? eutrAnnexMatch(
          linked.map((product) => product.cn),
          data.dates.eutrAnnex,
        )
      : 'no'
  const isEutrProduct = eutrMatch !== 'no'
  const eutrProxy = eutrMatch === 'unknown'
  const addedProduct = linked.some(isAddedProduct)

  const ctx: Record<string, unknown> = {
    establishment: entity.establishment,
    size: entity.size,
    activity: flow.activity,
    commodity: flow.commodity,
    originRisk: risk,
    productScope,
    addedProduct,
    producesOwnCommodity: flow.producesOwnCommodity,
    exportProductAlreadyCovered: flow.exportProductAlreadyCovered ?? 'unknown',
    supplierUpstreamOperator: flow.supplierUpstreamOperator,
    establishmentRisk: data.countryRisk.low.includes(entity.country.toUpperCase()) ? 'low' : 'other',
    isNaturalPerson: entity.isNaturalPerson === true,
    establishedSmeBy31122024: entity.establishedSmeBy31122024 ?? 'unknown',
  }

  const evaluation = evaluateRules(data.rules.rules, ctx)
  const role = evaluation.role

  const result = runPostProcessing(
    data,
    {
      data,
      entity,
      flow,
      role,
      productStatus: productScope,
      originRisk: risk,
      isEutrProduct,
      eutrProxy,
      addedProduct,
    },
    evaluation.warnings,
  )

  const obligationRefs = data.obligations
    .filter((obligation) => result.obligations.includes(obligation.id))
    .map<LegalRef>((obligation) => obligation.legalRef)
  const dateRef: LegalRef = {
    label: 'Règlement (UE) 2023/1115, art. 38 (dates d’application)',
    ref: '2023/1115 art. 38',
    verified: data.dates.verified,
  }

  const legalRefs = dedupeRefs([...data.rules.legalRefs, dateRef, ...obligationRefs])

  return {
    flowId: flow.id,
    role,
    applicationDate: result.applicationDate,
    obligations: result.obligations,
    mustRegisterInInformationSystem: result.mustRegisterInInformationSystem,
    warnings: result.warnings,
    blocking: result.blocking,
    legalRefs,
    decisionTrace: evaluation.trace,
    rulePackVersion: data.rules.version,
    computedAt: now,
    productStatus: productScope,
    derived: {
      size: entity.size,
      originRisk: risk,
      establishment: entity.establishment,
      activity: flow.activity,
      isEutrProduct,
      addedProduct,
    },
  }
}

export function isRoleDefinitive(role: Role): boolean {
  return role !== 'to_verify'
}
