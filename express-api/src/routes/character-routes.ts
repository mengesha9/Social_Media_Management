import { Router } from "express"
import createInitialCharacterFileFromTweets from "../character/initial-creation/createInitialCharacterFileFromTweets"
import refineCharacterFile from "../character/refinement/newLoop/refineCharacterFile"
import getUsersTimelineByUsername from "../character/getUsersTimelineByUsername"
import { charactersTable, db, eq } from "@squib/db"
import { generateRandomPosts } from "../character/generateRandomPosts"

const router = Router()

// generates posts based on a character file
router.post("/generate-posts", async (req, res) => {
  const { userId } = req.body
  if (!userId) {
    return res.status(400).json({ error: "Missing userId" })
  }
  const characterFile = await db.query.charactersTable.findFirst({
    where: eq(charactersTable.userId, userId),
  })

  if (!characterFile) {
    return res.status(400).json({ error: "Character file not found" })
  }

  const posts = await generateRandomPosts(characterFile)
  return res.status(200).json({ posts })
})

// creates a character file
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

  const topContentStrings = tweets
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
    .slice(0, 250)
    .map((tweet) => tweet.fullText)

  const random20TopStrings = topContentStrings
    .sort(() => Math.random() - 0.5)
    .slice(0, 20)

  console.log("We got ", contentStrings.length, " tweets for user: ", username)

  const { initialCharacterFileData, error: createInitialCharacterFileError } =
    await createInitialCharacterFileFromTweets(
      contentStrings,
      random20TopStrings,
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
    contentStrings,
    random20TopStrings,
    initialCharacterFileData,
    refined,
  })
})

export default router
