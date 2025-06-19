import { Rettiwt, User } from "rettiwt-api"
import { COOKIE_LIST } from "../../data/twitter-cookies"
import { PROXY_LIST } from "../../data/twitter-proxies"
import { RettiwtScrapeResult } from "../../data/CONFIG-character-build"
import { crawlTimeline } from "../../utils/crawlTimeline"
import { db, desc, eq, tweetDumpTable } from "@squib/db"

export default async function getTwitterTimelineByUsername(
  usernames: string[],
  targetUsername: string
) {
  let randomCookieIndex = Math.floor(Math.random() * COOKIE_LIST.length)
  let randomProxyIndex = Math.floor(Math.random() * PROXY_LIST.length)

  let rettiwt: Rettiwt
  try {
    rettiwt = new Rettiwt({
      apiKey: COOKIE_LIST[randomCookieIndex],
      proxyUrl: new URL(PROXY_LIST[randomProxyIndex]),
    })
  } catch (error) {
    console.log(`Failed to initialize rettiwt with cookie.`)
    console.log(error)
    return { results: [], errors: ["Failed to initialize rettiwt"] }
  }

  let results: RettiwtScrapeResult[] = []
  let errors: string[] = []

  for (const username of usernames) {
    console.log(`[Loop] Getting user details for [${username}]`)
    let userDetails: User | undefined
    // first we need to get the users id
    try {
      userDetails = await rettiwt.user.details(username)
      if (!userDetails) {
        errors.push(`User not found: ${username}`)
        continue
      }
    } catch (error) {
      console.log(`Failed to get user details for ${username}.`)
      console.log(error)
      errors.push(`User not found: ${username}`)
      continue
    }

    const userId = userDetails.id
    const pinnedTweetId = userDetails.pinnedTweet
      ? userDetails.pinnedTweet
      : null

    // first check if we have tweets in the db
    const dbTweets = await db.query.tweetDumpTable.findMany({
      where: eq(tweetDumpTable.authorId, userId),
      orderBy: desc(tweetDumpTable.updatedAt),
      limit: 750,
    })

    if (dbTweets.length >= 200) {
      const firstFormatStep = dbTweets
        .filter((tweet) => !tweet.quotedTweetId)
        .map((tweet) => {
          return {
            ...tweet,
            fullText: tweet.fullText.replace(/https:\/\/t\.co\/[^\s\n]*/g, ""),
          }
        })

      const topContentStrings = firstFormatStep
        .sort((a, b) => (b.likeCount || 0) - (a.likeCount || 0))
        .slice(0, 250)
        .map((tweet) => tweet.fullText)
        .filter((tweet) => tweet.trim() !== "")
        .filter((tweet) => tweet.length > 6)
        .filter((tweet) => !tweet.includes("RT: "))

      const contentStrings = firstFormatStep
        .map((tweet) => tweet.fullText)
        .filter((tweet) => tweet.trim() !== "")
        .filter((tweet) => tweet.length > 6)
        .filter((tweet) => !tweet.includes("RT: "))

      results.push({
        // @ts-ignore
        tweets: dbTweets,
        cursors: [],
        contentStrings,
        topContentStrings,
        username: userDetails.userName,
        authorId: userDetails.id,
        twitterName: userDetails.fullName,
        bio: userDetails.description || "",
      })
      continue
    }

    const { tweets, cursors } = await crawlTimeline(userId, pinnedTweetId, {
      limit: username === targetUsername ? 750 : 250,
    })

    const firstFormatStep = tweets
      .filter((tweet) => !tweet.retweetedTweet)
      .filter((tweet) => !tweet.quoted)
      .filter((tweet) => !tweet.replyTo)
      .map((tweet) => {
        return {
          ...tweet,
          fullText: tweet.fullText.replace(/https:\/\/t\.co\/[^\s\n]*/g, ""),
        }
      })

    const contentStrings = firstFormatStep
      .map((tweet) => tweet.fullText.trim())
      .filter((tweet) => tweet.trim() !== "")
      .filter((tweet) => !tweet.includes("RT: "))
      .filter((tweet) => tweet.length > 6)
    const topContentStrings = firstFormatStep
      .sort((a, b) => b.likeCount - a.likeCount)
      .slice(0, 250)
      .map((tweet) => tweet.fullText)
    results.push({
      tweets,
      cursors,
      contentStrings,
      topContentStrings,
      username: userDetails.userName,
      authorId: userDetails.id,
      twitterName: userDetails.fullName,
      bio: userDetails.description || "",
    })
  }

  return { results, errors }
}
