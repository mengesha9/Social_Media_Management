import { agentsTable, and, count, db, dmListsTable, dmTargetsTable, eq, inArray } from "@squib/db"
import logger from "@squib/logger"
import {
  addDMTargetSchema,
  createDMListSchema,
  deleteDMListSchema,
  discoverTargetsSchema,
  getDMListSchema,
  getDMListsSchema,
  getDMTargetsSchema,
  removeDMTargetSchema,
  updateDMListSchema,
  updateDMTargetSchema,
  uploadTargetsCSVSchema,
} from "@squib/schemas"
import { TRPCContext } from "@squib/trpc"
import { TRPCError } from "@trpc/server"
import z from "zod"

async function validateAgentOwnership(agentId: string, userId: string) {
  const agent = await db.query.agentsTable.findFirst({
    where: eq(agentsTable.id, agentId),
  })

  if (!agent) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "Agent not found",
    })
  }

  if (agent.userId !== userId) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You do not have permission to access this agent",
    })
  }

  return agent
}

function parseCSV(csvData: string): Array<{ handle: string; name?: string; profileUrl?: string }> {
  const lines = csvData.trim().split("\n")
  if (lines.length === 0) {
    return []
  }

  const headers = lines[0].split(",").map((h) => h.trim().toLowerCase())
  const handleIndex = headers.findIndex((h) => h === "handle" || h === "username" || h === "@")
  const nameIndex = headers.findIndex((h) => h === "name" || h === "display name")
  const urlIndex = headers.findIndex(
    (h) => h === "profileurl" || h === "profile url" || h === "url",
  )

  if (handleIndex === -1) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "CSV must contain a 'handle' column",
    })
  }

  const results: Array<{ handle: string; name?: string; profileUrl?: string }> = []

  for (let i = 1; i < lines.length; i++) {
    const values = lines[i].split(",").map((v) => v.trim().replace(/^"|"$/g, ""))
    const handle = values[handleIndex]?.replace(/^@/, "") || ""

    if (!handle) {
      continue
    }

    if (!/^[a-zA-Z0-9_]+$/.test(handle)) {
      logger.warn(`Invalid handle format in CSV row ${i + 1}: ${handle}`)
      continue
    }

    results.push({
      handle,
      name: nameIndex >= 0 ? values[nameIndex] : undefined,
      profileUrl: urlIndex >= 0 ? values[urlIndex] : undefined,
    })
  }

  return results
}

export async function createDMList(input: z.infer<typeof createDMListSchema>, ctx: TRPCContext) {
  if (!ctx.userId) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You must be logged in",
    })
  }

  await validateAgentOwnership(input.agentId, ctx.userId)

  const [list] = await db
    .insert(dmListsTable)
    .values({
      agentId: input.agentId,
      name: input.name,
      messagingFocus: input.messagingFocus || null,
      autoDiscoverTargets: input.autoDiscoverTargets || false,
    })
    .returning()

  return list
}

export async function updateDMList(input: z.infer<typeof updateDMListSchema>, ctx: TRPCContext) {
  if (!ctx.userId) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You must be logged in",
    })
  }

  const list = await db.query.dmListsTable.findFirst({
    where: eq(dmListsTable.id, input.listId),
  })

  if (!list) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "DM list not found",
    })
  }

  await validateAgentOwnership(list.agentId, ctx.userId)

  const updateData: any = {}
  if (input.name !== undefined) updateData.name = input.name
  if (input.messagingFocus !== undefined) updateData.messagingFocus = input.messagingFocus || null
  if (input.autoDiscoverTargets !== undefined)
    updateData.autoDiscoverTargets = input.autoDiscoverTargets

  const [updated] = await db
    .update(dmListsTable)
    .set({
      ...updateData,
      updatedAt: new Date(),
    })
    .where(eq(dmListsTable.id, input.listId))
    .returning()

  return updated
}

export async function deleteDMList(input: z.infer<typeof deleteDMListSchema>, ctx: TRPCContext) {
  if (!ctx.userId) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You must be logged in",
    })
  }

  const list = await db.query.dmListsTable.findFirst({
    where: eq(dmListsTable.id, input.listId),
  })

  if (!list) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "DM list not found",
    })
  }

  await validateAgentOwnership(list.agentId, ctx.userId)

  await db.delete(dmListsTable).where(eq(dmListsTable.id, input.listId))

  return { success: true }
}

export async function getDMList(input: z.infer<typeof getDMListSchema>, ctx: TRPCContext) {
  if (!ctx.userId) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You must be logged in",
    })
  }

  const list = await db.query.dmListsTable.findFirst({
    where: eq(dmListsTable.id, input.listId),
    with: {
      targets: true,
    },
  })

  if (!list) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "DM list not found",
    })
  }

  await validateAgentOwnership(list.agentId, ctx.userId)

  return list
}

export async function getDMLists(input: z.infer<typeof getDMListsSchema>, ctx: TRPCContext) {
  if (!ctx.userId) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You must be logged in",
    })
  }

  await validateAgentOwnership(input.agentId, ctx.userId)

  try {
    const lists = await db.query.dmListsTable.findMany({
      where: eq(dmListsTable.agentId, input.agentId),
      orderBy: (lists, { desc }) => [desc(lists.createdAt)],
    })

    if (lists.length === 0) {
      return []
    }

    const listIds = lists.map((list) => list.id)
    const targets = await db.query.dmTargetsTable.findMany({
      where: inArray(dmTargetsTable.listId, listIds),
    })

    const targetsByListId = new Map<string, typeof targets>()
    for (const target of targets) {
      if (!targetsByListId.has(target.listId)) {
        targetsByListId.set(target.listId, [])
      }
      targetsByListId.get(target.listId)!.push(target)
    }

    return lists.map((list) => ({
      ...list,
      targets: targetsByListId.get(list.id) || [],
    }))
  } catch (error) {
    logger.error("Error fetching DM lists:", {
      error,
      agentId: input.agentId,
      errorMessage: error instanceof Error ? error.message : String(error),
      errorStack: error instanceof Error ? error.stack : undefined,
    })
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: error instanceof Error ? error.message : "Failed to fetch DM lists",
      cause: error,
    })
  }
}

export async function addDMTarget(input: z.infer<typeof addDMTargetSchema>, ctx: TRPCContext) {
  if (!ctx.userId) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You must be logged in",
    })
  }

  const list = await db.query.dmListsTable.findFirst({
    where: eq(dmListsTable.id, input.listId),
  })

  if (!list) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "DM list not found",
    })
  }

  await validateAgentOwnership(list.agentId, ctx.userId)

  const existing = await db.query.dmTargetsTable.findFirst({
    where: and(eq(dmTargetsTable.listId, input.listId), eq(dmTargetsTable.handle, input.handle)),
  })

  if (existing) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Target with this handle already exists in this list",
    })
  }

  const [target] = await db
    .insert(dmTargetsTable)
    .values({
      listId: input.listId,
      handle: input.handle,
      name: input.name || null,
      profileUrl: input.profileUrl || null,
      status: "pending",
    })
    .returning()

  return target
}

export async function removeDMTarget(
  input: z.infer<typeof removeDMTargetSchema>,
  ctx: TRPCContext,
) {
  if (!ctx.userId) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You must be logged in",
    })
  }

  const target = await db.query.dmTargetsTable.findFirst({
    where: eq(dmTargetsTable.id, input.targetId),
    with: {
      list: true,
    },
  })

  if (!target) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "DM target not found",
    })
  }

  await validateAgentOwnership(target.list.agentId, ctx.userId)

  await db.delete(dmTargetsTable).where(eq(dmTargetsTable.id, input.targetId))

  return { success: true }
}

export async function updateDMTarget(
  input: z.infer<typeof updateDMTargetSchema>,
  ctx: TRPCContext,
) {
  if (!ctx.userId) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You must be logged in",
    })
  }

  const target = await db.query.dmTargetsTable.findFirst({
    where: eq(dmTargetsTable.id, input.targetId),
    with: {
      list: true,
    },
  })

  if (!target) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "DM target not found",
    })
  }

  await validateAgentOwnership(target.list.agentId, ctx.userId)

  const updateData: any = {}
  if (input.name !== undefined) updateData.name = input.name || null
  if (input.profileUrl !== undefined) updateData.profileUrl = input.profileUrl || null

  const [updated] = await db
    .update(dmTargetsTable)
    .set({
      ...updateData,
      updatedAt: new Date(),
    })
    .where(eq(dmTargetsTable.id, input.targetId))
    .returning()

  return updated
}

export async function getDMTargets(input: z.infer<typeof getDMTargetsSchema>, ctx: TRPCContext) {
  if (!ctx.userId) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You must be logged in",
    })
  }

  const list = await db.query.dmListsTable.findFirst({
    where: eq(dmListsTable.id, input.listId),
  })

  if (!list) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "DM list not found",
    })
  }

  await validateAgentOwnership(list.agentId, ctx.userId)

  const whereConditions = [eq(dmTargetsTable.listId, input.listId)]
  if (input.status) {
    whereConditions.push(eq(dmTargetsTable.status, input.status))
  }

  const targets = await db.query.dmTargetsTable.findMany({
    where: and(...whereConditions),
    limit: input.limit,
    offset: input.offset,
    orderBy: (targets, { desc }) => [desc(targets.createdAt)],
  })

  const totalResult = await db
    .select({ value: count() })
    .from(dmTargetsTable)
    .where(and(...whereConditions))

  const total = totalResult[0]?.value || 0

  return {
    targets,
    total: typeof total === "number" ? total : 0,
    limit: input.limit,
    offset: input.offset,
  }
}

export async function uploadTargetsCSV(
  input: z.infer<typeof uploadTargetsCSVSchema>,
  ctx: TRPCContext,
) {
  if (!ctx.userId) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You must be logged in",
    })
  }

  const list = await db.query.dmListsTable.findFirst({
    where: eq(dmListsTable.id, input.listId),
  })

  if (!list) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "DM list not found",
    })
  }

  await validateAgentOwnership(list.agentId, ctx.userId)

  let parsedTargets: Array<{ handle: string; name?: string; profileUrl?: string }>
  try {
    parsedTargets = parseCSV(input.csvData)
  } catch (error) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: error instanceof Error ? error.message : "Failed to parse CSV",
    })
  }

  if (parsedTargets.length === 0) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "No valid targets found in CSV",
    })
  }

  const existingTargets = await db.query.dmTargetsTable.findMany({
    where: eq(dmTargetsTable.listId, input.listId),
    columns: { handle: true },
  })

  const existingHandles = new Set(existingTargets.map((t) => t.handle))
  const toInsert = parsedTargets.filter((t) => !existingHandles.has(t.handle))

  if (toInsert.length === 0) {
    return {
      success: true,
      added: 0,
      skipped: parsedTargets.length,
      errors: [],
    }
  }

  try {
    await db.insert(dmTargetsTable).values(
      toInsert.map((t) => ({
        listId: input.listId,
        handle: t.handle,
        name: t.name || null,
        profileUrl: t.profileUrl || null,
        status: "pending",
      })),
    )

    return {
      success: true,
      added: toInsert.length,
      skipped: parsedTargets.length - toInsert.length,
      errors: [],
    }
  } catch (error) {
    logger.error("Failed to insert CSV targets:", error)
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "Failed to insert targets",
    })
  }
}

export async function discoverTargets(
  input: z.infer<typeof discoverTargetsSchema>,
  ctx: TRPCContext,
) {
  if (!ctx.userId) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You must be logged in",
    })
  }

  const list = await db.query.dmListsTable.findFirst({
    where: eq(dmListsTable.id, input.listId),
  })

  if (!list) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "DM list not found",
    })
  }

  await validateAgentOwnership(list.agentId, ctx.userId)

  if (!list.autoDiscoverTargets) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Auto-discovery is not enabled for this list",
    })
  }

  const agent = await db.query.agentsTable.findFirst({
    where: eq(agentsTable.id, list.agentId),
  })

  if (!agent || agent.client !== "twitter") {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Auto-discovery is only available for Twitter agents",
    })
  }

  const sigmaUrl = process.env.SIGMA_URL
  const sigmaSecret = process.env.SIGMA_SECRET

  if (!sigmaUrl || !sigmaSecret) {
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "Sigma engine not configured",
    })
  }

  try {
    const response = await fetch(`${sigmaUrl}/discover-dm-targets`, {
      method: "POST",
      headers: {
        "X-Sigma-Secret": sigmaSecret,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        agentId: list.agentId,
        listId: input.listId,
      }),
    })

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}))

      if (response.status === 429) {
        const resetTime = errorData.rateLimitReset
          ? new Date(errorData.rateLimitReset).toLocaleString()
          : null
        const message = resetTime
          ? `Twitter API rate limit exceeded. Please try again after ${resetTime}.`
          : errorData.message || "Twitter API rate limit exceeded. Please try again later."

        throw new TRPCError({
          code: "BAD_REQUEST",
          message,
          cause: errorData,
        })
      }

      throw new Error(
        `Sigma engine returned ${response.status}: ${errorData.message || errorData.error || "Unknown error"}`,
      )
    }

    const result = await response.json()
    return result
  } catch (error) {
    if (error instanceof TRPCError) {
      throw error
    }

    logger.error("Failed to trigger auto-discovery:", error)
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: error instanceof Error ? error.message : "Failed to trigger auto-discovery",
    })
  }
}
