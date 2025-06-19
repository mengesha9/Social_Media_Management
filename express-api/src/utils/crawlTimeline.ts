import { CursoredData, Rettiwt, Tweet } from "rettiwt-api"
import { db, sql, tweetDumpTable } from "@squib/db"
import { PROXY_LIST } from "../data/twitter-proxies"
import { COOKIE_LIST } from "../data/twitter-cookies"

export const crawlTimeline = async (
  userId: string,
  pinnedTweet: string | null,
  data: {
    limit: number
    cutoffDate?: Date
  }
) => {
  let randomCookieIndex = Math.floor(Math.random() * COOKIE_LIST.length)
  let randomProxyIndex = Math.floor(Math.random() * PROXY_LIST.length)

  const rettiwt = new Rettiwt({
    apiKey: COOKIE_LIST[randomCookieIndex],
    proxyUrl: new URL(PROXY_LIST[randomProxyIndex]),
  })

  const MAX_TWEETS = data.limit
  let tweets: Tweet[] = []
  let cursors: string[] = []

  // Retry logic variables
  let consecutiveFailures = 0
  const MAX_CONSECUTIVE_FAILURES = 3
  const REQUEST_TIMEOUT = 30000 // 30 seconds

  console.log(
    `[Loop] Going to get up to [${MAX_TWEETS}] tweets for user [${userId}]`
  )

  while (true) {
    let timeline: CursoredData<Tweet>
    console.log(
      `[Loop] Starting fetch for user [${userId}] with [${tweets.length}] tweets stored`
    )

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
          `[Loop] Request succeeded after ${consecutiveFailures} previous failures for user [${userId}]`
        )
        consecutiveFailures = 0
      }
    } catch (error) {
      consecutiveFailures++
      console.error(
        `[Loop] Error ${consecutiveFailures}/${MAX_CONSECUTIVE_FAILURES} for user [${userId}]: ${error instanceof Error ? error.message : "Unknown error"}`
      )
      console.error(
        `[Loop] Failed with cookie index: ${randomCookieIndex} and proxy index: ${randomProxyIndex}`
      )

      if (consecutiveFailures >= MAX_CONSECUTIVE_FAILURES) {
        console.error(
          `[BREAKING LOOP] Maximum consecutive failures (${MAX_CONSECUTIVE_FAILURES}) reached for user [${userId}]`
        )
        break
      }

      // Swap cookie and proxy for retry
      randomCookieIndex = Math.floor(Math.random() * COOKIE_LIST.length)
      randomProxyIndex = Math.floor(Math.random() * PROXY_LIST.length)
      rettiwt.apiKey = COOKIE_LIST[randomCookieIndex]
      rettiwt.proxyUrl = new URL(PROXY_LIST[randomProxyIndex])

      console.log(
        `[Loop] Swapping to new cookie index: ${randomCookieIndex} and proxy index: ${randomProxyIndex} for retry attempt ${consecutiveFailures}`
      )

      // Continue to next iteration for retry
      continue
    }

    const filteredTimeline = timeline.list.filter(
      (tweet) => tweet.id !== pinnedTweet
    )
    tweets.push(...filteredTimeline)
    cursors.push(timeline.next)

    if (filteredTimeline.length === 0) {
      break
    }

    if (tweets.length >= MAX_TWEETS) {
      break
    }

    // after break conditions, we swap the cookie and proxy
    randomCookieIndex = Math.floor(Math.random() * COOKIE_LIST.length)
    randomProxyIndex = Math.floor(Math.random() * PROXY_LIST.length)
    rettiwt.apiKey = COOKIE_LIST[randomCookieIndex]
    rettiwt.proxyUrl = new URL(PROXY_LIST[randomProxyIndex])
  }

  console.log(
    `[Loop] Finished fetch for user [${userId}] with [${tweets.length}] tweets stored`
  )

  // save new tweets to db in dump table
  try {
    const databaseTweets = formatTweetsForDB(tweets)
    // too lazy to add update logic rn, so we just ignore if it exists.
    console.log(
      `[Loop] Saving [${databaseTweets.length}] tweets to db for user [${userId}]`
    )
    await db
      .insert(tweetDumpTable)
      .values(databaseTweets)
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
    console.log(
      `[Loop] Saved [${databaseTweets.length}] tweets to db for user [${userId}]`
    )
  } catch (error) {
    console.error(
      `[Loop] Error saving tweets to db for user [${userId}]`,
      error
    )
  }
  return { tweets, cursors }
}

const formatTweetsForDB = (tweets: Tweet[]) => {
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
        media: tweet.retweetedTweet.media,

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
        media: tweet.quoted.media,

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
        media: tweet.media,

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
