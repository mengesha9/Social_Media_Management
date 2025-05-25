import { Router } from "express"
import { Rettiwt, User, Tweet, ITweetMedia, CursoredData } from "rettiwt-api"
import { agentsTable, db } from "@squib/db"
import { usersTable } from "@squib/db"
import { eq } from "drizzle-orm"

const TEMP_COOKIE =
  "a2R0PU96WkM1cVhrZER6ZEE4aGtwMWNXUzNRdTJrUnNZOTZvSGFoMkhzcmo7dHdpZD11JTNEMTQ2OTg5MDY2MzM4NjkxNDgxOTtjdDA9MTk1ZjUwMGYwYzU2ZTNjOTc2MDNmMzE4NjVmODBkY2M3MTZlYWViMGViNjQyMzgxNDA0NWM0YTc5MjlmYjBlZDJmMjhmNDNiNzQ5MjVlMTE3YzBkMTg2OWJlOGEyMzlhZTJhM2VjNmQ0ZDI5MWYzNzFiODYyMTkxZDE1NzM2ZDM3NzNhYjBmNDA3MWQ0Y2NiOTY5MGE3ZTNiY2I2NWNlODthdXRoX3Rva2VuPWQ0MDA4NDE5MGRhYjZkMTc4ODg0MmU1OWU3MzQzZWVjMDMyNDJmYTc7"

const router = Router()

// Define Profile and NeededData types
type Profile = {
  id: string
  fullname: string
  username: string
  bio: string
  profilePicture: string
  followers: number
  following: number
  location: string | undefined
  likeCount: number
  profileImage: string
  tweetAmount: number
  isVerified: boolean
}

type NeededData = {
  likes: number
  followers: Profile[]
  tweets: {
    tweetCount: number
    id: string
    content: string
    createdAt: string
    likes: number
    replies: number
    retweets: number
    views: number
    media: {
      type: string
      url: string
    }[]
  }[]
  replies: {
    id: string
    replier: {
      id: string
      profilePicture: string
      fullname: string
      username: string
      bio: string
    }
  }[]
}

router.post("/:agentId", async (req, res) => {
  const { agentId } = req.params

  const twitter = new Rettiwt({ apiKey: TEMP_COOKIE })

  try {
    // // Get user and agent data
    // const user = await db.query.usersTable.findFirst({
    //   where: eq(usersTable.id, agentId),
    //   with: {
    //     agents: {
    //       where: eq(agentsTable.id, agentId)
    //     }
    //   }
    // })

    // if (!user) {
    //   return res.status(404).json({ error: "User not found" })
    // }

    // if (!user.agents || user.agents.length === 0) {
    //   return res.status(404).json({ error: "Agent not found" })
    // }

    // const agent = user.agents[0]
    const twitterUsername = "heysquib"

    // Get Twitter user details
    const userData = await twitter.user.details(twitterUsername)
    if (!userData || !userData.id) {
      return res.status(404).json({ error: "Twitter user not found" })
    }

    // Create main user profile
    const profile: Profile = {
      id: userData.id,
      profilePicture: userData.profileImage || "",
      username: userData.userName,
      fullname: userData.fullName || "",
      bio: userData.description || "",
      followers: userData.followersCount || 0,
      following: userData.followingsCount || 0,
      location: userData.location || "",
      likeCount: userData.likeCount || 0,
      profileImage: userData.profileImage || "",
      tweetAmount: userData.statusesCount || 0,
      isVerified: userData.isVerified || false,
    }

    // Get Twitter data with multiple requests
    const likesData = await twitter.user.likes(10)
    console.log(likesData)

    let fullTweets = []
    let cursor = null
    let loopCount = 0
    const startTime = Date.now()

    while (true) {
      loopCount++
      console.log(`Tweet request loopCount: ${loopCount}`)

      // Add delay between requests
      await new Promise((resolve) => setTimeout(resolve, 300))

      if (loopCount >= 10) {
        console.log(`Breaking tweet requests. Loop count is ${loopCount}`)
        break
      }

      let tweetData: CursoredData<Tweet>
      try {
        if (cursor) {
          tweetData = await twitter.user.media(userData.id, 20, cursor)
        } else {
          tweetData = await twitter.user.media(userData.id, 20)
        }
      } catch (error) {
        console.error("Error fetching tweets:", error)
        break
      }

      cursor = tweetData.next
      if (tweetData.list.length === 0) {
        console.log("Breaking, no more tweets")
        break
      }

      fullTweets.push(...tweetData.list)
    }

    const uniqueTweets = fullTweets.filter(
      (item, index, self) => index === self.findIndex((t) => t.id === item.id)
    )

    console.log(
      `Removed ${fullTweets.length - uniqueTweets.length} duplicate tweets`
    )

    const repliesData = await twitter.user.replies(userData.id, 10)
    console.log(repliesData)

    // Create needed data structure
    const neededData: NeededData = {
      likes: likesData.list[0].likeCount,
      followers: [],
      tweets: uniqueTweets.map((tweet: Tweet) => ({
        tweetCount: uniqueTweets.length,
        id: tweet.id,
        content: tweet.fullText || "",
        createdAt: tweet.createdAt || "",
        likes: tweet.likeCount || 0,
        replies: tweet.replyCount || 0,
        retweets: tweet.retweetCount || 0,
        views: tweet.viewCount || 0,
        media:
          tweet.media?.map((m) => ({
            type: m.type,
            url: m.url,
          })) || [],
      })),
      replies: repliesData.list.map((reply) => ({
        id: reply.id || "",
        content: reply.fullText || "",
        replier: {
          id: reply.tweetBy?.id || "",
          profilePicture: reply.tweetBy?.profileImage || "",
          fullname: reply.tweetBy?.fullName || "",
          username: reply.tweetBy?.userName || "",
          bio: reply.tweetBy?.description || "",
        },
      })),
    }
    // Return both profile and needed data
    return res.status(200).json({
      profile,
      neededData,
    })
  } catch (error) {
    console.error("Error fetching Twitter analytics:", error)
    return res
      .status(500)
      .json({ message: "Failed to fetch Twitter analytics", error: error })
  }
})

export default router
