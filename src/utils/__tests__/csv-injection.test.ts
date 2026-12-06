import { describe, expect, it } from 'vitest'
import { toCsv } from '../download'

describe('toCsv formula injection guard', () => {
  it('neutralises text cells that start like a spreadsheet formula', () => {
    const csv = toCsv(['name'], [['=HYPERLINK("x")'], ['+1'], ['-2'], ['@SUM(A1)']])
    const lines = csv.replace('﻿', '').split('\r\n').slice(1)
    for (const line of lines) expect(line.replace(/^"/, '').startsWith("'")).toBe(true)
  })

  it('keeps real numbers and plain text unchanged', () => {
    const csv = toCsv(['qty', 'label'], [[-5, 'Cacao']])
    expect(csv.replace('﻿', '').split('\r\n')[1]).toBe('-5;Cacao')
  })
})
