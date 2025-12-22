import {
  agentsTable,
  and,
  credentialsTable,
  db,
  desc,
  eq,
  followActivityTable,
  followCandidatesTable,
  followModeEnum,
  followPolicyEnum,
  followSettingsTable,
  inArray,
  oauthTokensTable,
  type NewFollowCandidate,
} from "@squib/db"
import logger from "@squib/logger"
import {
  getFollowSettingsSchema,
  getWhitelistedUsersSchema,
  setWhitelistSchema,
  updateFollowSettingsSchema,
  uploadManualFollowCandidatesSchema,
} from "@squib/schemas"
import { TRPCContext } from "@squib/trpc"
import { TwitterOAuthClient } from "@squib/twitter-oauth"
import { TRPCError } from "@trpc/server"
import z from "zod"
import validateAgentAccess from "../utils/validateAgentAccess"

export async function uploadManualFollowCandidates(
  input: z.infer<typeof uploadManualFollowCandidatesSchema>,
  ctx: TRPCContext,
) {
  const { agentId, usernames = [], userIds: userIdsRaw = [], label = "manual" } = input

  if (!ctx.userId) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You must be logged in to upload follow candidates",
    })
  }

  const canAccess = await validateAgentAccess(agentId, ctx.userId, "member")
  if (!canAccess) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You do not have permission to upload follow candidates for this agent",
    })
  }

  if (usernames.length === 0 && userIdsRaw.length === 0) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Provide usernames or userIds",
    })
  }

  try {
    // Load agent
    const agent = await db.query.agentsTable.findFirst({
      where: eq(agentsTable.id, agentId),
    })

    if (!agent) {
      throw new TRPCError({
        code: "NOT_FOUND",
        message: "Agent not found",
      })
    }

    if ((agent as any).client !== "twitter") {
      throw new TRPCError({
        code: "BAD_REQUEST",
        message: "Only twitter agents are supported",
      })
    }

    if (!(agent as any).credentialsId) {
      throw new TRPCError({
        code: "BAD_REQUEST",
        message: "Agent missing credentials",
      })
    }

    const cred = await db.query.credentialsTable.findFirst({
      where: eq(credentialsTable.id, (agent as any).credentialsId as string),
    })

    if (!cred) {
      throw new TRPCError({
        code: "BAD_REQUEST",
        message: "Credentials not found",
      })
    }

    const credData = (cred as any).data
    if (!credData || !("oauthData" in credData)) {
      throw new TRPCError({
        code: "BAD_REQUEST",
        message: "Agent does not have OAuth credentials",
      })
    }

    const clientSecret = process.env.TWITTER_CLIENT_SECRET
    if (!clientSecret) {
      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: "TWITTER_CLIENT_SECRET not configured",
      })
    }

    // Load latest OAuth tokens from database (single source of truth)
    const latestTokens = await db
      .select()
      .from(oauthTokensTable)
      .where(eq(oauthTokensTable.credentialsId, cred.id))
      .orderBy(desc(oauthTokensTable.createdAt))
      .limit(1)

    if (latestTokens.length === 0) {
      throw new TRPCError({
        code: "BAD_REQUEST",
        message: "No OAuth tokens found in database",
      })
    }

    const tokens = latestTokens[0]

    logger.info("[ManualUpload] Loaded OAuth tokens from database", {
      agentId,
      credentialsId: cred.id,
      hasAccessToken: !!tokens.accessToken,
      hasRefreshToken: !!tokens.refreshToken,
      expiresAt: tokens.expiresAt?.toISOString(),
      isExpired: tokens.expiresAt ? tokens.expiresAt <= new Date() : true,
    })

    // Validate tokens before updating
    if (!tokens.accessToken || tokens.accessToken.trim().length === 0) {
      throw new TRPCError({
        code: "BAD_REQUEST",
        message:
          "OAuth access token is missing or empty in database. Please re-authenticate the agent.",
      })
    }

    // Update credentials with latest tokens from database
    if (credData.oauthData) {
      credData.oauthData.accessToken = tokens.accessToken
      if (tokens.refreshToken) {
        credData.oauthData.refreshToken = tokens.refreshToken
      }
      // Only update expiresAt if it exists and is valid
      if (tokens.expiresAt) {
        credData.oauthData.expiresAt =
          tokens.expiresAt instanceof Date ? tokens.expiresAt : new Date(tokens.expiresAt)
      }

      logger.info("[ManualUpload] Updated credentials with tokens", {
        agentId,
        hasAccessToken: !!credData.oauthData.accessToken,
        hasRefreshToken: !!credData.oauthData.refreshToken,
        expiresAt: credData.oauthData.expiresAt?.toISOString(),
        expiresAtType: typeof credData.oauthData.expiresAt,
      })
    } else {
      logger.error("[ManualUpload] credData.oauthData is missing", {
        agentId,
        credDataKeys: Object.keys(credData || {}),
      })
      throw new TRPCError({
        code: "BAD_REQUEST",
        message: "OAuth data structure is invalid",
      })
    }

    // Resolve usernames to userIds from existing records (candidates or activity) first
    let resolvedProfiles: Array<{
      userId: string
      username: string
      name: string
      bio: string
      profileImageUrl?: string
      followerCount: number
      followingCount: number
      tweetCount: number
      isVerified: boolean
      accountCreatedAt?: Date
    }> = []
    if (usernames.length > 0) {
      const normalizedUsernames = usernames
        .map((u) =>
          String(u || "")
            .trim()
            .replace(/^@/, ""),
        )
        .filter((u) => u.length > 0)
      if (normalizedUsernames.length > 0) {
        // Step 1: Check existing records in database
        const existingFromActivity = await db
          .select({
            targetUserId: followActivityTable.targetUserId,
            targetUsername: followActivityTable.targetUsername,
          })
          .from(followActivityTable)
          .where(
            and(
              eq(followActivityTable.agentId, agentId),
              inArray(followActivityTable.targetUsername, normalizedUsernames),
            ),
          )
        const existingFromCandidates = await db
          .select({
            targetUserId: followCandidatesTable.targetUserId,
            targetUsername: followCandidatesTable.targetUsername,
          })
          .from(followCandidatesTable)
          .where(
            and(
              eq(followCandidatesTable.agentId, agentId),
              inArray(followCandidatesTable.targetUsername, normalizedUsernames),
            ),
          )
        const seen = new Map<string, string>()
        for (const r of existingFromActivity) {
          if (r.targetUserId && r.targetUsername && !seen.has(r.targetUsername)) {
            seen.set(r.targetUsername, r.targetUserId)
          }
        }
        for (const r of existingFromCandidates) {
          if (r.targetUserId && r.targetUsername && !seen.has(r.targetUsername)) {
            seen.set(r.targetUsername, r.targetUserId)
          }
        }

        // Build profiles from existing database records
        resolvedProfiles = Array.from(seen.entries()).map(([uname, uid]) => ({
          userId: uid,
          username: uname,
          name: `User ${uname}`,
          bio: "",
          profileImageUrl: undefined,
          followerCount: 0,
          followingCount: 0,
          tweetCount: 0,
          isVerified: false,
          accountCreatedAt: undefined,
        }))

        // Step 2: Find usernames NOT in database and fetch from Twitter API
        const usernamesNotInDb = normalizedUsernames.filter((u) => !seen.has(u))

        if (usernamesNotInDb.length > 0) {
          try {
            logger.info("[ManualUpload] Fetching profiles from Twitter API", {
              agentId,
              count: usernamesNotInDb.length,
              usernames: usernamesNotInDb.slice(0, 10), // Log first 10 for debugging
            })

            // Initialize Twitter OAuth client
            const oauthClient = new TwitterOAuthClient(credData as any, clientSecret, cred.id)

            // Fetch profiles from Twitter API
            const apiProfiles = await oauthClient.getUsersByUsernames(usernamesNotInDb)

            logger.info("[ManualUpload] Successfully fetched profiles from Twitter API", {
              agentId,
              requested: usernamesNotInDb.length,
              fetched: apiProfiles.length,
            })

            // Merge API results with database results
            resolvedProfiles.push(...apiProfiles)
          } catch (error) {
            logger.error("[ManualUpload] Failed to fetch profiles from Twitter API", {
              agentId,
              error: error instanceof Error ? error.message : String(error),
              usernames: usernamesNotInDb,
            })
            // Continue with existing profiles - don't fail the entire upload
            // Users will see partial success in the response
          }
        }
      }
    }

    // Build profiles from raw numeric IDs - fetch from Twitter API if possible
    const numericIds = userIdsRaw
      .map((id) => String(id || "").trim())
      .filter((id) => /^\d+$/.test(id))
      .filter((id) => !resolvedProfiles.some((p: any) => p.userId === id))

    let rawProfiles: Array<{
      userId: string
      username: string
      name: string
      bio: string
      profileImageUrl?: string
      followerCount: number
      followingCount: number
      tweetCount: number
      isVerified: boolean
      accountCreatedAt?: Date
    }> = []

    if (numericIds.length > 0) {
      try {
        logger.info("[ManualUpload] Fetching user profiles by IDs from Twitter API", {
          agentId,
          count: numericIds.length,
        })

        // Initialize Twitter OAuth client if not already done
        const oauthClient = new TwitterOAuthClient(credData as any, clientSecret, cred.id)

        // Fetch profiles from Twitter API using user IDs
        const apiProfilesByIds = await oauthClient.getUsersByIds(numericIds)

        logger.info("[ManualUpload] Successfully fetched profiles by IDs from Twitter API", {
          agentId,
          requested: numericIds.length,
          fetched: apiProfilesByIds.length,
        })

        rawProfiles = apiProfilesByIds
      } catch (error) {
        logger.error(
          "[ManualUpload] Failed to fetch profiles by IDs from Twitter API, using placeholders",
          {
            agentId,
            error: error instanceof Error ? error.message : String(error),
            userIds: numericIds,
          },
        )
        // Fallback to placeholder profiles if API call fails
        rawProfiles = numericIds.map((id) => ({
          userId: id,
          username: `unknown_${id.substring(0, 8)}`,
          name: `User ID ${id.substring(0, 8)}...`,
          bio: "",
          profileImageUrl: undefined as string | undefined,
          followerCount: 0,
          followingCount: 0,
          tweetCount: 0,
          isVerified: false,
          accountCreatedAt: undefined as Date | undefined,
        }))
      }
    }

    const profiles = [...resolvedProfiles, ...rawProfiles]

    if (profiles.length === 0) {
      return {
        success: true,
        message: "No valid profiles to import",
        provided: usernames.length + userIdsRaw.length,
        resolved: 0,
        stored: 0,
        skippedExisting: 0,
        label,
      }
    }

    // De-dup against existing follows/candidates
    const userIds = profiles.map((p) => p.userId)

    const existingFollows = await db
      .select({ targetUserId: followActivityTable.targetUserId })
      .from(followActivityTable)
      .where(
        and(
          eq(followActivityTable.agentId, agentId),
          inArray(followActivityTable.targetUserId, userIds),
          inArray(followActivityTable.status, ["queued", "followed", "unfollowed"]),
        ),
      )

    const existingUserIds = new Set(existingFollows.map((f) => f.targetUserId))

    const existingCandidates = await db
      .select({ targetUserId: followCandidatesTable.targetUserId })
      .from(followCandidatesTable)
      .where(
        and(
          eq(followCandidatesTable.agentId, agentId),
          inArray(followCandidatesTable.targetUserId, userIds),
          inArray(followCandidatesTable.status, ["pending", "followed"]),
        ),
      )

    for (const c of existingCandidates) {
      existingUserIds.add(c.targetUserId)
    }

    const filtered = profiles.filter((p) => !existingUserIds.has(p.userId))
    const skippedExisting = profiles.length - filtered.length

    // Prepare candidate records with high score (manual intent)
    const expiresAt = new Date()
    expiresAt.setDate(expiresAt.getDate() + 7)

    const records: NewFollowCandidate[] = filtered.map((p) => ({
      agentId: agentId,
      targetUserId: p.userId,
      targetUsername: p.username,
      targetName: p.name,
      targetBio: p.bio,
      targetProfileImageUrl: p.profileImageUrl,
      followerCount: p.followerCount,
      followingCount: p.followingCount,
      tweetCount: p.tweetCount,
      isVerified: p.isVerified,
      accountCreatedAt: p.accountCreatedAt,
      relevanceScore: 1.0,
      activityScore: null as any,
      healthScore: null as any,
      engagementScore: null as any,
      totalScore: 1.0,
      discoveryMethod: "manual_upload" as any,
      discoveredFrom: label,
      discoveryContext: `Manual upload: ${label}`,
      status: "pending",
      expiresAt,
    }))

    // Insert in batches
    let insertedCount = 0
    for (let i = 0; i < records.length; i += 50) {
      const batch = records.slice(i, i + 50)
      await db.insert(followCandidatesTable).values(batch)
      insertedCount += batch.length
    }

    logger.info("[ManualUpload] Completed import", {
      agentId,
      provided: usernames.length + userIdsRaw.length,
      resolved: profiles.length,
      stored: insertedCount,
      skippedExisting,
      label,
    })

    return {
      success: true,
      provided: usernames.length + userIdsRaw.length,
      resolved: profiles.length,
      stored: insertedCount,
      skippedExisting,
      label,
    }
  } catch (error) {
    if (error instanceof TRPCError) {
      throw error
    }

    logger.error("Failed to upload manual follow candidates", {
      agentId,
      error: error instanceof Error ? error.message : String(error),
    })
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: error instanceof Error ? error.message : "Failed to upload follow candidates",
    })
  }
}

export async function getFollowSettings(
  input: z.infer<typeof getFollowSettingsSchema>,
  ctx: TRPCContext,
) {
  const { agentId } = input

  if (!ctx.userId) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You must be logged in to fetch follow settings",
    })
  }

  const canAccess = await validateAgentAccess(agentId, ctx.userId, "viewer")
  if (!canAccess) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You do not have permission to view follow settings for this agent",
    })
  }

  try {
    let [settings] = await db
      .select()
      .from(followSettingsTable)
      .where(eq(followSettingsTable.agentId, agentId))
      .limit(1)
    if (!settings) {
      await db.insert(followSettingsTable).values({ agentId } as any)
      ;[settings] = await db
        .select()
        .from(followSettingsTable)
        .where(eq(followSettingsTable.agentId, agentId))
        .limit(1)
    }
    return { success: true, settings }
  } catch (err) {
    logger.error("Failed to fetch follow settings", {
      agentId,
      error: err instanceof Error ? err.message : String(err),
    })
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "Failed to fetch settings",
    })
  }
}

export async function updateFollowSettings(
  input: z.infer<typeof updateFollowSettingsSchema>,
  ctx: TRPCContext,
) {
  const { agentId, patch } = input

  if (!ctx.userId) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You must be logged in to update follow settings",
    })
  }

  const canAccess = await validateAgentAccess(agentId, ctx.userId, "member")
  if (!canAccess) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You do not have permission to update follow settings for this agent",
    })
  }

  if (!agentId || typeof patch !== "object" || patch == null) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Missing agentId or patch",
    })
  }

  try {
    let [settings] = await db
      .select()
      .from(followSettingsTable)
      .where(eq(followSettingsTable.agentId, agentId))
      .limit(1)
    if (!settings) {
      await db.insert(followSettingsTable).values({ agentId } as any)
      ;[settings] = await db
        .select()
        .from(followSettingsTable)
        .where(eq(followSettingsTable.agentId, agentId))
        .limit(1)
    }

    const allowedKeys = new Set([
      "enabled",
      "mode",
      "dailyFollowLimit",
      "dailyUnfollowLimit",
      "minDelaySeconds",
      "maxDelaySeconds",
      "unfollowPolicy",
      "gracePeriodDays",
      "minRelevanceScore",
      "pauseOnRateLimit",
      "pauseOnErrors",
      "errorThreshold",
    ])
    const next: any = {}
    for (const [k, v] of Object.entries(patch)) {
      if (allowedKeys.has(k)) {
        next[k] = v
      }
    }
    if ("minDelaySeconds" in next) {
      next.minDelaySeconds = Math.max(0, parseInt(String(next.minDelaySeconds) || "0", 10))
    }
    if ("maxDelaySeconds" in next) {
      next.maxDelaySeconds = Math.max(0, parseInt(String(next.maxDelaySeconds) || "0", 10))
    }
    if (
      "minDelaySeconds" in next &&
      "maxDelaySeconds" in next &&
      next.maxDelaySeconds < next.minDelaySeconds
    ) {
      const tmp = next.minDelaySeconds
      next.minDelaySeconds = next.maxDelaySeconds
      next.maxDelaySeconds = tmp
    }
    if ("dailyFollowLimit" in next) {
      next.dailyFollowLimit = Math.max(0, parseInt(String(next.dailyFollowLimit) || "0", 10))
    }
    if ("dailyUnfollowLimit" in next) {
      next.dailyUnfollowLimit = Math.max(0, parseInt(String(next.dailyUnfollowLimit) || "0", 10))
    }
    if ("gracePeriodDays" in next) {
      next.gracePeriodDays = Math.max(
        0,
        Math.min(365, parseInt(String(next.gracePeriodDays) || "0", 10)),
      )
    }
    if ("minRelevanceScore" in next) {
      const n = Number(next.minRelevanceScore)
      next.minRelevanceScore = isNaN(n)
        ? (settings as any).minRelevanceScore
        : Math.max(0, Math.min(1, n))
    }
    if ("errorThreshold" in next) {
      next.errorThreshold = Math.max(
        1,
        Math.min(1000, parseInt(String(next.errorThreshold) || "1", 10)),
      )
    }
    if ("mode" in next) {
      const m = String(next.mode)
      const allowed = new Set(followModeEnum.enumValues)
      if (!allowed.has(m as any)) delete next.mode
    }
    if ("unfollowPolicy" in next) {
      const p = String(next.unfollowPolicy)
      const allowed = new Set(followPolicyEnum.enumValues)
      if (!allowed.has(p as any)) delete next.unfollowPolicy
    }
    if ("enabled" in next) next.enabled = Boolean(next.enabled)
    if ("pauseOnRateLimit" in next) next.pauseOnRateLimit = Boolean(next.pauseOnRateLimit)
    if ("pauseOnErrors" in next) next.pauseOnErrors = Boolean(next.pauseOnErrors)

    next.updatedAt = new Date()
    await db.update(followSettingsTable).set(next).where(eq(followSettingsTable.agentId, agentId))
    const [updated] = await db
      .select()
      .from(followSettingsTable)
      .where(eq(followSettingsTable.agentId, agentId))
      .limit(1)

    return { success: true, settings: updated }
  } catch (err) {
    logger.error("Failed to update follow settings", {
      agentId,
      error: err instanceof Error ? err.message : String(err),
    })
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "Failed to update settings",
    })
  }
}

export async function setWhitelist(input: z.infer<typeof setWhitelistSchema>, ctx: TRPCContext) {
  const { agentId, isWhitelisted, targetUserId, targetUsername, reason } = input

  if (!ctx.userId) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You must be logged in to set whitelist",
    })
  }

  const canAccess = await validateAgentAccess(agentId, ctx.userId, "member")
  if (!canAccess) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You do not have permission to set whitelist for this agent",
    })
  }

  if (!agentId) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "agentId is required",
    })
  }
  if (typeof isWhitelisted !== "boolean") {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "isWhitelisted must be boolean",
    })
  }
  if (!targetUserId && !targetUsername) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Provide targetUserId or targetUsername",
    })
  }

  try {
    // Load agent
    const agent = await db.query.agentsTable.findFirst({
      where: eq(agentsTable.id, agentId),
    })
    if (!agent) {
      throw new TRPCError({
        code: "NOT_FOUND",
        message: "Agent not found",
      })
    }
    if ((agent as any).client !== "twitter") {
      throw new TRPCError({
        code: "BAD_REQUEST",
        message: "Only twitter agents are supported",
      })
    }
    if (!(agent as any).credentialsId) {
      throw new TRPCError({
        code: "BAD_REQUEST",
        message: "Agent missing credentials",
      })
    }

    // Resolve userId if username provided using existing DB records
    let resolvedTargetUserId = (targetUserId || "").trim()
    if (!resolvedTargetUserId && targetUsername) {
      const uname = String(targetUsername).trim().replace(/^@/, "")
      const fromActivity = await db
        .select({ targetUserId: followActivityTable.targetUserId })
        .from(followActivityTable)
        .where(
          and(
            eq(followActivityTable.agentId, agentId),
            eq(followActivityTable.targetUsername, uname),
          ),
        )
      if (fromActivity.length > 0 && fromActivity[0].targetUserId) {
        resolvedTargetUserId = fromActivity[0].targetUserId
      } else {
        const fromCandidates = await db
          .select({ targetUserId: followCandidatesTable.targetUserId })
          .from(followCandidatesTable)
          .where(
            and(
              eq(followCandidatesTable.agentId, agentId),
              eq(followCandidatesTable.targetUsername, uname),
            ),
          )
        if (fromCandidates.length > 0 && fromCandidates[0].targetUserId) {
          resolvedTargetUserId = fromCandidates[0].targetUserId
        } else {
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "Username not found in agent records",
          })
        }
      }
    }

    if (!/^\d+$/.test(resolvedTargetUserId)) {
      throw new TRPCError({
        code: "BAD_REQUEST",
        message: "targetUserId must be numeric",
      })
    }

    // Update current followed records for this user
    const now = new Date()
    await db
      .update(followActivityTable)
      .set({
        isWhitelisted: isWhitelisted,
        whitelistedAt: isWhitelisted ? now : null,
        whitelistedReason: isWhitelisted ? reason || "manual" : null,
        updatedAt: now,
      })
      .where(
        and(
          eq(followActivityTable.agentId, agentId),
          eq(followActivityTable.targetUserId, resolvedTargetUserId),
          eq(followActivityTable.status, "followed"),
        ),
      )

    // Drizzle update doesn't return count consistently; fetch count separately
    const affected = await db
      .select({ count: followActivityTable.id })
      .from(followActivityTable)
      .where(
        and(
          eq(followActivityTable.agentId, agentId),
          eq(followActivityTable.targetUserId, resolvedTargetUserId),
          eq(followActivityTable.status, "followed"),
          eq(followActivityTable.isWhitelisted, isWhitelisted),
        ),
      )

    return {
      success: true,
      agentId,
      targetUserId: resolvedTargetUserId,
      isWhitelisted,
      updatedCount: (affected?.length && (affected[0] as any).count) || 0,
    }
  } catch (error) {
    if (error instanceof TRPCError) {
      throw error
    }

    logger.error("Failed to set whitelist", {
      agentId,
      error: error instanceof Error ? error.message : String(error),
    })
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: error instanceof Error ? error.message : "Failed to set whitelist",
    })
  }
}

export async function getWhitelistedUsers(
  input: z.infer<typeof getWhitelistedUsersSchema>,
  ctx: TRPCContext,
) {
  const { agentId } = input

  if (!ctx.userId) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You must be logged in to get whitelisted users",
    })
  }

  const canAccess = await validateAgentAccess(agentId, ctx.userId, "member")
  if (!canAccess) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You do not have permission to view whitelisted users for this agent",
    })
  }

  try {
    const whitelistedUsers = await db
      .select({
        id: followActivityTable.id,
        targetUserId: followActivityTable.targetUserId,
        targetUsername: followActivityTable.targetUsername,
        targetName: followActivityTable.targetName,
        targetBio: followActivityTable.targetBio,
        targetFollowerCount: followActivityTable.targetFollowerCount,
        targetFollowingCount: followActivityTable.targetFollowingCount,
        whitelistedAt: followActivityTable.whitelistedAt,
        whitelistedReason: followActivityTable.whitelistedReason,
        followedAt: followActivityTable.followedAt,
      })
      .from(followActivityTable)
      .where(
        and(
          eq(followActivityTable.agentId, agentId),
          eq(followActivityTable.status, "followed"),
          eq(followActivityTable.isWhitelisted, true),
        ),
      )
      .orderBy(desc(followActivityTable.whitelistedAt))

    return {
      success: true,
      users: whitelistedUsers,
      count: whitelistedUsers.length,
    }
  } catch (error) {
    logger.error("Failed to get whitelisted users:", error)
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "Failed to fetch whitelisted users",
    })
  }
}
