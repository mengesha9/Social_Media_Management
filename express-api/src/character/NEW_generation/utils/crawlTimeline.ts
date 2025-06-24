import { CursoredData, Rettiwt, Tweet } from "rettiwt-api"
import { DatabaseTweet } from "../../../types"
import { COOKIE_LIST } from "./twitter-cookies"
import { PROXY_LIST } from "./proxies"
import CHARACTER_GEN_CONFIG from "../character-gen-config"
import { db, GenerationStepData, sql, tweetDumpTable } from "@squib/db"
import updateDbProgress from "./updateDbProgress"

export const crawlTimeline = async (
  userId: string,
  pinnedTweet: string | null,
  tweetsToGet: number,
  data: {
    existingRettiwt?: Rettiwt
    existingTweets?: DatabaseTweet[]
    onboardingId: string
    progressObject: GenerationStepData
    username: string
    cutoffDate?: Date
  }
): Promise<{
  tweets: DatabaseTweet[]
  cursors: string[]
  progressObject: GenerationStepData
}> => {
  const startTime = Date.now()
  let progressObject = data.progressObject
  let existingTweets = data.existingTweets || []
  let rettiwt: Rettiwt
  let randomCookieIndex = Math.floor(Math.random() * COOKIE_LIST.length)
  let randomProxyIndex = Math.floor(Math.random() * PROXY_LIST.length)
  if (!data.existingRettiwt) {
    rettiwt = new Rettiwt({
      apiKey: COOKIE_LIST[randomCookieIndex],
      proxyUrl: new URL(PROXY_LIST[randomProxyIndex]),
    })
  } else {
    rettiwt = data.existingRettiwt
  }

  let tweets: Tweet[] = []
  let reScrapedTweets: Tweet[] = []
  let cursors: string[] = []
  let tweetsLeftToGet = tweetsToGet - existingTweets.length

  let consecutiveFailures = 0
  const MAX_CONSECUTIVE_FAILURES = CHARACTER_GEN_CONFIG.maxRetries
  const REQUEST_TIMEOUT = CHARACTER_GEN_CONFIG.maxTimeout

  console.log(
    `[Twitter Scraper] Starting scrape for user [${userId}], getting [${tweetsToGet}] tweets${
      existingTweets.length > 0
        ? `, with [${existingTweets.length}] existing tweets`
        : ""
    }`
  )

  let iterationCount = 0
  while (true) {
    // wait .75 seconds each iteration
    iterationCount++
    await new Promise((resolve) => setTimeout(resolve, 750))
    let timeline: CursoredData<Tweet>
    try {
      // Wrap the request with timeout logic
      timeline = await Promise.race([
        rettiwt.user.timeline(
          userId,
          20,
          cursors.length > 0 ? cursors[cursors.length - 1] : undefined
        ),
        new Promise<never>((_, reject) =>
          setTimeout(
            () => reject(new Error("Request timeout after 30 seconds")),
            REQUEST_TIMEOUT
          )
        ),
      ])

      // Success - reset consecutive failure counter
      if (consecutiveFailures > 0) {
        console.log(
          `[Twitter Scraper] [INFO] Request succeeded after ${consecutiveFailures} previous failures for user [${userId}]`
        )
        consecutiveFailures = 0
      }
    } catch (error) {
      consecutiveFailures++

      if (consecutiveFailures >= MAX_CONSECUTIVE_FAILURES) {
        console.log(
          `[Twitter Scraper] [ERROR] Maximum consecutive failures (${MAX_CONSECUTIVE_FAILURES}) reached for user [${userId}]`
        )
        break
      }
      console.log(
        `[Twitter Scraper] [WARN] Error ${consecutiveFailures}/${MAX_CONSECUTIVE_FAILURES} for user [${userId}] with cookie index [${randomCookieIndex}] and proxy index [${randomProxyIndex}]: ${error instanceof Error ? `${error.message.slice(0, 100)}...` : "Unknown error"}`
      )

      // Swap cookie and proxy for retry
      randomCookieIndex = Math.floor(Math.random() * COOKIE_LIST.length)
      randomProxyIndex = Math.floor(Math.random() * PROXY_LIST.length)
      rettiwt.apiKey = COOKIE_LIST[randomCookieIndex]
      rettiwt.proxyUrl = new URL(PROXY_LIST[randomProxyIndex])

      // Continue to next iteration for retry
      continue
    }

    let filteredTimeline = timeline.list.filter(
      (tweet) => tweet.id !== pinnedTweet
    )

    if (filteredTimeline.length === 0) {
      // we are at the end of the users timeline
      break
    }

    // remove quotes
    filteredTimeline = filteredTimeline.filter((tweet) => !tweet.quoted)
    // remove retweets
    filteredTimeline = filteredTimeline.filter((tweet) => !tweet.retweetedTweet)
    // remove replies
    filteredTimeline = filteredTimeline.filter((tweet) => !tweet.replyTo)
    // remove links
    filteredTimeline = filteredTimeline.map((tweet) => ({
      ...tweet,
      fullText: tweet.fullText.replace(/https:\/\/t\.co\/[^\s\n]*/g, ""),
    })) as Tweet[]
    // remove tweets that are too short
    filteredTimeline = filteredTimeline.filter(
      (tweet) => tweet.fullText.trim().length > 6
    )

    if (existingTweets.length > 0) {
      // check if we re-scraped existing tweets so we can update them in the db later
      filteredTimeline.forEach((tweet) => {
        const existingTweetIndex = existingTweets.findIndex(
          (t) => t.id === tweet.id
        )
        if (existingTweetIndex !== -1) {
          // since this is bascially a duplicate
          tweetsLeftToGet++
          reScrapedTweets.push(tweet)
          // remove the existing tweet from the existingTweets list
          existingTweets.splice(existingTweetIndex, 1)
        }
      })
    }
    tweetsLeftToGet -= filteredTimeline.length
    tweets.push(...filteredTimeline)
    cursors.push(timeline.next)

    // we have enough tweets now
    if (tweetsLeftToGet <= 0) {
      break
    }
    // swap cookie before next iteration
    randomCookieIndex = Math.floor(Math.random() * COOKIE_LIST.length)
    randomProxyIndex = Math.floor(Math.random() * PROXY_LIST.length)
    rettiwt.apiKey = COOKIE_LIST[randomCookieIndex]
    rettiwt.proxyUrl = new URL(PROXY_LIST[randomProxyIndex])

    // log and save every 15 iterations
    if (iterationCount % 10 === 0) {
      const currentIndex = progressObject.scrapingTwitter.data.findIndex(
        (d) => d.username === data.username
      )!
      progressObject.scrapingTwitter.data[currentIndex].progress = Math.min(
        (tweetsLeftToGet - tweetsToGet) / tweetsToGet,
        1
      )
      await updateDbProgress(progressObject, data.onboardingId)
      console.log(
        `[Twitter Scraper] [INFO] Scraping [${tweetsLeftToGet}] more tweets for user [${userId}]`
      )
    }
  }

  // now format the tweets for the db
  // Combine all tweets and deduplicate by ID before formatting
  const allTweets = [...tweets, ...reScrapedTweets]
  const uniqueTweets = allTweets.filter(
    (tweet, index, self) => index === self.findIndex((t) => t.id === tweet.id)
  )
  const dbTweetsToAddOrUpdate = formatTweetsForDB(uniqueTweets)

  console.log(
    `[Twitter Scraper] [INFO] Saving [${dbTweetsToAddOrUpdate.length}] tweets to db for user [${userId}]${
      reScrapedTweets.length > 0
        ? `, updating [${reScrapedTweets.length}] tweets`
        : ""
    }`
  )

  try {
    await db
      .insert(tweetDumpTable)
      .values(dbTweetsToAddOrUpdate)
      .onConflictDoUpdate({
        target: [tweetDumpTable.id, tweetDumpTable.authorId],
        set: {
          updatedAt: new Date(),

          bookmarkCount: sql`excluded.bookmark_count`,
          likeCount: sql`excluded.like_count`,
          quoteCount: sql`excluded.quote_count`,
          replyCount: sql`excluded.reply_count`,
          retweetCount: sql`excluded.retweet_count`,
          viewCount: sql`excluded.view_count`,
        },
      })
  } catch (error) {
    console.error(
      `[Twitter Scraper] [ERROR] Error saving tweets to db for user [${userId}]`,
      error
    )
  }

  const currentIndex = progressObject.scrapingTwitter.data.findIndex(
    (d) => d.username === data.username
  )!
  progressObject.scrapingTwitter.data[currentIndex].progress = 1
  await updateDbProgress(progressObject, data.onboardingId)

  const endTime = Date.now()
  const duration = (endTime - startTime) / 1000
  console.log(
    `[Twitter Scraper] [INFO] Scraped [${tweets.length}] tweets for user [${userId}] in [${duration.toFixed(2)}s]`
  )

  return {
    tweets: [...dbTweetsToAddOrUpdate, ...existingTweets],
    progressObject,
    cursors,
  }
}

const formatTweetsForDB: (tweets: Tweet[]) => DatabaseTweet[] = (tweets) => {
  const formattedTweets = []
  const processedTweetIds = new Set<string>()

  for (const tweet of tweets) {
    if (
      tweet.retweetedTweet &&
      !processedTweetIds.has(tweet.retweetedTweet.id)
    ) {
      processedTweetIds.add(tweet.retweetedTweet.id)
      formattedTweets.push({
        id: tweet.retweetedTweet.id,
        postedAt: new Date(tweet.retweetedTweet.createdAt),
        updatedAt: new Date(),
        media: tweet.retweetedTweet.media || null,

        bookmarkCount: tweet.retweetedTweet.bookmarkCount,
        likeCount: tweet.retweetedTweet.likeCount,
        quoteCount: tweet.retweetedTweet.quoteCount,
        replyCount: tweet.retweetedTweet.replyCount,
        retweetCount: tweet.retweetedTweet.retweetCount,
        viewCount: tweet.retweetedTweet.viewCount,

        quotedTweetId: null,

        authorId: tweet.retweetedTweet.tweetBy.id,
        url: tweet.retweetedTweet.url,

        fullText: tweet.retweetedTweet.fullText,
      })
    }

    if (tweet.quoted && !processedTweetIds.has(tweet.quoted.id)) {
      processedTweetIds.add(tweet.quoted.id)
      formattedTweets.push({
        id: tweet.quoted.id,
        postedAt: new Date(tweet.quoted.createdAt),
        updatedAt: new Date(),
        media: tweet.quoted.media || null,

        bookmarkCount: tweet.quoted.bookmarkCount,
        likeCount: tweet.quoted.likeCount,
        quoteCount: tweet.quoted.quoteCount,
        replyCount: tweet.quoted.replyCount,
        retweetCount: tweet.quoted.retweetCount,
        viewCount: tweet.quoted.viewCount,

        quotedTweetId: null,

        authorId: tweet.quoted.tweetBy.id,
        url: tweet.quoted.url,

        fullText: tweet.quoted.fullText,
      })
    }

    if (!processedTweetIds.has(tweet.id)) {
      processedTweetIds.add(tweet.id)
      formattedTweets.push({
        id: tweet.id,
        postedAt: new Date(tweet.createdAt),
        updatedAt: new Date(),
        media: tweet.media || null,

        bookmarkCount: tweet.bookmarkCount,
        likeCount: tweet.likeCount,
        quoteCount: tweet.quoteCount,
        replyCount: tweet.replyCount,
        retweetCount: tweet.retweetCount,
        viewCount: tweet.viewCount,

        quotedTweetId: tweet.quoted ? tweet.quoted.id : null,

        authorId: tweet.tweetBy.id,
        url: tweet.url,

        fullText: tweet.fullText,
      })
    }
  }
  return formattedTweets
}
