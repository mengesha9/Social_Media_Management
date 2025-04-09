"use server"

import { fullAgentBuildSchema } from "@/schemas/build/build-schemas"
import { submitAnalyticsJob } from "../analytics/submitAnalyticsJob"
import { AgentBuildFormData } from "@/context/build/agent-build-provider"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { db } from "@/db"
import {
  agentAuthTable,
  agentBackgroundDataTable,
  agentBehaviorLimitsTable,
  agentsTable,
  charactersTable,
} from "@/db/schema"
import { encryptPassword } from "@/lib/encryptPassword"

export async function createAgent(agentData: AgentBuildFormData) {
  try {
    const { data, success } = fullAgentBuildSchema.safeParse(agentData)
    if (!success) {
      return {
        data: null,
        error: "Invalid agent data",
      }
    }

    const { data: user, error } = await getUserInfo()
    if (!user || error) {
      return {
        data: null,
        error: "User not found",
      }
    }
    if (!user.emailVerified) {
      return {
        data: null,
        error: "Email not verified",
      }
    }
    if (user.plan === "free" && user.agents.length >= 3) {
      return {
        data: null,
        error: "Free users can only create 3 agents",
      }
    }
    const { data: encryptedPassword, error: encryptedPasswordError } =
      await encryptPassword(data.password)
    if (encryptedPasswordError || !encryptedPassword) {
      return {
        data: null,
        error: encryptedPasswordError || "Failed to encrypt password",
      }
    }
    // create a new db transaction
    const transaction = await db.transaction(async (tx) => {
      const [character] = await tx
        .insert(charactersTable)
        .values({
          adjectives: data.adjectives,
          bio: data.bio,
          knowledge: data.knowledge,
          lore: data.lore,
          generalStyle: data.generalStyle,
          chatStyle: data.chatStyle,
          postStyle: data.postStyle,
          topics: data.topics,
          postExamples: data.postExamples,
          plugins: [],
          messageExamples: data.messageExamples,
          systemPrompt: "", // TODO: add system prompt as a constant (no george droyd posts, etc.)
        })
        .returning({ id: charactersTable.id })

      const [agent] = await tx
        .insert(agentsTable)
        .values({
          userId: user.id,
          name: data.name,
          clients: ["twitter"],
          modelProvider: data.modelProvider,
          voiceModel: "",
          characterId: character.id,
        })
        .returning({ id: agentsTable.id })

      await tx.insert(agentBehaviorLimitsTable).values({
        agentId: agent.id,
        requiresPostApproval: true,
        requiresReplyApproval: true,
        requiresRepostApproval: true,
        requiresLikeApproval: true,
        postFrequency: {
          min: data.postRate.min,
          max: data.postRate.max,
        },
        replyFrequency: {
          min: data.postRate.min,
          max: data.postRate.max,
        },
        repostFrequency: {
          min: data.postRate.min,
          max: data.postRate.max,
        },
        likeFrequency: {
          min: data.postRate.min,
          max: data.postRate.max,
        }, // TODO: add sliders on the final step of the build process or remove???
      })

      await tx.insert(agentAuthTable).values({
        agentId: agent.id,
        twitter: {
          username: data.username,
          password: encryptedPassword,
          email: data.email,
        },
      })

      await tx.insert(agentBackgroundDataTable).values({
        agentId: agent.id,
        twitterAccounts: data.twitterAccounts || "",
        websites: data.websites || "",
      })

      return {
        agentId: agent.id,
        username: data.username,
      }
    })

    submitAnalyticsJob(transaction.agentId, transaction.username)

    return {
      data: true,
      error: null,
    }
  } catch (error) {
    return {
      data: null,
      error: error instanceof Error ? error.message : "Failed to create agent",
    }
  }
}
