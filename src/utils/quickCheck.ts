import { db } from '@/db/db'
import { createWorkspace, saveEntity, saveFlow, saveProducts } from '@/db/repositories'
import { uid } from '@/utils/id'
import type { Entity, Flow, Product } from '@/domain/types'

/**
 * Turns the throw-away objects of a quick check into persisted records.
 * With an existing workspace, the flow is added to its first entity (or the entity is created if none).
 */
export async function convertQuickToWorkspace(input: {
  entity: Entity
  flow: Flow
  products: Product[]
  workspaceId?: string
  workspaceName: string
  entityName: string
}): Promise<string> {
  const workspaceId = input.workspaceId ?? (await createWorkspace(input.workspaceName)).id
  const existing = input.workspaceId
    ? await db.entities.where('workspaceId').equals(workspaceId).first()
    : undefined
  const entity: Entity = existing ?? {
    ...input.entity,
    id: uid('ent'),
    workspaceId,
    legalName: input.entityName,
  }
  if (!existing) await saveEntity(entity)

  const idMap = new Map<string, string>()
  const products = input.products.map((product) => {
    const id = uid('prod')
    idMap.set(product.id, id)
    return { ...product, id, workspaceId }
  })
  await saveProducts(products, workspaceId)
  await saveFlow({
    ...input.flow,
    id: uid('flow'),
    workspaceId,
    entityId: entity.id,
    productIds: input.flow.productIds.map((id) => idMap.get(id) ?? id),
  })
  return workspaceId
}
