"use server"

import { db } from "@/db"
import { actionsTable, agentsTable } from "@/new-src/db/schema"
import { and, desc, eq, gte, inArray, lt, sql } from "drizzle-orm"
import { DatabaseError } from "../utils/errors"

export const getAgentsByUserId = async (userId: string, signal?: AbortSignal) => {
  try {
    return await db.query.agentsTable.findMany({
      where: eq(agentsTable.userId, userId),
      orderBy: desc(agentsTable.updatedAt),
      limit: 6,
    })
  } catch (error) {
    if (signal?.aborted) {
      throw new Error("Request was aborted")
    }
    throw new DatabaseError(`Failed to get agents: ${error instanceof Error ? error.message : String(error)}`)
  }
}

export const getTotalAgentCountByUserId = async (userId: string, signal?: AbortSignal) => {
  try {
    const result = await db
      .select({ count: sql<number>`count(*)` })
      .from(agentsTable)
      .where(eq(agentsTable.userId, userId))
    
    return result[0].count
  } catch (error) {
    if (signal?.aborted) {
      throw new Error("Request was aborted")
    }
    throw new DatabaseError(`Failed to get total agent count: ${error instanceof Error ? error.message : String(error)}`)
  }
}

export const getPreviousPeriodAgentCount = async (
  userId: string, 
  currentPeriodStart: Date,
  signal?: AbortSignal
) => {
  try {
    const result = await db
      .select({ count: sql<number>`count(*)` })
      .from(agentsTable)
      .where(
        and(
          eq(agentsTable.userId, userId),
          lt(agentsTable.createdAt, currentPeriodStart)
        )
      )
    
    return result[0].count
  } catch (error) {
    if (signal?.aborted) {
      throw new Error("Request was aborted")
    }
    throw new DatabaseError(`Failed to get previous period agent count: ${error instanceof Error ? error.message : String(error)}`)
  }
}

export const getCurrentPeriodInteractions = async (
  agentIds: string[], 
  currentPeriodStart: Date,
  signal?: AbortSignal
) => {
  try {
    const result = await db
      .select({ count: sql<number>`count(*)` })
      .from(actionsTable)
      .where(
        and(
          inArray(actionsTable.agentId, agentIds),
          gte(actionsTable.createdAt, currentPeriodStart)
        )
      )
    
    return result[0].count
  } catch (error) {
    if (signal?.aborted) {
      throw new Error("Request was aborted")
    }
    throw new DatabaseError(`Failed to get current period interactions: ${error instanceof Error ? error.message : String(error)}`)
  }
}

export const getPreviousPeriodInteractions = async (
  agentIds: string[], 
  previousPeriodStart: Date, 
  currentPeriodStart: Date,
  signal?: AbortSignal
) => {
  try {
    const result = await db
      .select({ count: sql<number>`count(*)` })
      .from(actionsTable)
      .where(
        and(
          inArray(actionsTable.agentId, agentIds),
          gte(actionsTable.createdAt, previousPeriodStart),
          lt(actionsTable.createdAt, currentPeriodStart)
        )
      )
    
    return result[0].count
  } catch (error) {
    if (signal?.aborted) {
      throw new Error("Request was aborted")
    }
    throw new DatabaseError(`Failed to get previous period interactions: ${error instanceof Error ? error.message : String(error)}`)
  }
}

export const getTotalInteractionsAllTime = async (agentIds: string[], signal?: AbortSignal) => {
  try {
    const result = await db
      .select({ count: sql<number>`count(*)` })
      .from(actionsTable)
      .where(inArray(actionsTable.agentId, agentIds))
    
    return result[0].count
  } catch (error) {
    if (signal?.aborted) {
      throw new Error("Request was aborted")
    }
    throw new DatabaseError(`Failed to get total interactions: ${error instanceof Error ? error.message : String(error)}`)
  }
}

export const getRecentActions = async (agentIds: string[], limit = 4, signal?: AbortSignal) => {
  try {
    return await db.query.actionsTable.findMany({
      where: inArray(actionsTable.agentId, agentIds),
      orderBy: desc(actionsTable.createdAt),
      limit,
      with: {
        agent: true,
      },
    })
  } catch (error) {
    if (signal?.aborted) {
      throw new Error("Request was aborted")
    }
    throw new DatabaseError(`Failed to get recent actions: ${error instanceof Error ? error.message : String(error)}`)
  }
} 