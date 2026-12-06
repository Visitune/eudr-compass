import { db } from './db'
import { appendAuditEntry, GENESIS_HASH, hashEntry, verifyAuditChain } from './audit'
import { nowIso, uid } from '@/utils/id'
import { workspaceBundleSchema } from '@/data/schemas'
import type {
  AuditEntry,
  BomRecord,
  DdsReference,
  DecisionRecord,
  Entity,
  Flow,
  Lot,
  Partner,
  Product,
  Workspace,
  WorkspaceBundle,
} from '@/domain/types'

export async function listWorkspaces(): Promise<Workspace[]> {
  const all = await db.workspaces.toArray()
  return all.sort((a, b) => a.createdAt.localeCompare(b.createdAt))
}

export async function getWorkspace(id: string): Promise<Workspace | undefined> {
  return db.workspaces.get(id)
}

export async function createWorkspace(name: string, clientName?: string): Promise<Workspace> {
  const workspace: Workspace = { id: uid('ws'), name, clientName, createdAt: nowIso() }
  await db.workspaces.add(workspace)
  await appendAuditEntry(workspace.id, 'workspace.create', { name, clientName })
  return workspace
}

export async function updateWorkspace(
  id: string,
  changes: { name?: string; clientName?: string },
): Promise<void> {
  await db.workspaces.update(id, changes)
  await appendAuditEntry(id, 'workspace.update', changes)
}

export async function deleteWorkspace(id: string): Promise<void> {
  await db.transaction(
    'rw',
    [
      db.workspaces,
      db.entities,
      db.flows,
      db.products,
      db.partners,
      db.lots,
      db.references,
      db.decisions,
      db.boms,
      db.audit,
    ],
    async () => {
      const tables = [
        db.entities,
        db.flows,
        db.products,
        db.partners,
        db.lots,
        db.references,
        db.decisions,
        db.boms,
        db.audit,
      ] as const
      for (const table of tables) {
        const keys = await table.where('workspaceId').equals(id).primaryKeys()
        await table.bulkDelete(keys as string[])
      }
      await db.workspaces.delete(id)
    },
  )
}

async function audit(workspaceId: string, action: string, payload: unknown): Promise<void> {
  await appendAuditEntry(workspaceId, action, payload)
}

export async function saveEntity(entity: Entity): Promise<Entity> {
  await db.entities.put(entity)
  await audit(entity.workspaceId, 'entity.save', { id: entity.id, legalName: entity.legalName })
  return entity
}

export async function deleteEntity(id: string, workspaceId: string): Promise<void> {
  await db.entities.delete(id)
  await audit(workspaceId, 'entity.delete', { id })
}

export async function saveFlow(flow: Flow): Promise<Flow> {
  await db.flows.put(flow)
  await audit(flow.workspaceId, 'flow.save', { id: flow.id, activity: flow.activity, commodity: flow.commodity })
  return flow
}

export async function deleteFlow(id: string, workspaceId: string): Promise<void> {
  await db.flows.delete(id)
  await audit(workspaceId, 'flow.delete', { id })
}

export async function saveProduct(product: Product): Promise<Product> {
  await db.products.put(product)
  await audit(product.workspaceId, 'product.save', { id: product.id, sku: product.sku })
  return product
}

export async function saveProducts(products: Product[], workspaceId: string): Promise<void> {
  if (products.length === 0) return
  await db.products.bulkPut(products)
  await audit(workspaceId, 'product.import', { count: products.length })
}

export async function deleteProduct(id: string, workspaceId: string): Promise<void> {
  await db.products.delete(id)
  await audit(workspaceId, 'product.delete', { id })
}

export async function savePartner(partner: Partner): Promise<Partner> {
  await db.partners.put(partner)
  await audit(partner.workspaceId, 'partner.save', { id: partner.id, kind: partner.kind })
  return partner
}

export async function deletePartner(id: string, workspaceId: string): Promise<void> {
  await db.partners.delete(id)
  await audit(workspaceId, 'partner.delete', { id })
}

export async function saveLot(lot: Lot): Promise<Lot> {
  await db.lots.put(lot)
  await audit(lot.workspaceId, 'lot.save', { id: lot.id })
  return lot
}

export async function deleteLot(id: string, workspaceId: string): Promise<void> {
  await db.lots.delete(id)
  await audit(workspaceId, 'lot.delete', { id })
}

export async function saveReference(reference: DdsReference): Promise<DdsReference> {
  await db.references.put(reference)
  await audit(reference.workspaceId, 'reference.save', { id: reference.id, kind: reference.kind })
  return reference
}

export async function deleteReference(id: string, workspaceId: string): Promise<void> {
  await db.references.delete(id)
  await audit(workspaceId, 'reference.delete', { id })
}

export async function saveDecision(decision: DecisionRecord): Promise<DecisionRecord> {
  await db.decisions.put(decision)
  await audit(decision.workspaceId, 'decision.save', {
    id: decision.id,
    type: decision.type,
    flowId: decision.flowId,
  })
  return decision
}

async function bundleTables(workspaceId: string) {
  const [entities, flows, products, partners, lots, references, decisions, audit, boms] = await Promise.all([
    db.entities.where('workspaceId').equals(workspaceId).toArray(),
    db.flows.where('workspaceId').equals(workspaceId).toArray(),
    db.products.where('workspaceId').equals(workspaceId).toArray(),
    db.partners.where('workspaceId').equals(workspaceId).toArray(),
    db.lots.where('workspaceId').equals(workspaceId).toArray(),
    db.references.where('workspaceId').equals(workspaceId).toArray(),
    db.decisions.where('workspaceId').equals(workspaceId).toArray(),
    db.audit.where('workspaceId').equals(workspaceId).toArray(),
    db.boms.where('workspaceId').equals(workspaceId).toArray(),
  ])
  return { entities, flows, products, partners, lots, references, decisions, audit, boms }
}

export async function exportWorkspaceBundle(
  workspaceId: string,
  disclaimer?: string,
): Promise<WorkspaceBundle> {
  const workspace = await db.workspaces.get(workspaceId)
  if (!workspace) throw new Error('WORKSPACE_NOT_FOUND')
  const tables = await bundleTables(workspaceId)
  return {
    format: 'eudr-compass/workspace@1',
    exportedAt: nowIso(),
    disclaimer,
    workspace,
    entities: tables.entities,
    flows: tables.flows,
    products: tables.products,
    partners: tables.partners,
    lots: tables.lots,
    references: tables.references,
    decisions: tables.decisions,
    boms: tables.boms,
    audit: tables.audit.sort((a, b) => (a.seq ?? 0) - (b.seq ?? 0)),
  }
}

export async function importWorkspaceBundle(raw: unknown): Promise<Workspace> {
  const parsed = workspaceBundleSchema.parse(raw)
  const bundle = parsed as unknown as WorkspaceBundle

  const chain = await verifyAuditChain(bundle.audit)
  if (!chain.ok) throw new Error('AUDIT_CHAIN_BROKEN')

  const existing = await db.workspaces.get(bundle.workspace.id)
  const workspaceId = existing ? uid('ws') : bundle.workspace.id
  const workspace: Workspace = {
    ...bundle.workspace,
    id: workspaceId,
    name: existing ? `${bundle.workspace.name} (import)` : bundle.workspace.name,
  }

  const entityMap = new Map(bundle.entities.map((entity) => [entity.id, uid('ent')]))
  const productMap = new Map(bundle.products.map((product) => [product.id, uid('prd')]))
  const partnerMap = new Map(bundle.partners.map((partner) => [partner.id, uid('par')]))
  const lotMap = new Map(bundle.lots.map((lot) => [lot.id, uid('lot')]))

  const entities: Entity[] = bundle.entities.map((entity) => ({
    ...entity,
    id: entityMap.get(entity.id)!,
    workspaceId,
  }))
  const products: Product[] = bundle.products.map((product) => ({
    ...product,
    id: productMap.get(product.id)!,
    workspaceId,
  }))
  const partners: Partner[] = bundle.partners.map((partner) => ({
    ...partner,
    id: partnerMap.get(partner.id)!,
    workspaceId,
  }))
  const flows: Flow[] = bundle.flows.map((flow) => ({
    ...flow,
    id: uid('flow'),
    workspaceId,
    entityId: entityMap.get(flow.entityId) ?? flow.entityId,
    productIds: flow.productIds.map((id) => productMap.get(id) ?? id),
  }))
  const lots: Lot[] = bundle.lots.map((lot) => ({
    ...lot,
    id: lotMap.get(lot.id)!,
    workspaceId,
    productId: productMap.get(lot.productId) ?? lot.productId,
    supplierId: lot.supplierId ? partnerMap.get(lot.supplierId) : undefined,
    customerId: lot.customerId ? partnerMap.get(lot.customerId) : undefined,
  }))
  const references: DdsReference[] = bundle.references.map((reference) => ({
    ...reference,
    id: uid('ref'),
    workspaceId,
    lotId: lotMap.get(reference.lotId) ?? reference.lotId,
  }))
  const decisions: DecisionRecord[] = bundle.decisions.map((decision) => ({
    ...decision,
    id: uid('dec'),
    workspaceId,
    flowId: decision.flowId,
  }))

  const boms: BomRecord[] = (bundle.boms ?? []).map((bom) => ({ ...bom, id: uid('bom'), workspaceId }))

  const audit: AuditEntry[] = []
  let prevHash = GENESIS_HASH
  const sorted = [...bundle.audit].sort((a, b) => (a.seq ?? 0) - (b.seq ?? 0))
  for (let i = 0; i < sorted.length; i += 1) {
    const base = {
      id: uid('aud'),
      workspaceId,
      ts: sorted[i].ts,
      actor: sorted[i].actor,
      action: sorted[i].action,
      payload: sorted[i].payload,
      seq: i + 1,
    }
    const hash = await hashEntry(prevHash, base)
    audit.push({ ...base, prevHash, hash })
    prevHash = hash
  }

  await db.transaction(
    'rw',
    [
      db.workspaces,
      db.entities,
      db.flows,
      db.products,
      db.partners,
      db.lots,
      db.references,
      db.decisions,
      db.boms,
      db.audit,
    ],
    async () => {
      await db.workspaces.add(workspace)
      await db.entities.bulkAdd(entities)
      await db.products.bulkAdd(products)
      await db.partners.bulkAdd(partners)
      await db.flows.bulkAdd(flows)
      await db.lots.bulkAdd(lots)
      await db.references.bulkAdd(references)
      await db.decisions.bulkAdd(decisions)
      await db.boms.bulkAdd(boms)
      await db.audit.bulkAdd(audit)
    },
  )

  return workspace
}

/** Replaces the stored bill of materials of each SKU found in `groups`. */
export async function saveBoms(
  workspaceId: string,
  groups: { sku: string; lines: BomRecord['lines'] }[],
): Promise<void> {
  if (groups.length === 0) return
  await db.transaction('rw', db.boms, async () => {
    for (const group of groups) {
      await db.boms.where('workspaceId').equals(workspaceId).and((b) => b.sku === group.sku).delete()
    }
    await db.boms.bulkAdd(groups.map((group) => ({ ...group, id: uid('bom'), workspaceId })))
  })
  await audit(workspaceId, 'bom.import', { count: groups.length })
}

export async function clearBoms(workspaceId: string): Promise<void> {
  await db.boms.where('workspaceId').equals(workspaceId).delete()
  await audit(workspaceId, 'bom.clear', {})
}
