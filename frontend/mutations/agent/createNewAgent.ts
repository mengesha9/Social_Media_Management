"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { agentSettingsTable, agentsTable, db } from "@squib/db"
import type { AgentSettings } from "@squib/db"

export default async function createNewAgent(
  client: "twitter" | "linkedin" | "reddit",
  engagementOnly: boolean = false,
) {
  try {
    const { data: user, error } = await getUserInfo()
    if (!user || error) {
      throw new Error("User not found")
    }
    const [agentId] = await db
      .insert(agentsTable)
      .values({
        name: `New ${client} Agent`,
        status: "stopped",
        isDraft: true,
        userId: user.id,
        client: client as any,
      })
      .returning({ id: agentsTable.id })

    // Create settings based on client type
    const settings: AgentSettings =
      client === "twitter"
        ? {
            client: "twitter",
            postBehavior: engagementOnly ? "disabled" : "approval",
            replyBehavior: "approval",
            repostBehavior: engagementOnly ? "disabled" : "approval",
            likeBehavior: "approval",
            quoteBehavior: engagementOnly ? "disabled" : "approval",
            canPostImages: true,
            maxPostsPerWeek: 7,
            maxRepliesPerWeek: 7,
            maxRepostsPerWeek: 7,
            maxLikesPerWeek: 7,
            maxQuotesPerWeek: 7,
            timelines: [
              {
                name: "home",
                enabled: true,
              },
              {
                name: "following",
                enabled: true,
              },
            ],
            allowedLanguages: ["en"],
          }
        : client === "linkedin"
          ? {
              client: "linkedin",
              postBehavior: engagementOnly ? "disabled" : "approval",
              replyBehavior: "approval",
              reactionBehavior: "approval",
              canPostImages: true,
              maxPostsPerWeek: 7,
              maxRepliesPerWeek: 7,
              maxReactionsPerWeek: 7,
            }
          : {
              client: "reddit",
              postBehavior: engagementOnly ? "disabled" : "approval",
              commentBehavior: "approval" as "auto" | "approval" | "disabled",
              upvoteBehavior: "approval" as "auto" | "approval" | "disabled",
              maxPostsPerDay: 3,
              maxPostsPerWeek: 21,
              maxCommentsPerDay: 5,
              maxCommentsPerWeek: 35,
              maxUpvotesPerDay: 10,
              maxUpvotesPerWeek: 70,
              targetSubreddits: ["AskReddit", "technology", "programming"], // Default subreddits
              karmaTargets: {
                beginner: ["AskReddit", "CasualConversation"],
                primary: ["technology", "programming"],
              },
              minKarmaToEngage: 10,
              avoidNSFW: true,
              engagementLevel: "medium" as "low" | "medium" | "high",
            }

    const [agentSettingsId] = await db
      .insert(agentSettingsTable)
      .values({
        agentId: agentId.id,
        settings,
      })
      .returning({ id: agentSettingsTable.id })

    if (!agentId) {
      throw new Error("Failed to create agent")
    }

    return {
      data: {
        id: agentId.id,
      },
      error: null,
    }
  } catch (error) {
    return {
      data: null,
      error: error as Error,
    }
  }
}
