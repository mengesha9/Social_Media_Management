import { Tweet } from "@squib/db"
import logger from "@squib/logger"
import { TwitterClient } from "./client"

export function formatTweetForPrompt(tweet: Tweet) {
  if (!tweet.text) {
    return null
  }
  let returnedCopy = `${tweet.text}`
  // remove links from tweet
  const links = returnedCopy.match(/https?:\/\/[^\s]+/g)
  if (links) {
    returnedCopy = returnedCopy.replace(links.join(" "), "")
  }

  if (returnedCopy.trim().length <= 5) {
    return null
  }

  return returnedCopy
}

export async function sendLikeToTwitter(tweetId: string, client: TwitterClient) {
  // Use TwitterClient's OAuth-based likeTweet method
  const result = await client.likeTweet(tweetId)
  logger.info(`Liked tweet ${tweetId}`)
  return result
}

export async function sendReplyToTwitter(
  tweetId: string,
  content: string,
  client: TwitterClient,
  mediaIds?: string[],
) {
  // Use TwitterClient's createTweet method with reply parameter and media
  const result = await client.createTweet(content, mediaIds, tweetId)
  logger.info(
    `Replied to tweet ${tweetId}${mediaIds && mediaIds.length > 0 ? ` with ${mediaIds.length} media items` : ""}`,
  )
  return result
}

export async function sendRepostToTwitter(tweetId: string, client: TwitterClient) {
  // Use TwitterClient's OAuth-based retweet method
  const result = await client.retweet(tweetId)
  logger.info(`Retweeted tweet ${tweetId}`)
  return result
}

export async function sendQuoteToTwitter(
  tweetId: string,
  content: string,
  client: TwitterClient,
  mediaIds?: string[],
) {
  // Use TwitterClient's createTweet method with quote parameter and media
  const result = await client.createTweet(content, mediaIds, undefined, tweetId)
  logger.info(
    `Quoted tweet ${tweetId}${mediaIds && mediaIds.length > 0 ? ` with ${mediaIds.length} media items` : ""}`,
  )
  return result
}
