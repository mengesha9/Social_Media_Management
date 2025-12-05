import { FlaggedActionRecord } from "@/types/flagged-action"
import { actionsTable, agentsTable, db, eq, usersTable } from "@squib/db"
import { and, count, desc, inArray } from "drizzle-orm"
import { alias } from "drizzle-orm/pg-core"

export type FlaggedActionsQuery = {
  page?: number
  pageSize?: number
  client?: "twitter" | "linkedin" | "reddit"
  types?: FlaggedActionRecord["type"][]
}

export type FlaggedActionsResult = {
  actions: FlaggedActionRecord[]
  totalCount: number
  page: number
  pageSize: number
}

const DEFAULT_PAGE = 1
const DEFAULT_PAGE_SIZE = 10
const MAX_PAGE_SIZE = 50

export async function getFlaggedActions({
  page = DEFAULT_PAGE,
  pageSize = DEFAULT_PAGE_SIZE,
  client,
  types,
}: FlaggedActionsQuery = {}): Promise<FlaggedActionsResult> {
  const safePage = Math.max(1, Number.isFinite(page) ? Math.trunc(page) : DEFAULT_PAGE)
  const safePageSize = Math.min(
    MAX_PAGE_SIZE,
    Math.max(1, Number.isFinite(pageSize) ? Math.trunc(pageSize) : DEFAULT_PAGE_SIZE),
  )

  const flaggedByAlias = alias(usersTable, "flagged_by_user")
  const ownerAlias = alias(usersTable, "agent_owner_user")

  const filters = [
    eq(actionsTable.status, "flagged" as const),
    ...(client ? [eq(agentsTable.client, client)] : []),
    ...(types && types.length > 0 ? [inArray(actionsTable.type, types)] : []),
  ]

  const whereClause = filters.length > 1 ? and(...filters) : filters[0]

  const [countRow] = await db
    .select({ value: count() })
    .from(actionsTable)
    .innerJoin(agentsTable, eq(actionsTable.agentId, agentsTable.id))
    .where(whereClause)

  const rows = await db
    .select({
      action: actionsTable,
      agentName: agentsTable.name,
      agentClient: agentsTable.client,
      ownerId: ownerAlias.id,
      ownerName: ownerAlias.fullName,
      ownerEmail: ownerAlias.email,
      flaggedById: flaggedByAlias.id,
      flaggedByName: flaggedByAlias.fullName,
      flaggedByEmail: flaggedByAlias.email,
    })
    .from(actionsTable)
    .innerJoin(agentsTable, eq(actionsTable.agentId, agentsTable.id))
    .leftJoin(ownerAlias, eq(agentsTable.userId, ownerAlias.id))
    .leftJoin(flaggedByAlias, eq(actionsTable.flaggedBy, flaggedByAlias.id))
    .where(whereClause)
    .orderBy(desc(actionsTable.flaggedAt), desc(actionsTable.updatedAt))
    .limit(safePageSize)
    .offset((safePage - 1) * safePageSize)

  const toIsoString = (value: Date | string | null | undefined) =>
    value ? new Date(value).toISOString() : null

  const actions: FlaggedActionRecord[] = rows.map(
    ({
      action,
      agentName,
      agentClient,
      ownerId,
      ownerName,
      ownerEmail,
      flaggedById,
      flaggedByName,
      flaggedByEmail,
    }) => ({
      id: action.id,
      agentId: action.agentId,
      agentName,
      agentClient,
      status: "flagged",
      type: action.type,
      createdAt: toIsoString(action.createdAt) ?? new Date().toISOString(),
      updatedAt: toIsoString(action.updatedAt) ?? new Date().toISOString(),
      flaggedAt: toIsoString(action.flaggedAt),
      flagReason: action.flagReason,
      data: action.data,
      flaggedBy: flaggedById
        ? {
            id: flaggedById,
            fullName: flaggedByName,
            email: flaggedByEmail,
          }
        : null,
      agentOwner: ownerId
        ? {
            id: ownerId,
            fullName: ownerName,
            email: ownerEmail,
          }
        : null,
    }),
  )

  return {
    actions,
    totalCount: countRow?.value ?? 0,
    page: safePage,
    pageSize: safePageSize,
  }
}
