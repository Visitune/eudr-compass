import type { AuditEntry } from '@/domain/types'
import { nowIso, uid } from '@/utils/id'
import { db } from './db'
import {
  GENESIS_HASH,
  auditContent,
  hashEntry,
  verifyAuditChain,
  type ChainVerification,
} from './auditCore'

export { GENESIS_HASH, auditContent, hashEntry, verifyAuditChain }
export type { ChainVerification }

export async function appendAuditEntry(
  workspaceId: string,
  action: string,
  payload: unknown,
  actor = 'local',
): Promise<AuditEntry> {
  return db.transaction('rw', db.audit, async () => {
    const entries = await db.audit.where('workspaceId').equals(workspaceId).toArray()
    entries.sort((a, b) => (a.seq ?? 0) - (b.seq ?? 0))
    const last = entries[entries.length - 1]
    const seq = (last?.seq ?? 0) + 1
    const prevHash = last?.hash ?? GENESIS_HASH
    const base = {
      id: uid('aud'),
      workspaceId,
      ts: nowIso(),
      actor,
      action,
      payload,
      seq,
    }
    const hash = await hashEntry(prevHash, base)
    const entry: AuditEntry = { ...base, prevHash, hash }
    await db.audit.add(entry)
    return entry
  })
}

export async function verifyWorkspaceChain(workspaceId: string): Promise<ChainVerification> {
  const entries = await db.audit.where('workspaceId').equals(workspaceId).toArray()
  return verifyAuditChain(entries)
}
