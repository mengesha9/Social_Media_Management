"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { createServerTRPCClient } from "@/lib/trpc/server"
import {
  agencyBucketsTable,
  agencyInvitesTable,
  AgentSettings,
  agentSettingsTable,
  agentsTable,
  db,
  eq,
} from "@squib/db"
import logger from "@squib/logger"
import crypto from "crypto"

export type AgencyInviteType =
  | "onboarding_oauth_dashboard"
  | "onboarding_oauth"
  | "oauth_dashboard"
  | "oauth_only"
  | "onboarding_only"

export async function createAgencyInvite(
  email: string,
  platform: "twitter" | "linkedin" | "reddit",
  inviteType: AgencyInviteType,
  agencyBucketId: string,
) {
  try {
    const { data: user, error } = await getUserInfo({
      withAgencyRole: true,
      withOrganization: true,
    })

    if (!user || error) {
      return { data: null, error: "User not found" }
    }

    if (!user.agencyId) {
      return { data: null, error: "User is not part of an organization" }
    }

    const userRole = user.agencyRole?.role
    if (userRole !== "owner" && userRole !== "admin") {
      return { data: null, error: "You do not have permission to create invites" }
    }

    const bucket = await db.query.agencyBucketsTable.findFirst({
      where: eq(agencyBucketsTable.id, agencyBucketId),
      with: {
        agency: true,
        agents: true,
      },
    })

    if (!bucket || bucket.agencyId !== user.agencyId) {
      return { data: null, error: "Bucket not found or does not belong to your organization" }
    }

    const inviteTypesWithoutOnboarding: AgencyInviteType[] = [
      "oauth_dashboard",
      "oauth_only",
      "onboarding_only",
    ]

    let agentId: string | null = null

    if (inviteTypesWithoutOnboarding.includes(inviteType)) {
      const existingAgent = bucket.agents.find((agent) => agent.client === platform)
      if (existingAgent) {
        return {
          data: null,
          error: "Bucket already has an agent of this platform type",
        }
      }

      const settings: AgentSettings =
        platform === "twitter"
          ? {
              client: "twitter",
              postBehavior: "approval",
              replyBehavior: "approval",
              repostBehavior: "approval",
              likeBehavior: "approval",
              quoteBehavior: "approval",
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
          : platform === "linkedin"
            ? {
                client: "linkedin",
                postBehavior: "approval",
                replyBehavior: "approval",
                reactionBehavior: "approval",
                canPostImages: true,
                maxPostsPerWeek: 7,
                maxRepliesPerWeek: 7,
                maxReactionsPerWeek: 7,
              }
            : {
                client: "reddit",
                postBehavior: "approval",
                commentBehavior: "approval",
                upvoteBehavior: "approval",
                maxPostsPerDay: 3,
                maxPostsPerWeek: 21,
                maxCommentsPerDay: 5,
                maxCommentsPerWeek: 35,
                maxUpvotesPerDay: 10,
                maxUpvotesPerWeek: 70,
                targetSubreddits: ["AskReddit", "technology", "programming"],
                karmaTargets: {
                  beginner: ["AskReddit", "CasualConversation"],
                  primary: ["technology", "programming"],
                },
                minKarmaToEngage: 10,
                avoidNSFW: true,
                engagementLevel: "medium",
              }

      const [newAgent] = await db
        .insert(agentsTable)
        .values({
          name: `New ${platform} Agent`,
          status: "stopped",
          type: "agency",
          isDraft: true,
          client: platform,
          agencyBucketId: agencyBucketId,
        })
        .returning({ id: agentsTable.id })

      agentId = newAgent.id

      await db.insert(agentSettingsTable).values({
        agentId: newAgent.id,
        settings,
      })
    }

    const token = crypto.randomBytes(32).toString("base64url")
    const expiresAt = new Date()
    expiresAt.setDate(expiresAt.getDate() + 14)

    const [invite] = await db
      .insert(agencyInvitesTable)
      .values({
        agencyId: user.agencyId,
        agencyBucketId: agencyBucketId,
        email: email.toLowerCase().trim(),
        platform: platform,
        inviteType: inviteType as any,
        token: token,
        expiresAt: expiresAt,
        createdBy: user.id,
        agentId: agentId,
      })
      .returning({ id: agencyInvitesTable.id, token: agencyInvitesTable.token })

    try {
      const trpc = await createServerTRPCClient()
      trpc.agency.sendInviteEmail.mutate({ inviteId: invite.id }).catch((error) => {
        logger.error("Failed to send invite email:", error)
      })
    } catch (error) {
      logger.warn("Could not send invite email:", error)
    }

    return { data: invite, error: null }
  } catch (error) {
    return {
      data: null,
      error: error instanceof Error ? error.message : "Failed to create invite",
    }
  }
}
