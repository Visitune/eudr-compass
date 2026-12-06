import { describe, expect, it } from 'vitest'
import { toCsv } from '../download'
import { workspaceBundleSchema } from '@/data/schemas'

describe('CSV export', () => {
  it('starts with a UTF-8 BOM and uses semicolons', () => {
    const csv = toCsv(['sku', 'label'], [['A-1', 'Chocolat']])
    expect(csv.startsWith('\uFEFF')).toBe(true)
    expect(csv).toContain('sku;label')
    expect(csv).toContain('A-1;Chocolat')
    expect(csv).toContain('\r\n')
  })

  it('escapes separators, quotes and newlines', () => {
    const csv = toCsv(['a', 'b'], [['x;y', 'il a dit "oui"']])
    expect(csv).toContain('"x;y";"il a dit ""oui"""')
  })

  it('prefixes the disclaimer as a comment line so re-imports ignore it', () => {
    const csv = toCsv(['sku'], [['A-1']], 'Aide à la décision, ne constitue pas un conseil juridique')
    const lines = csv.replace('\uFEFF', '').split('\r\n')
    expect(lines[0]).toBe('# Aide à la décision, ne constitue pas un conseil juridique')
    expect(lines[1]).toBe('sku')
  })

  it('keeps the note optional', () => {
    const lines = toCsv(['sku'], [['A-1']]).replace('\uFEFF', '').split('\r\n')
    expect(lines[0]).toBe('sku')
  })
})

describe('workspace bundle schema', () => {
  it('accepts an optional disclaimer and keeps older backups valid', () => {
    const base = {
      format: 'eudr-compass/workspace@1' as const,
      exportedAt: '2026-12-06T00:00:00.000Z',
      workspace: { id: 'ws_1', name: 'Test', createdAt: '2026-12-06T00:00:00.000Z' },
      entities: [],
      flows: [],
      products: [],
      partners: [],
      lots: [],
      references: [],
      decisions: [],
      audit: [],
    }
    expect(workspaceBundleSchema.safeParse(base).success).toBe(true)
    expect(
      workspaceBundleSchema.safeParse({ ...base, disclaimer: 'Aide à la décision' }).success,
    ).toBe(true)
  })
})
