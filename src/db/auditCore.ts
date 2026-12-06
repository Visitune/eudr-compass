import type { AuditEntry } from '@/domain/types'
import { canonicalJson } from '@/utils/canonical'
import { sha256Hex } from '@/utils/sha256'

/**
 * Pure audit-chain helpers.
 * Kept free of Dexie so they can be tested without IndexedDB.
 */

export const GENESIS_HASH = 'GENESIS'

export type AuditBase = Omit<AuditEntry, 'prevHash' | 'hash'>

export function auditContent(entry: AuditBase): string {
  return canonicalJson({
    id: entry.id,
    ts: entry.ts,
    actor: entry.actor,
    action: entry.action,
    payload: entry.payload,
  })
}

export async function hashEntry(prevHash: string, entry: AuditBase): Promise<string> {
  return sha256Hex(`${prevHash}${auditContent(entry)}`)
}

export interface ChainVerification {
  ok: boolean
  checked: number
  brokenAt?: string
}

/** Tamper-evident check: recompute every hash in sequence order. */
export async function verifyAuditChain(entries: AuditEntry[]): Promise<ChainVerification> {
  const ordered = [...entries].sort((a, b) => (a.seq ?? 0) - (b.seq ?? 0))
  let prevHash = GENESIS_HASH
  for (const entry of ordered) {
    if (entry.prevHash !== prevHash) return { ok: false, checked: ordered.length, brokenAt: entry.id }
    const expected = await hashEntry(prevHash, entry)
    if (expected !== entry.hash) return { ok: false, checked: ordered.length, brokenAt: entry.id }
    prevHash = entry.hash
  }
  return { ok: true, checked: ordered.length }
}
