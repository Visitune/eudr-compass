import type {
  CountryRiskData,
  DatesConfig,
  LegalData,
  Obligation,
  OriginRisk,
  QualificationRule,
  QualificationResult,
  Role,
  RuleCondition,
  Size,
  Tri,
} from '@/domain/types'

export function matchesCondition(condition: RuleCondition, ctx: Record<string, unknown>): boolean {
  const value = ctx[condition.field]
  switch (condition.op) {
    case 'eq':
      return value === condition.value
    case 'ne':
      return value !== condition.value
    case 'in':
      return Array.isArray(condition.value) ? condition.value.includes(String(value)) : false
    case 'notIn':
      return Array.isArray(condition.value) ? !condition.value.includes(String(value)) : true
    default:
      return false
  }
}

export function matchesRule(rule: QualificationRule, ctx: Record<string, unknown>): boolean {
  const { all, any } = rule.when
  const allOk = all ? all.every((c) => matchesCondition(c, ctx)) : true
  const anyOk = any ? any.some((c) => matchesCondition(c, ctx)) : true
  return allOk && anyOk
}

export interface RuleEvaluation {
  role: Role
  ruleId: string
  warnings: string[]
  trace: { ruleId: string; matched: boolean }[]
}

export function evaluateRules(rules: QualificationRule[], ctx: Record<string, unknown>): RuleEvaluation {
  const trace: { ruleId: string; matched: boolean }[] = []
  let selected: QualificationRule | null = null
  for (const rule of rules) {
    const matched = matchesRule(rule, ctx)
    trace.push({ ruleId: rule.id, matched })
    if (matched && !selected) selected = rule
  }
  if (!selected) {
    return { role: 'to_verify', ruleId: 'NO_MATCH', warnings: ['W_NO_RULE'], trace }
  }
  const warnings = [...(selected.then.warnings ?? [])]
  const wif = selected.then.warningsIf
  if (wif && matchesCondition(wif, ctx)) warnings.push(wif.warning)
  return { role: selected.then.role, ruleId: selected.id, warnings, trace }
}

export function originRisk(countries: string[], data: CountryRiskData): OriginRisk {
  const upper = countries.map((c) => c.toUpperCase())
  if (upper.some((c) => data.high.includes(c))) return 'has_high'
  if (upper.length > 0 && upper.every((c) => data.low.includes(c))) return 'all_low'
  return 'mixed_or_standard'
}

export interface ApplicationDateInput {
  role: Role
  size: Size
  commodity: string
  isNaturalPerson?: boolean
  establishedSmeBy31122024?: Tri
  isEutrProduct: boolean
  addedProduct: boolean
}

/**
 * Article 38 as replaced by Regulation (EU) 2025/2650.
 * - added products: 30/12/2027 (override for everyone)
 * - EUTR products: 30/12/2026 (the 2027 deferral excludes them)
 * - downstream operators and traders: 30/12/2026 whatever their size
 * - operators: 30/06/2027 only for natural persons or micro/small undertakings
 *   already established as such by 31/12/2024; otherwise 30/12/2026.
 */
export function computeApplicationDate(input: ApplicationDateInput, dates: DatesConfig): string {
  if (input.addedProduct) return dates.addedProducts
  if (input.isEutrProduct) return dates.default
  if (input.role === 'downstream_operator' || input.role === 'trader') return dates.default
  const isSmallEntity =
    input.isNaturalPerson === true || input.size === 'micro' || input.size === 'small'
  if (isSmallEntity && input.establishedSmeBy31122024 === 'yes') return dates.deferred
  return dates.default
}

export function obligationsForRole(
  obligations: Obligation[],
  role: Role,
  context: { size: Size; supplierUpstreamOperator: Tri },
): Obligation[] {
  if (role === 'out_of_scope' || role === 'to_verify') {
    // No definitive obligation list: return the universal ones only.
    return obligations.filter((o) => o.condition === null && o.appliesTo.includes(role))
  }
  const nonPme = context.size === 'large'
  return obligations.filter((o) => {
    if (!o.appliesTo.includes(role)) return false
    if (o.condition === 'non_pme') return nonPme
    if (o.condition === 'first_downstream') return context.supplierUpstreamOperator !== 'no'
    return true
  })
}

/**
 * Is the flow's wood product listed in the Annex to Regulation (EU) 995/2010?
 * 'unknown' when a linked product has no usable CN code: callers must then assume 'yes'
 * (zero false negatives). A code shorter than a listed prefix (e.g. a 4-digit heading
 * that only partly overlaps the list) also stays 'unknown'.
 */
export function eutrAnnexMatch(
  cnCodes: (string | undefined)[],
  annex: DatesConfig['eutrAnnex'],
): 'yes' | 'no' | 'unknown' {
  if (!annex || cnCodes.length === 0) return 'unknown'
  let unknown = false
  for (const raw of cnCodes) {
    const code = (raw ?? '').replace(/\D/g, '')
    if (code.length < 4) {
      unknown = true
      continue
    }
    if (annex.cnPrefixes.some((prefix) => code.startsWith(prefix))) return 'yes'
    if (annex.cnPrefixes.some((prefix) => prefix.startsWith(code))) unknown = true
  }
  return unknown ? 'unknown' : 'no'
}

export function mustRegister(role: Role, size: Size): boolean {
  if (role === 'operator' || role === 'operator_simplified') return true
  if (role === 'downstream_operator' || role === 'trader') return size === 'large'
  return false
}

export function dedupeRefs(refs: QualificationResult['legalRefs']): QualificationResult['legalRefs'] {
  const seen = new Set<string>()
  return refs.filter((r) => {
    if (seen.has(r.ref)) return false
    seen.add(r.ref)
    return true
  })
}

export function usedRules(data: LegalData): QualificationRule[] {
  return data.rules.rules
}

export type CountryRiskLevel = 'low' | 'standard' | 'high'

/** Article 29 classification of one country (Implementing Regulation (EU) 2025/1093); unlisted = standard. */
export function countryRiskLevel(code: string, data: CountryRiskData): CountryRiskLevel {
  const upper = code.toUpperCase()
  if (data.high.includes(upper)) return 'high'
  if (data.low.includes(upper)) return 'low'
  return 'standard'
}
