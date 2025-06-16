import { Rettiwt, Tweet } from "rettiwt-api"
import { crawlTimeline } from "../utils/crawlTimeline"
import { PROXY_LIST } from "../utils/proxies"
import { COOKIE_LIST } from "../utils/cookies"

export default async function getUsersTimelineByUsername(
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

  let results: {
    tweets: Tweet[]
    cursors: string[]
    contentStrings: string[]
    topContentStrings: string[]
    username: string
    authorId: string
    twitterName: string
    bio: string
  }[] = []
  let errors: string[] = []

  for (const username of usernames) {
    console.log(`[Loop] Getting user details for [${username}]`)
    let userDetails: any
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

    const { tweets, cursors } = await crawlTimeline(userId, pinnedTweetId, {
      limit: username === targetUsername ? 1000 : 500,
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
      username: userDetails.username,
      authorId: userDetails.id,
      twitterName: userDetails.name,
      bio: userDetails.description,
    })
  }

  return { results, errors }

  //   return {
  //     length: tweets.length,
  //     userDetails,
  //     tweets,
  //     cursors,
  //   }
}
