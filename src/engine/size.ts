import type { Size, SmeThresholds } from '@/domain/types'

export interface SizeFigures {
  employees: number
  turnover: number
  balanceSheet: number
}

/**
 * Suggested enterprise category: the smallest category whose limits are respected for at least
 * two of the three criteria (Directive 2013/34/EU, Art. 3). Pure; thresholds come from data.
 * Figures are the ones of the whole group when the company is linked to others.
 */
export function suggestSize(figures: SizeFigures, thresholds: SmeThresholds): Size {
  const order: Size[] = ['micro', 'small', 'medium']
  for (const size of order) {
    const limits = thresholds.categories[size]
    const respected = [
      limits.employeesMax !== null && figures.employees <= limits.employeesMax,
      limits.turnoverMax !== null && figures.turnover <= limits.turnoverMax,
      limits.balanceSheetMax !== null && figures.balanceSheet <= limits.balanceSheetMax,
    ].filter(Boolean).length
    if (respected >= 2) return size
  }
  return 'large'
}
