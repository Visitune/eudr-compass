import { describe, expect, it } from 'vitest'
import { legalData } from '@/data'
import { qualify } from '../qualify'
import { buildTimeline, verdictOf } from '../timeline'
import { makeEntity, makeFlow } from './fixtures'

describe('timeline and verdict', () => {
  it('puts the applicable date first and keeps downstream operators on 30/12/2026', () => {
    const result = qualify(
      makeEntity({ size: 'small', establishedSmeBy31122024: 'yes' }),
      makeFlow({ activity: 'downstream_processing', productStatus: 'in_scope' }),
      legalData,
    )
    const timeline = buildTimeline(result, legalData.dates)
    expect(timeline[0]).toMatchObject({ kind: 'applies', own: true, date: legalData.dates.default })
    expect(verdictOf(result)).toBe('concerned')
  })

  it('shows no deadline when the product is out of scope', () => {
    const result = qualify(makeEntity(), makeFlow({ productStatus: 'out_of_scope' }), legalData)
    expect(buildTimeline(result, legalData.dates)).toEqual([])
    expect(verdictOf(result)).toBe('not_concerned')
  })

  it('stays prudent when the product scope is unknown', () => {
    const result = qualify(makeEntity(), makeFlow({ productStatus: 'to_verify' }), legalData)
    expect(verdictOf(result)).not.toBe('not_concerned')
  })
})
