import type { Citation, LegalData, Obligation, ProductResult, QualificationResult } from '@/domain/types'

/**
 * Which provisions justify a result. Pure and deterministic: whatever path the user followed
 * (any role, out of scope, to verify…), the same inputs always yield the same, non-empty list.
 * Extracts and links live in data/legal/citations.json (built from sources-legales/).
 */
export const WARNING_CITATIONS: Record<string, string[]> = {
  W_NON_EU_ART7: ['ART7'],
  W_NON_EU_PRODUCER: ['ART7', 'DEF_15BIS'],
  W_SIMPLIFIED_NOT_ELIGIBLE: ['DEF_15BIS', 'ART29', 'REG_2025_1093'],
  W_EXPORT_COVERED: ['DEF_15TER'],
  W_PRODUCT_TO_VERIFY: ['ANNEXE_I'],
  W_SUPPLIER_UPSTREAM_UNKNOWN: ['ART5'],
  W_KNOWN_OPERATOR_NO_REF: ['ART3', 'ART5'],
  W_EUTR_TRANSITION: ['ART37', 'EUTR_ANNEXE', 'NOTICE_BOIS'],
  W_EUTR_ART3_FROM_2029: ['ART37', 'NOTICE_BOIS'],
  W_EUTR_PROXY: ['EUTR_ANNEXE', 'ART38'],
  W_TRANSITION_STOCK: ['NOTICE_TRANSITION'],
  W_ANNEX_DATA_UNVERIFIED: ['ANNEXE_I'],
  W_RULES_UNVERIFIED: [],
  W_NO_RULE: [],
}

const ROLE_CITATIONS: Record<string, string[]> = {
  operator: ['DEF_15', 'ART4', 'ART8'],
  operator_simplified: ['DEF_15', 'DEF_15BIS', 'ART4A', 'ANNEXE_III'],
  downstream_operator: ['DEF_15TER', 'ART5'],
  trader: ['DEF_17', 'ART5'],
  out_of_scope: ['ART1'],
  to_verify: ['DEF_15', 'DEF_15BIS', 'DEF_15TER', 'DEF_17', 'ART7'],
}

export interface CitationInput {
  role: QualificationResult['role']
  warnings: string[]
  obligations: string[]
  derived: Pick<QualificationResult['derived'], 'isEutrProduct' | 'originRisk'> &
    Partial<QualificationResult['derived']>
}

export function citationIdsFor(input: CitationInput, obligations: Obligation[]): string[] {
  const ids = new Set<string>([
    /* Always: scope, placing on the market, size category, application date. */
    'ART1', 'ANNEXE_I', 'DEF_16_18', 'DEF_30', 'DIR_ART3', 'DIR_2775', 'REG_2026_2102', 'ART38', 'AMEND_ART38',
  ])
  for (const id of ROLE_CITATIONS[input.role] ?? []) ids.add(id)
  for (const warning of input.warnings) for (const id of WARNING_CITATIONS[warning] ?? []) ids.add(id)
  for (const obligation of obligations) {
    if (input.obligations.includes(obligation.id)) for (const id of obligation.citations) ids.add(id)
  }
  if (input.derived.isEutrProduct) for (const id of ['ART37', 'EUTR_ANNEXE', 'NOTICE_BOIS']) ids.add(id)
  if (input.derived.originRisk !== undefined) {
    ids.add('ART29')
    ids.add('REG_2025_1093')
  }
  if (input.role === 'trader' || input.role === 'downstream_operator') ids.add('NOTICE_TRANSITION')
  return [...ids]
}

/** Citations of a result, in the order of data/legal/citations.json. Unknown ids are reported, never dropped silently. */
export function citationsFor(
  result: Pick<QualificationResult, 'role' | 'warnings' | 'obligations'> & { derived: CitationInput['derived'] },
  data: Pick<LegalData, 'citations' | 'obligations'>,
): { citations: Citation[]; missing: string[] } {
  const wanted = citationIdsFor(result, data.obligations)
  const byId = new Map(data.citations.map((citation) => [citation.id, citation]))
  const citations = data.citations.filter((citation) => wanted.includes(citation.id))
  const missing = wanted.filter((id) => !byId.has(id))
  return { citations, missing }
}

/** Annex I lines that were actually matched for the linked products (exact CN line + its source). */
export function annexLinesFor(products: { label: string; cn?: string; classification?: ProductResult }[]) {
  return products
    .filter((product) => product.classification?.matched)
    .map((product) => ({
      product: product.label,
      cn: product.cn ?? '',
      matched: product.classification!.matched!,
      status: product.classification!.status,
      referenceDate: product.classification!.referenceDate,
    }))
}
