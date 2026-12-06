import type { DatesConfig, QualificationResult } from '@/domain/types'

export type MilestoneKind = 'applies' | 'deferral' | 'added' | 'eutrEnd'

export interface Milestone {
  kind: MilestoneKind
  date: string
  /** True for the date that applies to the qualified entity. */
  own: boolean
}

/**
 * Dated milestones relevant to a qualification result, sorted by date.
 * Pure: every date comes from data/rules/dates.json.
 */
export function buildTimeline(result: QualificationResult, dates: DatesConfig): Milestone[] {
  if (result.role === 'out_of_scope') return []
  const list: Milestone[] = [{ kind: 'applies', date: result.applicationDate, own: true }]
  if (result.derived.isEutrProduct) {
    list.push({ kind: 'eutrEnd', date: dates.eutrEnd, own: false })
  }
  if (result.derived.addedProduct && result.applicationDate !== dates.addedProducts) {
    list.push({ kind: 'added', date: dates.addedProducts, own: false })
  }
  return list.sort((a, b) => a.date.localeCompare(b.date))
}

export type Verdict = 'concerned' | 'not_concerned' | 'to_verify'

export function verdictOf(result: QualificationResult): Verdict {
  if (result.role === 'out_of_scope') return 'not_concerned'
  if (result.role === 'to_verify') return 'to_verify'
  return 'concerned'
}
