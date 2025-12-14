"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { flowgladServer } from "@/lib/flowglad"
import { AgentInfo } from "@/types/agent"
import type { AgentSettings } from "@squib/db"
import { agencyBucketsTable, agentSettingsTable, agentsTable, db, eq } from "@squib/db"

// TODO: see where this is being called besides create-button-new.tsx
export default async function createNewAgent(
  client: "twitter" | "linkedin" | "reddit",
  type: "engagement_only" | "full_access" | "agency",
  agencyBucketId?: string,
) {
  try {
    if (type === "agency" && !agencyBucketId) {
      throw new Error("Agency bucket ID is required when creating an agency agent")
    }
    const { data: user, error } = await getUserInfo({ withAgents: true })
    if (!user || error) {
      throw new Error("User not found")
    }
    const { currentSubscriptions } = await flowgladServer.getBilling()
    // validate that user can create the agent
    if (type === "agency") {
      // make sure bucket exists
      const bucket = await db.query.agencyBucketsTable.findFirst({
        where: eq(agencyBucketsTable.id, agencyBucketId!),
        with: {
          agents: true,
        },
      })
      if (!bucket) {
        throw new Error("Agency bucket not found")
      }
      // make sure the bucket doesn't already have an agent of this type
      if (bucket.agents.some((agent) => agent.client === client)) {
        throw new Error("Agency bucket already has an agent of this type")
      }
    } else {
      const existingCount =
        user.agents.filter((agent: AgentInfo) => agent.type === type).length ?? 0
      const totalLimit =
        currentSubscriptions?.reduce((acc, subscription) => {
          return (
            acc +
            subscription.subscriptionItems.reduce((subAcc, item) => {
              const slug = item.price?.slug ?? ""
              if (slug.includes("agency") && type === "full_access") {
                return subAcc + 3
              } else if (slug.includes("full_access") && type === "full_access") {
                return subAcc + 1
              } else if (slug.includes("engagement_only") && type === "engagement_only") {
                return subAcc + 1
              }
              return subAcc
            }, 0)
          )
        }, 0) ?? 0

      if (existingCount >= totalLimit) {
        throw new Error("You have reached your agent limit")
      }
    }

    const [agentId] = await db
      .insert(agentsTable)
      .values({
        name: `New ${client} Agent`,
        status: "stopped",
        type: type,
        isDraft: true,
        userId: user.id,
        client: client as any,
        agencyBucketId: type === "agency" ? agencyBucketId! : undefined,
      })
      .returning({ id: agentsTable.id })

    // Create settings based on client type
    const settings: AgentSettings =
      client === "twitter"
        ? {
            client: "twitter",
            postBehavior: type === "engagement_only" ? "disabled" : "approval",
            replyBehavior: "approval",
            repostBehavior: type === "engagement_only" ? "disabled" : "approval",
            likeBehavior: "approval",
            quoteBehavior: type === "engagement_only" ? "disabled" : "approval",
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
              postBehavior: type === "engagement_only" ? "disabled" : "approval",
              replyBehavior: "approval",
              reactionBehavior: "approval",
              canPostImages: true,
              maxPostsPerWeek: 7,
              maxRepliesPerWeek: 7,
              maxReactionsPerWeek: 7,
            }
          : {
              client: "reddit",
              postBehavior: type === "engagement_only" ? "disabled" : "approval",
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

    await db.insert(agentSettingsTable).values({
      agentId: agentId.id,
      settings,
    })

    // Track agent creation for referral milestone
    try {
      const expressUrl = process.env.EXPRESS_URL
      const expressSecret = process.env.EXPRESS_SECRET

      if (expressUrl && expressSecret) {
        await fetch(`${expressUrl}/referrals/milestone/agent-created`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Express-Secret": expressSecret,
          },
          body: JSON.stringify({ userId: user.id }),
        })
      }
    } catch (referralError) {
      if (process.env.NODE_ENV === "development") {
        console.error("Error tracking referral agent creation milestone:", referralError)
      }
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
