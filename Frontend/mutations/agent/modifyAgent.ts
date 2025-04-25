"use server"

import { AgentBuildFormData } from "@/context/build/agent-build-provider"
import {
  db,
  agentsTable,
  charactersTable,
  agentBehaviorLimitsTable,
} from "@squib/db"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { fullAgentBuildSchema } from "@/schemas/build/build-schemas"
import { eq } from "drizzle-orm"

export async function modifyAgent(
  agentId: string,
  agentData: AgentBuildFormData
) {
  try {
    const { data: parsedData, error: parsedDataError } =
      fullAgentBuildSchema.safeParse(agentData)
    if (parsedDataError) {
      return { data: null, error: "Invalid agent data" }
    }
    const { data: user, error } = await getUserInfo()
    if (error || !user) {
      return { data: null, error: "User not found" }
    }
    if (!user.emailVerified) {
      return { data: null, error: "Email not verified" }
    }
    // check if u are the owner of the agent
    if (!user.agents.find((agent) => agent.id === agentId)) {
      return { data: null, error: "You are not the owner of this agent" }
    }
    await db.transaction(async (tx) => {
      const [agent] = await tx
        .update(agentsTable)
        .set({
          name: parsedData.name,
          modelProvider: parsedData.modelProvider,
        })
        .where(eq(agentsTable.id, agentId))
        .returning({ id: agentsTable.id, characterId: agentsTable.characterId })
      await tx
        .update(charactersTable)
        .set({
          adjectives: parsedData.adjectives,
          bio: parsedData.bio,
          lore: parsedData.lore,
          generalStyle: parsedData.generalStyle,
          chatStyle: parsedData.chatStyle,
          postStyle: parsedData.postStyle,
          topics: parsedData.topics,
          messageExamples: parsedData.messageExamples,
          postExamples: parsedData.postExamples,
        })
        .where(eq(charactersTable.id, agent.characterId))
      await tx
        .update(agentBehaviorLimitsTable)
        .set({
          requiresPostApproval: true,
          requiresReplyApproval: true,
          requiresRepostApproval: true,
          requiresLikeApproval: true,
          postFrequency: {
            min: parsedData.postRate.min,
            max: parsedData.postRate.max,
          },
          replyFrequency: {
            min: parsedData.postRate.min,
            max: parsedData.postRate.max,
          },
          repostFrequency: {
            min: parsedData.postRate.min,
            max: parsedData.postRate.max,
          },
          likeFrequency: {
            min: parsedData.postRate.min,
            max: parsedData.postRate.max,
          },
        })
        .where(eq(agentBehaviorLimitsTable.id, agent.id))
    })
    return { data: true, error: null }
  } catch (error) {
    console.error(error)
    return { data: null, error: "Failed to modify agent" }
  }
}
