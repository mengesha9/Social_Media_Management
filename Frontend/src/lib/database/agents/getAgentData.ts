import { db } from "@/db"
import { actionsTable } from "@/db/schema/actions/action-schema"
import {
  agentBackgroundDataTable,
  agentBehaviorLimitsTable,
  agentsTable,
} from "@/db/schema/agent/agent-schema"
import { and, desc, eq, InferSelectModel } from "drizzle-orm"
import { getUserInfo } from "../user/getUserInfo"
import { charactersTable } from "@/db/schema/character/character-schema"

export async function getAgentData(id: string) {
  const user = await getUserInfo()
  if (!user) {
    console.error("Error getting user")
    return { data: null, error: "Error getting user" }
  }

  try {
    const res = await db.query.agentsTable.findFirst({
      where: and(eq(agentsTable.id, id), eq(agentsTable.userId, user.id)),
      with: {
        actions: { limit: 100, orderBy: desc(actionsTable.createdAt) },
        agentBehaviorLimits: true,
        character: true,
        backgroundData: true,
      },
    })
    return { data: { agent: res, user }, error: null }
  } catch (error) {
    console.error("Error getting agent data:", error)
    return { data: null, error: "Error getting agent data" }
  }
}

export type AnalyticsPageInitialData = Awaited<
  ReturnType<typeof getAgentData>
>["data"]

type AgentBehaviorLimits = InferSelectModel<typeof agentBehaviorLimitsTable>
type AgentCharacter = InferSelectModel<typeof charactersTable>
type AgentBackgroundData = InferSelectModel<typeof agentBackgroundDataTable>

export type AgentDataForAnalytics = InferSelectModel<typeof agentsTable> & {
  agentBehaviorLimits: AgentBehaviorLimits
  character: AgentCharacter
  backgroundData: AgentBackgroundData
}
