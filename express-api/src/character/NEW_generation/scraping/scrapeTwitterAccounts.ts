import { Rettiwt, User } from "rettiwt-api"
import { COOKIE_LIST } from "../utils/twitter-cookies"
import { PROXY_LIST } from "../utils/proxies"
import CHARACTER_GEN_CONFIG from "../character-gen-config"
import {
  db,
  desc,
  eq,
  GenerationStepData,
  onboardingTable,
  sql,
  tweetDumpTable,
} from "@squib/db"
import { crawlTimeline } from "../utils/crawlTimeline"
import { DatabaseTweet } from "../../../types"
import updateDbProgress from "../utils/updateDbProgress"

export type RettiwtScrapeResult = {
  username: string
  twitterName: string
  bio: string | null
  tweets: DatabaseTweet[]
  cursors?: string[]
}

const scrapeTwitterAccounts = async (
  twitterAccounts: (string | null)[],
  mainAccount: string | null,
  data: {
    onboardingId: string
    progressObject: GenerationStepData
  }
) => {
  let progressObject = data.progressObject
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
    return {
      results: [],
      errors: ["Failed to initialize rettiwt"],
      progressObject,
    }
  }

  let results: RettiwtScrapeResult[] = []

  let iteration = 0
  for (const username of twitterAccounts) {
    // if mainuser was null, we skip
    if (!username) {
      iteration++
      continue
    }

    // update database status to show we are scraping this account
    progressObject.scrapingTwitter.totalProgress =
      iteration / twitterAccounts.length
    progressObject.scrapingTwitter.data.push({
      username,
      error: null,
      progress: 0,
    })
    await updateDbProgress(progressObject, data.onboardingId)

    let userDetails: User | undefined
    // first we need to get the users x id
    let retryCount = 0
    const maxRetries = CHARACTER_GEN_CONFIG.maxRetries
    const timeoutMs = CHARACTER_GEN_CONFIG.maxTimeout

    while (retryCount < maxRetries) {
      try {
        const timeoutPromise = new Promise<never>((_, reject) => {
          setTimeout(() => reject(new Error("Timeout")), timeoutMs)
        })

        userDetails = await Promise.race([
          rettiwt.user.details(username),
          timeoutPromise,
        ])

        if (!userDetails) {
          console.log(
            `[Twitter Scraper] [ERROR] Couldn't get details for @${username}`
          )
          break
        }

        break
      } catch (error) {
        retryCount++
        console.log(
          `[Twitter Scraper] [WARN] Attempt ${retryCount} failed for @${username}:`,
          error
        )

        if (retryCount >= maxRetries) {
          console.log(
            `[Twitter Scraper] [ERROR] Failed to get details for @${username} after ${maxRetries} retries`
          )
          break
        }

        await new Promise((resolve) => setTimeout(resolve, 1000))
      }
    }

    if (!userDetails) {
      iteration++
      const currentIndex = progressObject.scrapingTwitter.data.findIndex(
        (data) => data.username === username
      )!
      progressObject.scrapingTwitter.data[currentIndex].error =
        `Couldn't get details for @${username}`
      await updateDbProgress(progressObject, data.onboardingId)
      continue
    }

    const userId = userDetails.id
    const tweetsToGet =
      username === mainAccount
        ? CHARACTER_GEN_CONFIG.twitterScraper.mainUserTweets
        : CHARACTER_GEN_CONFIG.twitterScraper.otherUserTweets
    const pinnedTweetId = userDetails.pinnedTweet
      ? userDetails.pinnedTweet
      : null

    // first check if we have enough tweets already in the db
    let dbTweets = await db.query.tweetDumpTable.findMany({
      where: eq(tweetDumpTable.authorId, userId),
      orderBy: desc(tweetDumpTable.updatedAt),
      limit: tweetsToGet,
    })

    if (dbTweets.length > 0) {
      // we are only going to use tweets that are from the last 12 months
      const twelveMonthsAgo = new Date(
        Date.now() - 12 * 30 * 24 * 60 * 60 * 1000
      )
      dbTweets = dbTweets.filter(
        (tweet) => new Date(tweet.updatedAt) > twelveMonthsAgo
      )

      if (dbTweets.length >= tweetsToGet * 0.8) {
        results.push({
          username,
          twitterName: userDetails.fullName,
          bio: userDetails.description || null,
          tweets: dbTweets,
          cursors: [], // since we didn't scrape
        })

        const currentIndex = progressObject.scrapingTwitter.data.findIndex(
          (data) => data.username === username
        )!
        progressObject.scrapingTwitter.data[currentIndex].progress = 1
        await updateDbProgress(progressObject, data.onboardingId)

        console.log(
          `[Twitter Scraper] [INFO] Skipping @${username} because we have enough tweets in the db`
        )
        iteration++
        continue
      }
    }

    const { tweets: scrapedTweets, cursors } = await crawlTimeline(
      userId,
      pinnedTweetId,
      tweetsToGet,
      {
        existingRettiwt: rettiwt,
        existingTweets: dbTweets,
        username,
        progressObject,
        onboardingId: data.onboardingId,
      }
    )
    // there has to be atleast 25 tweets, otherwise we skip
    if (scrapedTweets.length < 25) {
      const currentIndex = progressObject.scrapingTwitter.data.findIndex(
        (data) => data.username === username
      )!
      progressObject.scrapingTwitter.data[currentIndex].error =
        `Not enough tweets for @${username}`
      await updateDbProgress(progressObject, data.onboardingId)
      console.log(
        `[Twitter Scraper] [ERROR] Not enough tweets for @${username}`
      )

      iteration++
      continue
    }

    results.push({
      username,
      twitterName: userDetails.fullName,
      bio: userDetails.description || null,
      tweets: scrapedTweets,
      cursors: CHARACTER_GEN_CONFIG.twitterScraper.keepCursors
        ? cursors
        : undefined,
    })
    iteration++
  }

  progressObject.scrapingTwitter.totalProgress = 1
  await updateDbProgress(progressObject, data.onboardingId)

  return { results, progressObject }
}

export default scrapeTwitterAccounts
