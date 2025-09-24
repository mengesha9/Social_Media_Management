"use server"

import { db, credentialsTable, oauthTokensTable, agentsTable, eq, desc } from "@squib/db"
import logger from "@squib/logger"

type RedditConnectionStatus =
  | { status: "connected"; statusReason: null }
  | { status: "needs_reauth"; statusReason: string | null }
  | { status: "disconnected"; statusReason: string | null }

export async function getRedditConnectionStatus(agentId: string): Promise<{
  data: RedditConnectionStatus | null
  error: string | null
}> {
  try {
    if (!agentId) {
      return { data: null, error: "agentId is required" }
    }

    // Load agent to obtain credentialsId
    const agent = await db.query.agentsTable.findFirst({
      where: eq(agentsTable.id, agentId),
    })

    if (!agent || !agent.credentialsId) {
      return { data: { status: "disconnected", statusReason: "No credentials linked to agent" }, error: null }
    }

    const credentialsId = agent.credentialsId

    // Ensure credentials exist and are reddit
    const cred = await db.query.credentialsTable.findFirst({
      where: eq(credentialsTable.id, credentialsId),
    })

    if (!cred || cred.client !== "reddit") {
      return { data: { status: "disconnected", statusReason: "No Reddit credentials found" }, error: null }
    }

    // Get latest token row
    const tokens = await db
      .select()
      .from(oauthTokensTable)
      .where(eq(oauthTokensTable.credentialsId, credentialsId))
      .orderBy(desc(oauthTokensTable.createdAt))
      .limit(1)

    if (tokens.length === 0) {
      return { data: { status: "disconnected", statusReason: "No OAuth tokens found" }, error: null }
    }

    const latest = tokens[0]
    const now = new Date()
    const isValid = (!!latest.refreshToken || (!!latest.expiresAt && latest.expiresAt > now))

    if (isValid) {
      return { data: { status: "connected", statusReason: null }, error: null }
    }

    return {
      data: { status: "needs_reauth", statusReason: "Token expired and no refresh token present" },
      error: null,
    }
  } catch (error) {
    logger.error("[getRedditConnectionStatus] Failed", { error })
    return { data: null, error: "Failed to get Reddit connection status" }
  }
}


