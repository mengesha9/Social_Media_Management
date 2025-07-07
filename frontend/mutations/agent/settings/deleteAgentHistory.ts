"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import {
  db,
  elizaCacheTable,
  elizaComponentTable,
  elizaEmbeddingTable,
  elizaEntityTable,
  elizaLogTable,
  elizaMemoryTable,
  elizaParticipantTable,
  elizaRelationshipTable,
  elizaRoomTable,
  elizaWorldTable,
  eq,
  inArray,
} from "@squib/db"

export default async function deleteAgentHistory(agentId: string) {
  try {
    const { data: user, error } = await getUserInfo()
    if (error || !user) {
      return { error: "Could not get user info" }
    }

    const agent = user.agents.find((agent) => agent.id === agentId)
    if (!agent) {
      return { error: "Agent not found" }
    }

    // do in a transaction
    await db.transaction(async (tx) => {
      const memoryIds = await tx
        .select({ id: elizaMemoryTable.id })
        .from(elizaMemoryTable)
        .where(eq(elizaMemoryTable.agentId, agentId))
      await tx.delete(elizaEmbeddingTable).where(
        inArray(
          elizaEmbeddingTable.memoryId,
          memoryIds.map((m) => m.id)
        )
      )

      const entityIds = await tx
        .select({ id: elizaEntityTable.id })
        .from(elizaEntityTable)
        .where(eq(elizaEntityTable.agentId, agentId))
      await tx.delete(elizaLogTable).where(
        inArray(
          elizaLogTable.entityId,
          entityIds.map((e) => e.id)
        )
      )

      await tx
        .delete(elizaCacheTable)
        .where(eq(elizaCacheTable.agentId, agentId))
      await tx
        .delete(elizaComponentTable)
        .where(eq(elizaComponentTable.agentId, agentId))
      await tx
        .delete(elizaEntityTable)
        .where(eq(elizaEntityTable.agentId, agentId))
      await tx
        .delete(elizaMemoryTable)
        .where(eq(elizaMemoryTable.agentId, agentId))
      await tx
        .delete(elizaParticipantTable)
        .where(eq(elizaParticipantTable.agentId, agentId))
      await tx
        .delete(elizaRelationshipTable)
        .where(eq(elizaRelationshipTable.agentId, agentId))
      await tx.delete(elizaRoomTable).where(eq(elizaRoomTable.agentId, agentId))
      await tx
        .delete(elizaWorldTable)
        .where(eq(elizaWorldTable.agentId, agentId))
    })
    return { error: null }
  } catch (error) {
    return { error: "Could not delete agent history" }
  }
}
