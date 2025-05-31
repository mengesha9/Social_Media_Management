import { Router } from "express"
import createInitialCharacterFileFromTweets from "../character/initial-creation/createInitialCharacterFileFromTweets"
import refineCharacterFile from "../character/refinement/newLoop/refineCharacterFile"
import getUsersTimelineByUsername from "../character/getUsersTimelineByUsername"

const router = Router()

router.post("/create", async (req, res) => {
  const { username, name, websites, userId } = req.body

  if (!username || !name) {
    return res.status(400).json({ error: "Missing required fields" })
  }

  const { tweets, error, cursors, twitterName, bio } =
    await getUsersTimelineByUsername(username)
  if (!tweets || error) {
    return res.status(500).json({ error: `Error getting tweets: ${error}` })
  }

  const contentStrings = tweets
    .filter((tweet) => !tweet.retweetedTweet)
    .filter((tweet) => !tweet.quoted)
    .filter((tweet) => !tweet.replyTo)
    .map((tweet) => {
      return {
        ...tweet,
        fullText: tweet.fullText.replace(/https:\/\/t\.co\/[^\s\n]*/g, ""),
      }
    })
    .map((tweet) => tweet.fullText.trim())
    .filter((tweet) => tweet.trim() !== "")
    .filter((tweet) => !tweet.includes("RT: "))
    .filter((tweet) => tweet.length > 6)

  const top10ContentStrings = tweets
    .filter((tweet) => !tweet.retweetedTweet)
    .filter((tweet) => !tweet.quoted)
    .filter((tweet) => !tweet.replyTo)
    .map((tweet) => {
      return {
        ...tweet,
        fullText: tweet.fullText.replace(/https:\/\/t\.co\/[^\s\n]*/g, ""),
      }
    })
    .sort((a, b) => b.likeCount - a.likeCount)
    .slice(0, 10)
    .map((tweet) => tweet.fullText)

  console.log("We got ", contentStrings.length, " tweets for user: ", username)

  const { initialCharacterFileData, error: createInitialCharacterFileError } =
    await createInitialCharacterFileFromTweets(
      contentStrings,
      top10ContentStrings,
      bio,
      username
    )

  if (!initialCharacterFileData || createInitialCharacterFileError) {
    return res.status(500).json({
      error: `Error creating initial character file: ${createInitialCharacterFileError}`,
    })
  }

  const refined = await refineCharacterFile(
    initialCharacterFileData,
    contentStrings,
    {
      name: twitterName,
      twitterUsername: username,
    }
  )

  return res.status(200).json({
    cursors,
    initialCharacterFileData,
    refined,
  })
})

export default router
