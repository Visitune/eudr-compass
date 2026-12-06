import Dexie, { type Table } from 'dexie'
import type {
  AuditEntry,
  DecisionRecord,
  DdsReference,
  Entity,
  Flow,
  Lot,
  Partner,
  Product,
  Workspace,
} from '@/domain/types'

export class AppDatabase extends Dexie {
  workspaces!: Table<Workspace, string>
  entities!: Table<Entity, string>
  flows!: Table<Flow, string>
  products!: Table<Product, string>
  partners!: Table<Partner, string>
  lots!: Table<Lot, string>
  references!: Table<DdsReference, string>
  decisions!: Table<DecisionRecord, string>
  audit!: Table<AuditEntry, string>

  constructor() {
    super('eudr-compass')
    this.version(1).stores({
      workspaces: 'id, name, createdAt',
      entities: 'id, workspaceId',
      flows: 'id, workspaceId, entityId',
      products: 'id, workspaceId, sku',
      partners: 'id, workspaceId, kind',
      lots: 'id, workspaceId, productId',
      references: 'id, workspaceId, lotId',
      decisions: 'id, workspaceId, createdAt',
      audit: 'id, workspaceId, ts, seq',
    })
  }
}

export const db = new AppDatabase()
