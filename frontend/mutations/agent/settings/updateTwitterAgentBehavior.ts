"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { createServerTRPCClient } from "@/lib/trpc/server"
import { withUpdateLock } from "@/lib/utils/updateLocks"
import { twitterAgentBehaviorSchema } from "@/schemas/analytics/agent-settings-schema"
import { checkAgentAccess } from "@/utils/checkAgentAccess"
import {
  agentSettingsTable,
  agentsTable,
  bucketToUsersTable,
  charactersTable,
  db,
  eq,
  InferSelectModel,
  TwitterAgentSettings,
} from "@squib/db"
import z from "zod"

export default async function updateTwitterAgentBehavior(
  agentId: string,
  behavior: z.infer<typeof twitterAgentBehaviorSchema>,
) {
  return withUpdateLock(
    `twitter-settings-${agentId}`,
    async () => {
      try {
        const { data: user, error } = await getUserInfo({ withAgents: true, withAgencyRole: true })
        if (error || !user) {
          return { error: "Could not get user info" }
        }

        const { hasAccess, error: accessError } = await checkAgentAccess(agentId, user.id, "write")
        if (!hasAccess) {
          return { error: accessError || "Access denied" }
        }

        const agent = user.agents.find(
          (agent: InferSelectModel<typeof agentsTable>) => agent.id === agentId,
        )
        if (!agent) {
          return { error: "Agent not found" }
        }

        // Agency permission validation
        if (agent.agencyBucketId) {
          const userRole = user.agencyRole?.role

          // Users without an agency role cannot modify agency agents
          if (!userRole) {
            return { error: "You do not have permission to modify this agent's settings" }
          }

          // Viewers cannot modify settings
          if (userRole === "viewer") {
            return { error: "Viewers do not have permission to modify agent settings" }
          }

          // Admins and members must be in the agent's bucket (owners can modify any)
          if (userRole !== "owner") {
            const userBucketMemberships = await db.query.bucketToUsersTable.findMany({
              where: eq(bucketToUsersTable.userId, user.id),
              columns: { bucketId: true },
            })

            const isUserInBucket = userBucketMemberships.some(
              (membership) => membership.bucketId === agent.agencyBucketId,
            )

            if (!isUserInBucket) {
              return {
                error: "You must be a member of this bucket to modify this agent's settings",
              }
            }
          }
        }

        const agentSettings = (await db.query.agentsTable.findFirst({
          where: eq(agentsTable.id, agentId),
          with: {
            settings: true,
          },
        })) as
          | (typeof agentsTable.$inferSelect & {
              settings: typeof agentSettingsTable.$inferSelect | null
            })
          | undefined

        if (!agentSettings || !agentSettings.settings) {
          return { error: "Agent settings not found" }
        }

        const validatedBehavior = twitterAgentBehaviorSchema.safeParse(behavior)
        if (!validatedBehavior.success) {
          return { error: "Invalid behavior" }
        }

        const updatedSettings: TwitterAgentSettings & {
          knowledgeGrounding?: {
            auto?: { enabled?: boolean; mode?: "loose" | "strict" }
          }
        } = {
          ...(agentSettings.settings.settings as TwitterAgentSettings),
          postBehavior: validatedBehavior.data.postBehavior,
          replyBehavior: validatedBehavior.data.replyBehavior,
          repostBehavior: validatedBehavior.data.repostBehavior,
          likeBehavior: validatedBehavior.data.likeBehavior,
          quoteBehavior: validatedBehavior.data.quoteBehavior,
          maxPostsPerWeek: validatedBehavior.data.maxPostsPerWeek,
          maxRepliesPerWeek: validatedBehavior.data.maxRepliesPerWeek,
          maxRepostsPerWeek: validatedBehavior.data.maxRepostsPerWeek,
          maxLikesPerWeek: validatedBehavior.data.maxLikesPerWeek,
          maxQuotesPerWeek: validatedBehavior.data.maxQuotesPerWeek,
          canPostImages: validatedBehavior.data.canPostImages,
          // Community engagement settings (Pro feature)
          communityLikeEnabled: validatedBehavior.data.communityLikeEnabled,
          communityEngagementRate: validatedBehavior.data.communityEngagementRate,
          communityDelayMinMinutes: validatedBehavior.data.communityDelayMinMinutes,
          communityDelayMaxMinutes: validatedBehavior.data.communityDelayMaxMinutes,
          // Auto-reply frequency settings
          replyRate: validatedBehavior.data.replyRate,
          minConfidence: validatedBehavior.data.minConfidence,
          dailyReplyCap: validatedBehavior.data.dailyReplyCap,
          // Article discovery settings
          articleDiscoveryEnabled: validatedBehavior.data.articleDiscoveryEnabled,
          articleDiscoverySearchTerms: validatedBehavior.data.articleDiscoverySearchTerms,
          articleDiscoveryMinHours: validatedBehavior.data.articleDiscoveryMinHours,
          articleDiscoveryMaxHours: validatedBehavior.data.articleDiscoveryMaxHours,
          articleDiscoveryOnlyMode: validatedBehavior.data.articleDiscoveryOnlyMode,
          articleDiscoveryRatio: validatedBehavior.data.articleDiscoveryRatio,
          // DM settings
          dmBehavior: validatedBehavior.data.dmBehavior,
          maxDmsPerDay: validatedBehavior.data.maxDmsPerDay,
          maxDmsPerWeek: validatedBehavior.data.maxDmsPerWeek,
          knowledgeGrounding: {
            auto: {
              enabled: validatedBehavior.data.knowledgeGroundingAutoEnabled,
              mode: validatedBehavior.data.knowledgeGroundingAutoMode,
            },
          },
        }

        await db
          .update(agentSettingsTable)
          .set({
            settings: updatedSettings,
          })
          .where(eq(agentSettingsTable.agentId, agentId))

        // Update character length constraints if provided
        // Convert word counts to character counts (1 word ≈ 5 characters)
        if (
          agent.characterId &&
          (validatedBehavior.data.typicalPostLength || validatedBehavior.data.typicalReplyLength)
        ) {
          const updates: any = {}

          if (validatedBehavior.data.typicalPostLength) {
            updates.postLengthConstraints = {
              min: validatedBehavior.data.typicalPostLength[0] * 5,
              max: validatedBehavior.data.typicalPostLength[1] * 5,
            }
          }

          if (validatedBehavior.data.typicalReplyLength) {
            updates.replyLengthConstraints = {
              min: validatedBehavior.data.typicalReplyLength[0] * 5,
              max: validatedBehavior.data.typicalReplyLength[1] * 5,
            }
          }

          await db
            .update(charactersTable)
            .set(updates)
            .where(eq(charactersTable.id, agent.characterId))
        }

        const trpc = await createServerTRPCClient()

        await trpc.sigma.restartAgent.mutate({ id: agentId })
        return { error: null }
      } catch (error) {
        console.error(error)
        return { error: "Could not update agent behavior" }
      }
    },
    {
      debounceMs: 1000, // Wait 1 second for rapid changes
      lockTimeout: 30000, // 30 second timeout
    },
  )
}
