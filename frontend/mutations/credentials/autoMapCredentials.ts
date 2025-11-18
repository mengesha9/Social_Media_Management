import { db, agentsTable, and, eq, isNull } from "@squib/db"
import logger from "@squib/logger"

type AutoMapResult =
  | { mapped: true; agentName: string; error: null }
  | { mapped: false; agentName: null; error: string | null }

export async function autoMapCredentials(
  userId: string,
  credentialsId: string,
  client: "twitter" | "linkedin" | "reddit"
): Promise<AutoMapResult> {
  try {
    // Find eligible agents for auto-mapping
    const eligibleAgents = await db
      .select()
      .from(agentsTable)
      .where(
        and(
          eq(agentsTable.userId, userId),
          eq(agentsTable.client, client),
          eq(agentsTable.isDraft, false), // Only active agents
          isNull(agentsTable.credentialsId) // Only unlinked agents
        )
      )

    // Only auto-map if exactly one eligible agent exists
    if (eligibleAgents.length === 1) {
      const agent = eligibleAgents[0]

      await db
        .update(agentsTable)
        .set({ credentialsId })
        .where(eq(agentsTable.id, agent.id))

      return { mapped: true, agentName: agent.name, error: null }
    }

    return { mapped: false, agentName: null, error: null }
  } catch (error) {
    logger.error("Auto-mapping credentials failed", { 
      error: error instanceof Error ? error.message : String(error),
      userId,
      credentialsId,
      client
    })
    return {
      mapped: false,
      agentName: null,
      error: "Failed to auto-map credentials"
    }
  }
}
