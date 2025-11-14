/**
 * Utility script to clear failed follow attempts and retry
 * 
 * Usage:
 * 1. Clear all failed follows: node -r esbuild-register src/platforms/twitter/follow-retry-utility.ts clear <agentId>
 * 2. Retry failed follows: node -r esbuild-register src/platforms/twitter/follow-retry-utility.ts retry <agentId>
 * 3. Check OAuth scopes: node -r esbuild-register src/platforms/twitter/follow-retry-utility.ts check-scopes <agentId>
 */

import logger from "@squib/logger"
import { db, eq, and, sql, agentsTable, credentialsTable } from "@squib/db"
import { TwitterFollowScheduler } from "./follow-scheduler"
import { TwitterOAuthClient } from "@squib/twitter-oauth"

async function clearFailedFollows(agentId: string): Promise<void> {
  logger.info(`Clearing failed follows for agent ${agentId}`)

  // Get agent data
  const agent = await db
    .select()
    .from(agentsTable)
    .where(eq(agentsTable.id, agentId))
    .limit(1)

  if (agent.length === 0) {
    throw new Error(`Agent not found: ${agentId}`)
  }

  if (!agent[0].credentialsId) {
    throw new Error(`Agent ${agentId} has no credentials associated`)
  }

  // Get credentials
  const credentials = await db
    .select()
    .from(credentialsTable)
    .where(eq(credentialsTable.id, agent[0].credentialsId))
    .limit(1)

  if (credentials.length === 0) {
    throw new Error(`Credentials not found for agent ${agentId}`)
  }

  // Create scheduler instance
  const oauthClient = new TwitterOAuthClient(
    credentials[0].data as any,
    process.env.TWITTER_CLIENT_SECRET!,
    credentials[0].id
  )

  const scheduler = new TwitterFollowScheduler(agent[0] as any, oauthClient)
  await scheduler.initialize()

  // Clear all failed follows
  const count = await scheduler.clearAllFailedFollows()
  logger.info(`✅ Cleared ${count} failed follow attempts`)
}

async function retryFailedFollows(agentId: string, maxRetries: number = 3): Promise<void> {
  logger.info(`Retrying failed follows for agent ${agentId}`)

  // Get agent data
  const agent = await db
    .select()
    .from(agentsTable)
    .where(eq(agentsTable.id, agentId))
    .limit(1)

  if (agent.length === 0) {
    throw new Error(`Agent not found: ${agentId}`)
  }

  if (!agent[0].credentialsId) {
    throw new Error(`Agent ${agentId} has no credentials associated`)
  }

  // Get credentials
  const credentials = await db
    .select()
    .from(credentialsTable)
    .where(eq(credentialsTable.id, agent[0].credentialsId))
    .limit(1)

  if (credentials.length === 0) {
    throw new Error(`Credentials not found for agent ${agentId}`)
  }

  // Create scheduler instance
  const oauthClient = new TwitterOAuthClient(
    credentials[0].data as any,
    process.env.TWITTER_CLIENT_SECRET!,
    credentials[0].id
  )

  const scheduler = new TwitterFollowScheduler(agent[0] as any, oauthClient)
  await scheduler.initialize()

  // Retry failed follows (with retry limit)
  const result = await scheduler.retryFailedFollows(maxRetries, 5) // Retry attempts older than 5 minutes
  logger.info(`✅ Retry complete: ${result.deleted} deleted, ${result.reset} reset for retry`)
}

async function unpauseScheduler(agentId: string): Promise<void> {
  logger.info(`Unpausing follow scheduler for agent ${agentId}`)

  const { followSettingsTable } = await import("@squib/db")
  
  await db
    .update(followSettingsTable)
    .set({
      isPaused: false,
      pausedReason: null,
      pausedAt: null,
      updatedAt: new Date(),
    })
    .where(eq(followSettingsTable.agentId, agentId))

  logger.info(`✅ Follow scheduler unpaused successfully!`)
}

async function setTestingMode(agentId: string): Promise<void> {
  logger.info(`Setting follow scheduler to TESTING MODE for agent ${agentId}`)

  const { followSettingsTable } = await import("@squib/db")
  
  // Get current settings to display before/after
  const [currentSettings] = await db
    .select()
    .from(followSettingsTable)
    .where(eq(followSettingsTable.agentId, agentId))
    .limit(1)

  if (!currentSettings) {
    throw new Error(`No follow settings found for agent ${agentId}`)
  }

  logger.info(`Current settings:`, {
    errorThreshold: currentSettings.errorThreshold,
    pauseOnErrors: currentSettings.pauseOnErrors,
    isPaused: currentSettings.isPaused,
    dailyFollowLimit: currentSettings.dailyFollowLimit,
    dailyUnfollowLimit: currentSettings.dailyUnfollowLimit,
  })

  // Update settings for testing mode
  await db
    .update(followSettingsTable)
    .set({
      // Enable auto mode
      enabled: true,
      mode: "auto",
      
      // TESTING TRIGGER: Set minRelevanceScore to 0 to trigger verified discovery
      minRelevanceScore: 0, // 0 = testing mode (discover verified users), >0 = production mode
      
      // Relax error handling
      errorThreshold: 100, // Allow 100 errors before pausing
      pauseOnErrors: false, // Don't auto-pause on errors
      pauseOnRateLimit: true, // Still pause on rate limits (important!)
      
      // Unpause if currently paused
      isPaused: false,
      pausedReason: null,
      pausedAt: null,
      
      // Keep existing limits or set testing limits
      // dailyFollowLimit: 150, // Already set
      // dailyUnfollowLimit: 150, // Already set
      
      updatedAt: new Date(),
    })
    .where(eq(followSettingsTable.agentId, agentId))

  logger.info(`✅ Testing mode enabled!`, {
    mode: "auto",
    minRelevanceScore: "0 (TESTING - will discover verified/popular users only)",
    errorThreshold: "100 (was: " + currentSettings.errorThreshold + ")",
    pauseOnErrors: "false (was: " + currentSettings.pauseOnErrors + ")",
    isPaused: "false",
    message: "Scheduler will discover verified users (5k+ followers) and NOT auto-pause on errors"
  })
  
  logger.warn(`⚠️  REMINDER: Set minRelevanceScore back to 0.6 for production engagement-based discovery!`)
}

async function verifyFollowedUsers(agentId: string): Promise<void> {
  logger.info(`Verifying followed users for agent ${agentId}`)

  // Get agent data
  const agent = await db
    .select()
    .from(agentsTable)
    .where(eq(agentsTable.id, agentId))
    .limit(1)

  if (agent.length === 0) {
    throw new Error(`Agent not found: ${agentId}`)
  }

  if (!agent[0].credentialsId) {
    throw new Error(`Agent ${agentId} has no credentials associated`)
  }

  // Get credentials
  const credentials = await db
    .select()
    .from(credentialsTable)
    .where(eq(credentialsTable.id, agent[0].credentialsId))
    .limit(1)

  if (credentials.length === 0) {
    throw new Error(`Credentials not found for agent ${agentId}`)
  }

  // Get followed users from database
  const { followActivityTable } = await import("@squib/db")
  const followedUsers = await db
    .select()
    .from(followActivityTable)
    .where(
      and(
        eq(followActivityTable.agentId, agentId),
        eq(followActivityTable.status, "followed")
      )
    )
    .limit(10)

  logger.info(`Found ${followedUsers.length} followed users in database`)

  // Create OAuth client
  const oauthClient = new TwitterOAuthClient(
    credentials[0].data as any,
    process.env.TWITTER_CLIENT_SECRET!,
    credentials[0].id
  )

  logger.info("Checking which users actually exist on Twitter...")

  for (const user of followedUsers) {
    try {
      // Try to look up the user by ID (this will fail if user doesn't exist)
      const response = await fetch(
        `https://api.twitter.com/2/users/${user.targetUserId}?user.fields=username,name,description`,
        {
          headers: {
            Authorization: `Bearer ${(credentials[0].data as any).oauthData.accessToken}`,
          },
        }
      )

      if (response.ok) {
        const data = await response.json()
        logger.info(`✅ User ${user.targetUserId} EXISTS:`, {
          username: `@${data.data.username}`,
          name: data.data.name,
          profile: `https://x.com/${data.data.username}`,
        })
      } else if (response.status === 404) {
        logger.warn(`❌ User ${user.targetUserId} NOT FOUND (deleted/suspended)`)
      } else {
        logger.error(`⚠️  User ${user.targetUserId} - API error: ${response.status}`)
      }
    } catch (error) {
      logger.error(`Error checking user ${user.targetUserId}:`, error)
    }

    // Small delay to avoid rate limiting
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
}

async function resetAllFollowData(agentId: string): Promise<void> {
  logger.warn(`🔥 RESETTING ALL FOLLOW DATA for agent ${agentId}`)
  logger.warn(`This will delete ALL follow activity, candidates, and reset settings!`)

  const { followActivityTable, followCandidatesTable, followSettingsTable } = await import("@squib/db")

  try {
    // 1. Get counts before deletion
    const activityCount = await db
      .select({ count: sql<number>`count(*)` })
      .from(followActivityTable)
      .where(eq(followActivityTable.agentId, agentId))
    
    const candidatesCount = await db
      .select({ count: sql<number>`count(*)` })
      .from(followCandidatesTable)
      .where(eq(followCandidatesTable.agentId, agentId))

    logger.info(`Found ${activityCount[0]?.count || 0} activity records and ${candidatesCount[0]?.count || 0} candidates`)

    // 2. Delete all follow activity records
    await db
      .delete(followActivityTable)
      .where(eq(followActivityTable.agentId, agentId))
    
    logger.info(`✅ Deleted all follow_activity records`)

    // 3. Delete all follow candidates
    await db
      .delete(followCandidatesTable)
      .where(eq(followCandidatesTable.agentId, agentId))
    
    logger.info(`✅ Deleted all follow_candidates records`)

    // 4. Reset follow settings to defaults
    await db
      .update(followSettingsTable)
      .set({
        enabled: false,
        mode: "disabled",
        isPaused: false,
        pausedReason: null,
        pausedAt: null,
        totalFollowed: 0,
        totalUnfollowed: 0,
        lastFollowAt: null,
        lastUnfollowAt: null,
        updatedAt: new Date(),
      })
      .where(eq(followSettingsTable.agentId, agentId))
    
    logger.info(`✅ Reset follow_settings to defaults`)

    logger.info(`🎉 Complete! All follow data cleared for agent ${agentId}`)
    logger.info(`You can now start fresh by enabling the follow feature in your agent settings`)
  } catch (error) {
    logger.error(`❌ Error resetting follow data:`, error)
    throw error
  }
}

async function checkOAuthScopes(agentId: string): Promise<void> {
  logger.info(`Checking OAuth scopes for agent ${agentId}`)

  // Get agent data
  const agent = await db
    .select()
    .from(agentsTable)
    .where(eq(agentsTable.id, agentId))
    .limit(1)

  if (agent.length === 0) {
    throw new Error(`Agent not found: ${agentId}`)
  }

  if (!agent[0].credentialsId) {
    throw new Error(`Agent ${agentId} has no credentials associated`)
  }

  // Get credentials
  const credentials = await db
    .select()
    .from(credentialsTable)
    .where(eq(credentialsTable.id, agent[0].credentialsId))
    .limit(1)

  if (credentials.length === 0) {
    throw new Error(`Credentials not found for agent ${agentId}`)
  }

  const credData = credentials[0].data as any

  if (!("oauthData" in credData)) {
    throw new Error("Not using OAuth credentials")
  }

  const oauthData = credData.oauthData

  logger.info("OAuth Token Info:", {
    userId: oauthData.userId,
    username: `Check: https://x.com/i/user/${oauthData.userId}`,
    scope: oauthData.scope,
    hasFollowsWrite: oauthData.scope?.includes("follows.write"),
    hasFollowsRead: oauthData.scope?.includes("follows.read"),
    hasTweetWrite: oauthData.scope?.includes("tweet.write"),
    expiresAt: oauthData.expiresAt,
    isExpired: new Date(oauthData.expiresAt) <= new Date(),
  })

  // Check if follows.write scope is present
  if (!oauthData.scope?.includes("follows.write")) {
    logger.error("❌ MISSING SCOPE: follows.write")
    logger.error("The user needs to re-authenticate to grant the follows.write permission")
    logger.error("Current scopes:", oauthData.scope)
  } else {
    logger.info("✅ OAuth token has follows.write scope")
  }
}

// Main CLI handler
const command = process.argv[2]
const agentId = process.argv[3]

if (!command || !agentId) {
  console.error("Usage:")
  console.error("  Clear all failed: node -r esbuild-register src/platforms/twitter/follow-retry-utility.ts clear <agentId>")
  console.error("  Retry failed: node -r esbuild-register src/platforms/twitter/follow-retry-utility.ts retry <agentId>")
  console.error("  Unpause scheduler: node -r esbuild-register src/platforms/twitter/follow-retry-utility.ts unpause <agentId>")
  console.error("  Enable testing mode: node -r esbuild-register src/platforms/twitter/follow-retry-utility.ts testing-mode <agentId>")
  console.error("  Verify followed users: node -r esbuild-register src/platforms/twitter/follow-retry-utility.ts verify <agentId>")
  console.error("  Check scopes: node -r esbuild-register src/platforms/twitter/follow-retry-utility.ts check-scopes <agentId>")
  console.error("  RESET ALL DATA: node -r esbuild-register src/platforms/twitter/follow-retry-utility.ts reset <agentId>")
  process.exit(1)
}

(async () => {
  try {
    switch (command) {
      case "clear":
        await clearFailedFollows(agentId)
        break
      case "retry":
        await retryFailedFollows(agentId)
        break
      case "unpause":
        await unpauseScheduler(agentId)
        break
      case "testing-mode":
        await setTestingMode(agentId)
        break
      case "verify":
        await verifyFollowedUsers(agentId)
        break
      case "check-scopes":
        await checkOAuthScopes(agentId)
        break
      case "reset":
        await resetAllFollowData(agentId)
        break
      default:
        logger.error(`Unknown command: ${command}`)
        process.exit(1)
    }

    logger.info("✅ Complete!")
    process.exit(0)
  } catch (error) {
    logger.error("❌ Error:", error)
    process.exit(1)
  }
})()

