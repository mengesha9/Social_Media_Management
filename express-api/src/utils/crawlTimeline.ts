import { CursoredData, Rettiwt, Tweet } from "rettiwt-api"
import { PROXY_LIST } from "./proxies"
import { COOKIE_LIST } from "./cookies"

export const crawlTimeline = async (
  userId: string,
  pinnedTweet: string | null,
  cutoffDate?: Date
) => {
  let randomCookieIndex = Math.floor(Math.random() * COOKIE_LIST.length)
  let randomProxyIndex = Math.floor(Math.random() * PROXY_LIST.length)

  const rettiwt = new Rettiwt({
    apiKey: COOKIE_LIST[randomCookieIndex],
    proxyUrl: new URL(PROXY_LIST[randomProxyIndex]),
  })

  const MAX_TWEETS = 1000
  let tweets: Tweet[] = []
  let cursors: string[] = []

  while (true) {
    console.log("Running loop on iteration: ", cursors.length)
    let timeline: CursoredData<Tweet>
    try {
      timeline = await rettiwt.user.timeline(
        userId,
        20,
        cursors.length > 0 ? cursors[cursors.length - 1] : undefined
      )
    } catch (error) {
      console.log(
        `Error with cookie: ${COOKIE_LIST[randomCookieIndex]} and proxy: ${PROXY_LIST[randomProxyIndex]}`
      )
      console.log(error)
      break
    }
    const filteredTimeline = timeline.list.filter(
      (tweet) => tweet.id !== pinnedTweet
    )
    tweets.push(...filteredTimeline)
    cursors.push(timeline.next)

    console.log(`Timeline length: ${filteredTimeline.length}`)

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

  // remove this later
  return { tweets, cursors }
  //   return tweets
}
