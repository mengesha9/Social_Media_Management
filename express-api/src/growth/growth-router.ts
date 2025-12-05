import {
  agentsTable,
  and,
  credentialsTable,
  db,
  eq,
  followActivityTable,
  followCandidatesTable,
  followModeEnum,
  followPolicyEnum,
  followSettingsTable,
  inArray,
  type NewFollowCandidate,
} from "@squib/db"
import logger from "@squib/logger"
import express from "express"

const router = express.Router()

type ManualUploadRequest = {
  agentId: string
  usernames?: string[]
  userIds?: string[]
  label?: string
}

type WhitelistRequest = {
  agentId: string
  targetUserId?: string
  targetUsername?: string
  isWhitelisted: boolean
  reason?: string
}

router.post("/follow-candidates/manual-upload", async (req, res) => {
  try {
    const body = req.body as ManualUploadRequest
    const { agentId } = body || {}

    if (!agentId) {
      return res.status(400).json({ success: false, error: "agentId is required" })
    }

    const usernames = Array.isArray(body.usernames) ? body.usernames : []
    const userIdsRaw = Array.isArray(body.userIds) ? body.userIds : []
    const label = (body.label || "manual").trim()

    if (usernames.length === 0 && userIdsRaw.length === 0) {
      return res.status(400).json({ success: false, error: "Provide usernames or userIds" })
    }

    // Load agent
    const agent = await db.query.agentsTable.findFirst({
      where: eq(agentsTable.id, agentId),
    })

    if (!agent) {
      return res.status(404).json({ success: false, error: "Agent not found" })
    }

    if ((agent as any).client !== "twitter") {
      return res.status(400).json({ success: false, error: "Only twitter agents are supported" })
    }

    if (!(agent as any).credentialsId) {
      return res.status(400).json({ success: false, error: "Agent missing credentials" })
    }

    const cred = await db.query.credentialsTable.findFirst({
      where: eq(credentialsTable.id, (agent as any).credentialsId as string),
    })

    if (!cred) {
      return res.status(400).json({ success: false, error: "Credentials not found" })
    }

    const credData = (cred as any).data
    if (!credData || !("oauthData" in credData)) {
      return res
        .status(400)
        .json({ success: false, error: "Agent does not have OAuth credentials" })
    }

    const clientSecret = process.env.TWITTER_CLIENT_SECRET
    if (!clientSecret) {
      return res.status(500).json({ success: false, error: "TWITTER_CLIENT_SECRET not configured" })
    }

    // Resolve usernames to userIds from existing records (candidates or activity) to avoid external deps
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
      }
    }

    // Build profiles from raw numeric IDs
    const numericIds = userIdsRaw
      .map((id) => String(id || "").trim())
      .filter((id) => /^\d+$/.test(id))

    const rawProfiles = numericIds
      .filter((id) => !resolvedProfiles.some((p: any) => p.userId === id))
      .map((id) => ({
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

    const profiles = [...resolvedProfiles, ...rawProfiles]

    if (profiles.length === 0) {
      return res.status(200).json({
        success: true,
        message: "No valid profiles to import",
        provided: usernames.length + userIdsRaw.length,
        resolved: 0,
        stored: 0,
        skippedExisting: 0,
      })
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

    return res.status(200).json({
      success: true,
      provided: usernames.length + userIdsRaw.length,
      resolved: profiles.length,
      stored: insertedCount,
      skippedExisting,
      label,
    })
  } catch (error) {
    logger.error("Manual upload failed:", error)
    return res.status(500).json({ success: false, error: "Internal Server Error" })
  }
})

// -------------------------------
// Follow Settings: GET / update
// -------------------------------

// Get or create follow settings for an agent
router.get("/follow-settings/:agentId", async (req, res) => {
  const agentId = String(req.params.agentId)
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
    return res.json({ success: true, settings })
  } catch (err) {
    return res.status(502).json({ success: false, error: "Failed to fetch settings" })
  }
})

// Update selected fields on follow settings
router.post("/follow-settings/update", async (req, res) => {
  const { agentId, patch } = req.body as {
    agentId: string
    patch: Record<string, unknown>
  }
  if (!agentId || typeof patch !== "object" || patch == null) {
    return res.status(400).json({ success: false, error: "Missing agentId or patch" })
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

    return res.json({ success: true, settings: updated })
  } catch (err) {
    return res.status(502).json({ success: false, error: "Failed to update settings" })
  }
})
/**
 * Set or clear whitelist flag for a currently-followed user.
 * Body: { agentId, targetUserId? , targetUsername?, isWhitelisted, reason? }
 * If targetUsername is provided, we resolve to userId via Twitter API.
 */
router.post("/whitelist", async (req, res) => {
  try {
    const body = req.body as WhitelistRequest
    const { agentId, isWhitelisted } = body || {}

    if (!agentId) {
      return res.status(400).json({ success: false, error: "agentId is required" })
    }
    if (typeof isWhitelisted !== "boolean") {
      return res.status(400).json({ success: false, error: "isWhitelisted must be boolean" })
    }
    if (!body.targetUserId && !body.targetUsername) {
      return res
        .status(400)
        .json({ success: false, error: "Provide targetUserId or targetUsername" })
    }

    // Load agent
    const agent = await db.query.agentsTable.findFirst({
      where: eq(agentsTable.id, agentId),
    })
    if (!agent) {
      return res.status(404).json({ success: false, error: "Agent not found" })
    }
    if ((agent as any).client !== "twitter") {
      return res.status(400).json({ success: false, error: "Only twitter agents are supported" })
    }
    if (!(agent as any).credentialsId) {
      return res.status(400).json({ success: false, error: "Agent missing credentials" })
    }

    // Resolve userId if username provided using existing DB records
    let targetUserId = (body.targetUserId || "").trim()
    if (!targetUserId && body.targetUsername) {
      const uname = String(body.targetUsername).trim().replace(/^@/, "")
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
        targetUserId = fromActivity[0].targetUserId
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
          targetUserId = fromCandidates[0].targetUserId
        } else {
          return res
            .status(404)
            .json({ success: false, error: "Username not found in agent records" })
        }
      }
    }

    if (!/^\d+$/.test(targetUserId)) {
      return res.status(400).json({ success: false, error: "targetUserId must be numeric" })
    }

    // Update current followed records for this user
    const now = new Date()
    const updateResult = await db
      .update(followActivityTable)
      .set({
        isWhitelisted: isWhitelisted,
        whitelistedAt: isWhitelisted ? now : null,
        whitelistedReason: isWhitelisted ? body.reason || "manual" : null,
        updatedAt: now,
      })
      .where(
        and(
          eq(followActivityTable.agentId, agentId),
          eq(followActivityTable.targetUserId, targetUserId),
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
          eq(followActivityTable.targetUserId, targetUserId),
          eq(followActivityTable.status, "followed"),
          eq(followActivityTable.isWhitelisted, isWhitelisted),
        ),
      )

    return res.status(200).json({
      success: true,
      agentId,
      targetUserId,
      isWhitelisted,
      updatedCount: (affected?.length && (affected[0] as any).count) || 0,
    })
  } catch (error) {
    logger.error("Whitelist toggle failed:", error)
    return res.status(500).json({ success: false, error: "Internal Server Error" })
  }
})

export default router
