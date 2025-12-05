import { agentMetricsTable, db, sql } from "@squib/db"
import logger from "@squib/logger"
import { Rettiwt } from "rettiwt-api"
import { COOKIE_LIST } from "../data/twitter-cookies"
import { PROXY_LIST } from "../data/twitter-proxies"

type FollowerCountParam = {
  credentialsId: string
  username: string
}

export default async function updateFollowerCounts(params: FollowerCountParam[]) {
  const results: {
    time: Date
    credentialsId: string
    followerCount: number
  }[] = []

  const now = new Date()
  const currentHour = now.getHours()
  const targetHour = Math.floor(currentHour / 6) * 6 // 0, 6, 12, or 18
  const targetTime = new Date(now)
  targetTime.setHours(targetHour, 0, 0, 0)

  let currentCookieIndex = Math.floor(Math.random() * COOKIE_LIST.length)
  let currentProxyIndex = Math.floor(Math.random() * PROXY_LIST.length)

  const rettiwt = new Rettiwt({
    apiKey: COOKIE_LIST[currentCookieIndex],
    proxyUrl: new URL(PROXY_LIST[currentProxyIndex]),
  })
  for (const param of params) {
    const { credentialsId, username } = param
    const user = await rettiwt.user.details(username)
    if (!user) {
      logger.error("User not found for follower count update", {
        context: "updateFollowerCounts",
        username,
        credentialsId,
      })
      continue
    }
    results.push({
      time: targetTime,
      credentialsId,
      followerCount: user.followersCount,
    })
  }

  // Early return if no results to insert
  if (results.length === 0) {
    logger.info("No follower counts to update", {
      context: "updateFollowerCounts",
      targetTime: targetTime.toISOString(),
    })
    return
  }

  try {
    // Perform batch upsert - insert or update if conflict on (time, credentialsId)
    await db
      .insert(agentMetricsTable)
      .values(results)
      .onConflictDoUpdate({
        target: [agentMetricsTable.time, agentMetricsTable.credentialsId],
        set: {
          followerCount: sql`excluded.follower_count`,
        },
      })

    logger.info("Successfully updated follower counts", {
      context: "updateFollowerCounts",
      count: results.length,
      targetTime: targetTime.toISOString(),
    })
  } catch (error) {
    logger.error("Error updating follower counts", {
      context: "updateFollowerCounts",
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    })
    throw error
  }
}
