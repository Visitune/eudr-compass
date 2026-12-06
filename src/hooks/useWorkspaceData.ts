import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/db/db'
import type {
  AuditEntry,
  DdsReference,
  DecisionRecord,
  Entity,
  Flow,
  Lot,
  Partner,
  Product,
  Workspace,
} from '@/domain/types'

export interface WorkspaceData {
  workspace?: Workspace
  entities: Entity[]
  flows: Flow[]
  products: Product[]
  partners: Partner[]
  lots: Lot[]
  references: DdsReference[]
  decisions: DecisionRecord[]
  audit: AuditEntry[]
}

export function useWorkspaceData(workspaceId?: string): WorkspaceData {
  const workspace = useLiveQuery(
    async () => (workspaceId ? db.workspaces.get(workspaceId) : undefined),
    [workspaceId],
  )
  const entities = useLiveQuery(
    () => (workspaceId ? db.entities.where('workspaceId').equals(workspaceId).toArray() : []),
    [workspaceId],
    [],
  )
  const flows = useLiveQuery(
    () => (workspaceId ? db.flows.where('workspaceId').equals(workspaceId).toArray() : []),
    [workspaceId],
    [],
  )
  const products = useLiveQuery(
    () => (workspaceId ? db.products.where('workspaceId').equals(workspaceId).toArray() : []),
    [workspaceId],
    [],
  )
  const partners = useLiveQuery(
    () => (workspaceId ? db.partners.where('workspaceId').equals(workspaceId).toArray() : []),
    [workspaceId],
    [],
  )
  const lots = useLiveQuery(
    () => (workspaceId ? db.lots.where('workspaceId').equals(workspaceId).toArray() : []),
    [workspaceId],
    [],
  )
  const references = useLiveQuery(
    () => (workspaceId ? db.references.where('workspaceId').equals(workspaceId).toArray() : []),
    [workspaceId],
    [],
  )
  const decisions = useLiveQuery(
    () => (workspaceId ? db.decisions.where('workspaceId').equals(workspaceId).toArray() : []),
    [workspaceId],
    [],
  )
  const audit = useLiveQuery(
    () => (workspaceId ? db.audit.where('workspaceId').equals(workspaceId).toArray() : []),
    [workspaceId],
    [],
  )

  return {
    workspace,
    entities,
    flows,
    products,
    partners,
    lots,
    references,
    decisions,
    audit,
  }
}
