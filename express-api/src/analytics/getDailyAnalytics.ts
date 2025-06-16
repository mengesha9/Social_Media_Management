import { Rettiwt } from "rettiwt-api"
import { elizaAgentTable, InferSelectModel } from "@squib/db"
import { crawlTimeline } from "../utils/crawlTimeline"
import { COOKIE_LIST } from "../data/twitter-cookies"
import { PROXY_LIST } from "../data/twitter-proxies"

export default async function createAnalyticsPromises(
  agent: InferSelectModel<typeof elizaAgentTable>
) {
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
    {
      limit: 1000,
      cutoffDate: sevenDaysAgo,
    }
  )

  const createdAt = new Date()
  createdAt.setUTCHours(0, 0, 0, 0)
  let client = "twitter"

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
