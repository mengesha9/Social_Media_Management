import { Rettiwt, Tweet } from "rettiwt-api"
import { crawlTimeline } from "../utils/crawlTimeline"
import { PROXY_LIST } from "../utils/proxies"
import { COOKIE_LIST } from "../utils/cookies"

export default async function getUsersTimelineByUsername(username: string) {
  let randomCookieIndex = Math.floor(Math.random() * COOKIE_LIST.length)
  let randomProxyIndex = Math.floor(Math.random() * PROXY_LIST.length)

  let rettiwt: Rettiwt
  try {
    rettiwt = new Rettiwt({
      apiKey: COOKIE_LIST[randomCookieIndex],
      proxyUrl: new URL(PROXY_LIST[randomProxyIndex]),
    })
  } catch (error) {
    console.log(
      `Error with cookie: ${COOKIE_LIST[randomCookieIndex]} and proxy: ${PROXY_LIST[randomProxyIndex]}`
    )
    console.log(error)
    return {}
  }

  let userDetails: any
  // first we need to get the users id
  try {
    userDetails = await rettiwt.user.details(username)
    if (!userDetails) {
      return {
        error: "User not found",
      }
    }
  } catch (error) {
    console.log(
      `Error with cookie: ${COOKIE_LIST[randomCookieIndex]} and proxy: ${PROXY_LIST[randomProxyIndex]}`
    )
    console.log(error)
    return {
      error: "User not found",
    }
  }

  const userId = userDetails.id
  const pinnedTweetId = userDetails.pinnedTweet ? userDetails.pinnedTweet : null

  const { tweets, cursors } = await crawlTimeline(userId, pinnedTweetId)

  return {
    tweets,
    cursors,
    twitterName: userDetails.name,
    bio: userDetails.description,
    error: null,
  }

  //   return {
  //     length: tweets.length,
  //     userDetails,
  //     tweets,
  //     cursors,
  //   }
}
