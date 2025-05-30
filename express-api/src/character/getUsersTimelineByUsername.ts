import { Rettiwt, Tweet } from "rettiwt-api"
import { crawlTimeline } from "../utils/crawlTimeline"

const COOKIES = [
  "a2R0PUVwS2lUY0ZCeHdDcU9sb3JQcDlWaVhVeHphdVVXSXc1cVI0dW9GZGQ7YXV0aF90b2tlbj1hYWQzMDFjOGQ4YTFhMWE3ZTJmZGM3Mzc1ODNkNDY2NTQ0MTkwMzQwO2N0MD0xNmI0YzVlMTdlOTlhNDE1Mzc4OWFmZTFmZDU4YTg0ZDRjZTUwM2FjMTMwYWRhOWM3ZjQxZmQ2MGQ2MWQ5MTA2MGRlYWUzODQyZjg5NWExYjIxMTFjMjExMDlkMzZmOWY4ZDAxODZhNjU2MzNhNjUxODZkZmQwNGFkNjZkYzhiZTkzOThmNmE2M2E1YWE1NGJhMzI4YjMxMmYyYmFlOGYwO3R3aWQ9dSUzRDEwODk2NjYzMjQ0MjEzMTY2MTE7",
]

const PROXY_LIST = [
  // ProxyEmpire rotating residential proxies
  "http://r_f3dbc848e9-country-us-region-new+york-city-new+york-sid-25g5f540:6bda47bae6@v2.proxyempire.io:5000", // Proxy 1
  "http://r_f3dbc848e9-country-us-region-new+york-city-new+york-sid-ddebj9h9:6bda47bae6@v2.proxyempire.io:5000", // Proxy 2
  "http://r_f3dbc848e9-country-us-region-new+york-city-new+york-sid-5jj3f0jg:6bda47bae6@v2.proxyempire.io:5000", // Proxy 3
  "http://r_f3dbc848e9-country-us-region-new+york-city-new+york-sid-i5e6221j:6bda47bae6@v2.proxyempire.io:5000", // Proxy 4
  "http://r_f3dbc848e9-country-us-region-new+york-city-new+york-sid-94j8akc4:6bda47bae6@v2.proxyempire.io:5000", // Proxy 5
  "http://r_f3dbc848e9-country-us-region-new+york-city-new+york-sid-kk4b15d1:6bda47bae6@v2.proxyempire.io:5000", // Proxy 6
  "http://r_f3dbc848e9-country-us-region-new+york-city-new+york-sid-hb7a51g9:6bda47bae6@v2.proxyempire.io:5000", // Proxy 7
  "http://r_f3dbc848e9-country-us-region-new+york-city-new+york-sid-a0g9aa5d:6bda47bae6@v2.proxyempire.io:5000", // Proxy 8
  "http://r_f3dbc848e9-country-us-region-new+york-city-new+york-sid-h4c2g042:6bda47bae6@v2.proxyempire.io:5000", // Proxy 9
  "http://r_f3dbc848e9-country-us-region-new+york-city-new+york-sid-hga09cf5:6bda47bae6@v2.proxyempire.io:5000", // Proxy 10
  "http://r_f3dbc848e9-country-us-region-new+york-city-new+york-sid-1i235k5g:6bda47bae6@v2.proxyempire.io:5000", // Proxy 11
]

export default async function getUsersTimelineByUsername(username: string) {
  let randomCookieIndex = Math.floor(Math.random() * COOKIES.length)
  let randomProxyIndex = Math.floor(Math.random() * PROXY_LIST.length)

  const rettiwt = new Rettiwt({
    apiKey: COOKIES[randomCookieIndex],
    proxyUrl: new URL(PROXY_LIST[randomProxyIndex]),
  })

  // first we need to get the users id
  const userDetails = await rettiwt.user.details(username)
  if (!userDetails) {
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
    error: null,
  }

  //   return {
  //     length: tweets.length,
  //     userDetails,
  //     tweets,
  //     cursors,
  //   }
}
