import { describe, expect, it } from 'vitest'
import { GENESIS_HASH, hashEntry, verifyAuditChain } from '@/db/auditCore'
import { sha256Hex, sha256Sync } from '@/utils/sha256'
import type { AuditEntry } from '@/domain/types'

const SHA_ABC = 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'

async function buildChain(payloads: unknown[]): Promise<AuditEntry[]> {
  const entries: AuditEntry[] = []
  let prevHash = GENESIS_HASH
  for (let index = 0; index < payloads.length; index += 1) {
    const base = {
      id: `aud_${index + 1}`,
      workspaceId: 'ws_test',
      ts: `2026-12-0${index + 1}T10:00:00.000Z`,
      actor: 'local',
      action: 'test.write',
      payload: payloads[index],
      seq: index + 1,
    }
    const hash = await hashEntry(prevHash, base)
    entries.push({ ...base, prevHash, hash })
    prevHash = hash
  }
  return entries
}

describe('SHA-256', () => {
  it('matches the FIPS 180-2 test vector "abc"', async () => {
    expect(sha256Sync('abc')).toBe(SHA_ABC)
    expect(await sha256Hex('abc')).toBe(SHA_ABC)
  })

  it('produces the same digest for the empty string as the reference vector', () => {
    expect(sha256Sync('')).toBe(
      'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    )
  })

  it('handles inputs longer than one block', () => {
    const long = 'a'.repeat(1000)
    expect(sha256Sync(long)).toHaveLength(64)
    expect(sha256Sync(long)).not.toBe(sha256Sync(`${long}b`))
  })
})

describe('audit hash chain', () => {
  it('accepts an untouched chain', async () => {
    const entries = await buildChain([{ a: 1 }, { b: 2 }, { c: 3 }])
    const result = await verifyAuditChain(entries)
    expect(result.ok).toBe(true)
    expect(result.checked).toBe(3)
  })

  it('accepts an empty chain', async () => {
    expect(await verifyAuditChain([])).toEqual({ ok: true, checked: 0 })
  })

  it('detects a modified payload', async () => {
    const entries = await buildChain([{ amount: 10 }, { amount: 20 }])
    entries[1] = { ...entries[1], payload: { amount: 999 } }
    const result = await verifyAuditChain(entries)
    expect(result.ok).toBe(false)
    expect(result.brokenAt).toBe('aud_2')
  })

  it('detects a missing middle entry through prevHash mismatch', async () => {
    const entries = await buildChain([{ a: 1 }, { b: 2 }, { c: 3 }])
    const tampered = [entries[0], entries[2]]
    const result = await verifyAuditChain(tampered)
    expect(result.ok).toBe(false)
    expect(result.brokenAt).toBe('aud_3')
  })

  it('is order independent because entries carry their sequence', async () => {
    const entries = await buildChain([{ a: 1 }, { b: 2 }])
    const result = await verifyAuditChain([entries[1], entries[0]])
    expect(result.ok).toBe(true)
  })
})
