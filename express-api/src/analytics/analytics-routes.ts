import { Router } from "express"
import {
  agentMetricsTable,
  agentTweetDataDumpTable,
  db,
  elizaAgentTable,
  eq,
  InferSelectModel,
} from "@squib/db"
import { Rettiwt, Tweet } from "rettiwt-api"
import { crawlTimeline } from "../utils/crawlTimeline"
import { PROXY_LIST } from "../utils/proxies"
import { COOKIE_LIST } from "../utils/cookies"

const router = Router()

// Mount the update-table route under /update-table

const createAnalyticsPromises = async (
  agent: InferSelectModel<typeof elizaAgentTable>
) => {
  const rettiwt = new Rettiwt({
    apiKey: COOKIE_LIST[0],
    proxyUrl: new URL(PROXY_LIST[0]),
  })

  let randomCookieIndex = Math.floor(Math.random() * COOKIE_LIST.length)
  let randomProxyIndex = Math.floor(Math.random() * PROXY_LIST.length)

  rettiwt.apiKey = COOKIE_LIST[randomCookieIndex]
  rettiwt.proxyUrl = new URL(PROXY_LIST[randomProxyIndex])

  const userData = await rettiwt.user.details(agent.settings.TWITTER_USERNAME)

  if (!userData) {
    return null
  }

  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
  const { tweets } = await crawlTimeline(
    userData.id,
    userData.pinnedTweet || null,
    sevenDaysAgo
  )

  const createdAt = new Date()
  createdAt.setUTCHours(0, 0, 0, 0)
  let client = "twitter"

  //   if (agent.plugins.includes("@elizaos/plugin-twitter")) {
  //     client = "twitter"
  //   }

  return {
    tweets: tweets,
    analytics: {
      time: createdAt,
      agentId: agent.id,
      client: client,
      followerCount: userData.followersCount,
      followingCount: userData.followingsCount,
      likesReceivedCount: userData.likeCount,
      repostsReceivedCount: tweets.reduce((acc, tweet) => {
        return acc + (tweet.retweetCount || 0)
      }, 0),
      repliesReceivedCount: tweets.reduce((acc, tweet) => {
        return acc + (tweet.replyCount || 0)
      }, 0),
    },
  }
}

router.post("/daily-analytics", async (_, res) => {
  const agents = await db.query.elizaAgentTable.findMany()

  if (agents.length === 0) {
    res.status(200).json({ message: "No agents found" })
    return
  }

  const getAnalytics = async () => {
    const analyticsPromises = agents.map(createAnalyticsPromises)
    const analytics = (await Promise.all(analyticsPromises)).filter(
      (item) => item !== null
    )

    // Insert analytics data
    await db
      .insert(agentMetricsTable)
      .values(analytics.map((item) => item.analytics))

    // Process and save tweets without duplicates
    for (const item of analytics) {
      if (!item.tweets.length) continue

      const agentId = item.analytics.agentId
      
      // Prepare tweets for insertion
      const tweetsToInsert = []
      
      for (const tweet of item.tweets) {
        if (!tweet.id) continue
        
        // Check if tweet already exists
        const existingTweet = await db.query.agentTweetDataDumpTable.findFirst({
          where: eq(agentTweetDataDumpTable.tweetId, tweet.id)
        })
        
        if (!existingTweet) {
          tweetsToInsert.push({
            agentId,
            userName: tweet.tweetBy?.userName || "",
            authorId: tweet.tweetBy?.id || "",
            type: tweet.retweetedTweet ? "retweet" : tweet.replyTo ? "reply" : "tweet",
            tweetCreatedAt: tweet.createdAt ? new Date(tweet.createdAt) : null,
            tweetId: tweet.id,
            tweetData: tweet,
          })
        }
      }
      
      // Insert new tweets in batches if any exist
      if (tweetsToInsert.length > 0) {
        // Type assertion to match the expected schema
        await db.insert(agentTweetDataDumpTable).values(tweetsToInsert as any[])
      }
    }
  }

  getAnalytics()

  res.status(200).json({ message: "Analytics updating..." })
})

export default router
