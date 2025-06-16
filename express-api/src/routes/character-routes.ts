import { Router } from "express"
import getUsersTimelineByUsername from "../character/getUsersTimelineByUsername"
import {
  and,
  charactersTable,
  db,
  eq,
  TEMP_postFeedbackDisplayTable,
  usersTable,
} from "@squib/db"
import filterTweetsWithLLM from "./newChar/filterTweetsWithLLM"
import createCharacterFile from "./newChar/NEW_createCharacterFile"
import generatePosts from "./newChar/NEW_generatePosts"
import trainCharacter from "./newChar/NEW_trainCharacter"
import generateReplies from "./newChar/NEW_generateReplies"

const router = Router()

const TWEET_FILTER_MODEL = "anthropic"
const CHARACTER_FILE_GEN_MODEL = "anthropic"
const POST_GEN_MODEL = "anthropic"
const REFINEMENT_MODEL = "anthropic"

// Test endpoint for Together API
router.get("/test-together", async (req, res) => {
  try {
    const Together = (await import("together-ai")).default
    const apiKey = process.env.TOGETHER_API_KEY

    if (!apiKey) {
      return res.status(500).json({
        error: "TOGETHER_API_KEY not set",
        env: Object.keys(process.env).filter((key) => key.includes("TOGETHER")),
      })
    }

    console.log(
      `[Test] Testing Together API with key: ${apiKey.substring(0, 10)}...`
    )
    const together = new Together({ apiKey })

    // Simple test with minimal data
    const testStart = Date.now()
    const response = await together.embeddings.create({
      model: "togethercomputer/m2-bert-80M-32k-retrieval",
      input: ["test"],
    })
    const testEnd = Date.now()

    return res.status(200).json({
      success: true,
      apiKeyPresent: true,
      apiKeyPrefix: apiKey.substring(0, 10),
      embeddingLength: response.data[0].embedding.length,
      responseTime: testEnd - testStart,
      message: "Together API is working correctly",
    })
  } catch (error) {
    console.error("[Test] Together API test failed:", error)
    return res.status(500).json({
      error: "Together API test failed",
      details: error instanceof Error ? error.message : "Unknown error",
      stack: error instanceof Error ? error.stack : undefined,
    })
  }
})

// generates posts based on a character file
// we choose 5 topics at random, and then generate 10 posts for each topic
router.post("/generate-posts", async (req, res) => {
  try {
    const { userId } = req.body
    if (!userId) {
      return res.status(400).json({ error: "Missing userId" })
    }

    // for now, we just fetch from db
    const posts = await db.query.TEMP_postFeedbackDisplayTable.findMany({
      where: and(
        eq(TEMP_postFeedbackDisplayTable.userId, userId),
        eq(TEMP_postFeedbackDisplayTable.type, "post")
      ),
    })

    const newPosts = posts.map((post) => {
      return {
        ...post,
        approved: null,
        feedback: null,
      }
    })

    const chunkedPosts = Array.from({ length: 5 }, (_, i) =>
      newPosts.slice(i * 6, (i + 1) * 6)
    )

    return res.status(200).json({ posts: chunkedPosts })
  } catch (error) {
    console.error("Error in generate-posts:", error)
    return res.status(500).json({
      error: "Failed to generate posts",
      details: error instanceof Error ? error.message : "Unknown error",
    })
  }
})

router.post("/generate-replies", async (req, res) => {
  try {
    const { userId } = req.body
    if (!userId) {
      console.log("Missing userId in request body")
      return res.status(400).json({ error: "Missing userId" })
    }

    // for now, we just fetch from db
    const replies = await db.query.TEMP_postFeedbackDisplayTable.findMany({
      where: and(
        eq(TEMP_postFeedbackDisplayTable.userId, userId),
        eq(TEMP_postFeedbackDisplayTable.type, "reply")
      ),
    })

    const newReplies = replies.map((reply) => {
      return {
        ...reply,
        approved: null,
        feedback: null,
      }
    })

    const chunkedReplies = Array.from({ length: 5 }, (_, i) =>
      newReplies.slice(i * 3, (i + 1) * 3)
    )

    return res.status(200).json({
      replies: chunkedReplies,
    })
  } catch (error) {
    console.error("Error in generate-replies:", error)
    return res.status(500).json({
      error: "Failed to generate replies",
      details: error instanceof Error ? error.message : "Unknown error",
    })
  }
})

// creates a character file
router.post("/create", async (req, res) => {
  const { userId } = req.body
  if (!userId) {
    return res.status(400).json({ error: "Missing userId" })
  }
  generateCharacterWithPosts(userId)
  return res
    .status(200)
    .json({ data: "Character creation started successfully" })

  // return res.status(200).json(linkedinData)
})

const generateCharacterWithPosts = async (userId: string) => {
  const user = await db.query.usersTable.findFirst({
    where: eq(usersTable.id, userId),
    with: {
      business: true,
      onboardingProcess: true,
    },
  })

  if (!user || !user.business || !user.onboardingProcess) {
    console.error(
      `[Character Creation] Error getting user: ${user ? "" : "user"}, ${
        user?.business ? "" : "business"
      }, ${user?.onboardingProcess ? "" : "onboardingProcess"}`
    )
    return {
      error: "User not found or missing business or onboardingProcess",
    }
  }
  // const { data: linkedinData, error: linkedinError } = await scrapeLinkedin(
  //   "https://www.linkedin.com/in/dominic-clerici/"
  // )

  const { results, errors } = await getUsersTimelineByUsername(
    [
      user.onboardingProcess.credentials.twitterUsername,
      ...user.business.inspirationAccounts,
    ],
    user.onboardingProcess.credentials.twitterUsername
  )
  // const { results, errors } = twitter_shamus

  if (errors.length > 0) {
    console.error(
      `[Character Creation] Error getting users timeline: ${errors}`
    )
    await db.insert(charactersTable).values({
      userId: user.id,
      name: `New character file ${new Date().toISOString()}`,
      username: user.onboardingProcess.credentials.twitterUsername,
      websites: "",
      error: errors.join(", "),
      finishedAt: new Date(),
      system: "",
      bio: [],
      lore: [],
      adjectives: [],
      knowledge: [],
      postExamples: [],
      topics: [],
      messageExamples: [],
      style: {
        all: [],
        chat: [],
        post: [],
      },
    })
  }

  const { data: filteredTweets, error: filteredTweetsError } =
    await filterTweetsWithLLM(results, TWEET_FILTER_MODEL)
  if (filteredTweetsError || !filteredTweets) {
    console.error(
      `[Character Creation] Error filtering tweets: ${filteredTweetsError}`
    )
  }

  const { data: characterFile, error: characterFileError } =
    await createCharacterFile({
      filteredTweets,
      linkedinData: null,
      model: CHARACTER_FILE_GEN_MODEL,
    })
  if (characterFileError || !characterFile) {
    console.error(
      `[Character Creation] Error creating character file: ${characterFileError}`
    )
    await db.insert(charactersTable).values({
      userId: user.id,
      name: `New character file ${new Date().toISOString()}`,
      username: user.onboardingProcess.credentials.twitterUsername,
      websites: "",
      error: null,
      finishedAt: new Date(),
      system: "",
      bio: [],
      lore: [],
      adjectives: [],
      knowledge: [],
      postExamples: [],
      topics: [],
      messageExamples: [],
      style: {
        all: [],
        chat: [],
        post: [],
      },
    })
    return {
      error: "Error creating character file",
    }
  }

  const {
    iterations,
    improvedCharacterFile,
    finalMetrics,
    totalImprovement,
    error,
  } = await trainCharacter(characterFile, results, REFINEMENT_MODEL, 5)

  await db.insert(charactersTable).values({
    userId: user.id,
    name: `New character file ${new Date().toISOString()}`,
    username: user.onboardingProcess.credentials.twitterUsername,
    websites: "",
    error: null,
    finishedAt: new Date(),
    system: "",
    bio: improvedCharacterFile.bio,
    lore: improvedCharacterFile.lore,
    adjectives: improvedCharacterFile.adjectives,
    knowledge: improvedCharacterFile.knowledge,
    postExamples: improvedCharacterFile.postExamples,
    topics: improvedCharacterFile.topics,
    messageExamples: improvedCharacterFile.messageExamples,
    style: improvedCharacterFile.style,
  })

  const { data: postsTrained, error: postsTrainedError } = await generatePosts(
    improvedCharacterFile,
    30,
    POST_GEN_MODEL,
    results[0].twitterName,
    results[0].username
  )

  if (postsTrainedError || !postsTrained) {
    console.error(
      `[Character Creation] Error generating posts: ${postsTrainedError}`
    )
  }

  await db.insert(TEMP_postFeedbackDisplayTable).values(
    postsTrained.map((post) => ({
      userId: user.id,
      type: "post" as const,
      post: post.post,
      adjectiveExamples: post.context.adjectiveExamples,
      selectedAdjective: post.context.selectedAdjective,
      topic: post.context.selectedTopic,
      display: true,
      thought: post.thought,
    }))
  )

  // Generate replies using the new function
  const { data: repliesTrained, error: repliesTrainedError } =
    await generateReplies(
      improvedCharacterFile,
      15,
      POST_GEN_MODEL,
      results[0].twitterName,
      results[0].username
    )

  if (repliesTrainedError || !repliesTrained) {
    console.error(
      `[Character Creation] Error generating replies: ${repliesTrainedError}`
    )
  }
  await db.insert(TEMP_postFeedbackDisplayTable).values(
    repliesTrained.map((reply) => ({
      userId: user.id,
      type: "reply" as const,
      post: reply.reply,
      replyingTo: reply.originalPost,
      adjectiveExamples: reply.context.adjectiveExamples,
      selectedAdjective: reply.context.selectedAdjective,
      topic: reply.context.selectedTopic,
      display: true,
      thought: reply.thought,
    }))
  )

  return {
    iterations,
    characterFile,
    improvedCharacterFile,
    finalMetrics,
    totalImprovement,
    error,
    postsTrained,
    repliesTrained,
  }
}

export default router
