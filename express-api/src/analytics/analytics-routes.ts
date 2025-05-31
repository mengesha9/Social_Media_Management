import { Router } from "express"
import {
  agentMetricsTable,
  agentTopTweetsTable,
  db,
  elizaAgentTable,
  InferSelectModel,
  eq,
} from "@squib/db"
import { Rettiwt } from "rettiwt-api"
import { crawlTimeline } from "../utils/crawlTimeline"
import { PROXY_LIST } from "../utils/proxies"
import { COOKIE_LIST } from "../utils/cookies"
import { sql } from "drizzle-orm"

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
        return acc + tweet.retweetCount
      }, 0),
      repliesReceivedCount: tweets.reduce((acc, tweet) => {
        return acc + tweet.replyCount
      }, 0),
    },
  }
}

const saveTweets = async (agentId: string, tweets: any[]) => {
  // Get existing tweet IDs for this agent to avoid duplicates
  const existingTweets = await db.query.agentTopTweetsTable.findMany({
    where: eq(agentTopTweetsTable.agentId, agentId),
    columns: { tweetUrl: true }
  })
  
  const existingTweetUrls = new Set(existingTweets.map(t => t.tweetUrl))
  
  // Process and sort tweets by engagement
  const tweetsWithScore = tweets.map(tweet => ({
    tweet,
    score: (tweet.likes || 0) + (tweet.replyCount || 0) + (tweet.retweetCount || 0)
  }))
  
  // Sort by total engagement score
  tweetsWithScore.sort((a, b) => b.score - a.score)
  
  // Take top tweets (limit to avoid saving too many)
  const topTweets = tweetsWithScore.slice(0, 20)
  
  // Filter out duplicates and prepare for insertion
  const tweetsToInsert = topTweets
    .filter(t => t.tweet.permanentUrl && !existingTweetUrls.has(t.tweet.permanentUrl))
    .map(t => ({
      agentId,
      tweet: t.tweet.text || "",
      likesCount: t.tweet.likes || 0,
      repliesCount: t.tweet.replyCount || 0,
      repostsCount: t.tweet.retweetCount || 0,
      postedAt: t.tweet.timeParsed || new Date(t.tweet.timestamp || Date.now()),
      tweetUrl: t.tweet.permanentUrl || ""
    }))
  
  if (tweetsToInsert.length > 0) {
    await db.insert(agentTopTweetsTable).values(tweetsToInsert)
  }
  
  return tweetsToInsert.length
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

    // Insert metrics data
    await db
      .insert(agentMetricsTable)
      .values(analytics.map((item) => item.analytics))
    
    // Save tweets for each agent
    const tweetResults = await Promise.all(
      analytics.map(item => saveTweets(item.analytics.agentId, item.tweets))
    )
    
    const totalTweetsSaved = tweetResults.reduce((sum, count) => sum + count, 0)
    console.log(`Saved ${totalTweetsSaved} new tweets to the database`)
  }

  getAnalytics()

  res.status(200).json({ message: "Analytics updating..." })
})

export default router
