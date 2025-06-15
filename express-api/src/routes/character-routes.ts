import { Router } from "express"
import createInitialCharacterFileFromTweets from "../character/initial-creation/createInitialCharacterFileFromTweets"
import refineCharacterFile from "../character/refinement/newLoop/refineCharacterFile"
import getUsersTimelineByUsername from "../character/getUsersTimelineByUsername"
import { charactersTable, db, eq, usersTable } from "@squib/db"
import { generateRandomPosts } from "../character/generateRandomPosts"
import { generateRandomReplies } from "../character/generateRandomReplies"
import scrapeLinkedin from "../utils/scrapeLinkedin"
import { COOKIE_LIST } from "../utils/cookies"
import { PROXY_LIST } from "../utils/proxies"
import { Rettiwt, Tweet } from "rettiwt-api"
import { twitter_shamus } from "./TEMPDATA/twitter_shamus"
import filterTweetsWithLLM from "./newChar/filterTweetsWithLLM"
import createCharacterFile from "./newChar/NEW_createCharacterFile"
import generatePosts from "./newChar/NEW_generatePosts"
import trainCharacter from "./newChar/NEW_trainCharacter"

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
      console.log("Missing userId in request body")
      return res.status(400).json({ error: "Missing userId" })
    }

    const characterFile = await db.query.charactersTable.findFirst({
      where: eq(charactersTable.userId, userId),
    })

    if (!characterFile) {
      console.log("Character file not found for userId:", userId)
      return res.status(400).json({ error: "Character file not found" })
    }

    const posts = await generateRandomPosts(characterFile)

    return res.status(200).json({ posts })
  } catch (error) {
    console.error("Error in generate-posts:", error)
    return res.status(500).json({
      error: "Failed to generate posts",
      details: error instanceof Error ? error.message : "Unknown error",
    })
  }
})

router.post("/generate-replies", async (req, res) => {
  const { userId } = req.body
  if (!userId) {
    console.log("Missing userId in request body")
    return res.status(400).json({ error: "Missing userId" })
  }
  const characterFile = await db.query.charactersTable.findFirst({
    where: eq(charactersTable.userId, userId),
  })

  if (!characterFile) {
    console.log("Character file not found for userId:", userId)
    return res.status(400).json({ error: "Character file not found" })
  }

  const replies = await generateRandomReplies(characterFile)
  return res.status(200).json({ replies })
})

// creates a character file
router.post("/create", async (req, res) => {
  const { userId } = req.body

  if (!userId) {
    return res.status(400).json({ error: "Missing required fields" })
  }

  // we will get this from the form
  const linkedInUrl = "https://www.linkedin.com/in/dominic-clerici/"

  // get the current user and their curation shit
  const user = await db.query.usersTable.findFirst({
    where: eq(usersTable.id, userId),
    with: {
      business: true,
      onboardingProcess: true,
    },
  })
  if (!user || !user.business || !user.onboardingProcess) {
    console.error(
      `We are missing: ${user ? "" : "user"}, ${
        user?.business ? "" : "business"
      }, ${user?.onboardingProcess ? "" : "onboardingProcess"}`
    )
    return res.status(400).json({
      error: "User not found or missing business or onboardingProcess",
    })
  }

  // Start the character creation process in the background
  // setImmediate(async () => {
  try {
    console.log(
      `[Character Creation] Starting background process for user ${userId}, username: ${user.onboardingProcess.credentials.twitterUsername}`
    )

    // const { results, errors } = await getUsersTimelineByUsername(
    //   [
    //     user.onboardingProcess.credentials.twitterUsername,
    //     ...user.business.inspirationAccounts,
    //   ],
    //   user.onboardingProcess.credentials.twitterUsername
    // )
    const { results, errors } = twitter_shamus

    if (!results || results.length === 0) {
      console.error(
        `[Character Creation] No results found for user: ${user.onboardingProcess.credentials.twitterUsername}`
      )
      return res.status(200).json({
        results: [],
        errors: ["No results found"],
      })
    }
    if (errors && errors.length > 0) {
      console.error(
        `[Character Creation] Error getting tweets for ${
          user.onboardingProcess.credentials.twitterUsername
        }: ${errors.join(", ")}`
      )
      return res.status(200).json({
        results: [],
        errors: errors,
      })
    }

    const { initialCharacterFileData, error: createInitialCharacterFileError } =
      await createInitialCharacterFileFromTweets({
        twitterScrapeResults: results,
      })

    if (!initialCharacterFileData || createInitialCharacterFileError) {
      console.error(
        `[Character Creation] Error creating initial character file for ${results[0].username}: ${createInitialCharacterFileError}`
      )
      return res.status(500).json({
        initialCharacterFileData: null,
        error: createInitialCharacterFileError,
      })
    }

    // await db
    //   .update(charactersTable)
    //   .set({
    //     system: initialCharacterFileData.characterFile.system,
    //     bio: initialCharacterFileData.characterFile.bio,
    //     lore: initialCharacterFileData.characterFile.lore,
    //     adjectives: initialCharacterFileData.characterFile.adjectives,
    //     knowledge: initialCharacterFileData.characterFile.knowledge,
    //     postExamples: initialCharacterFileData.characterFile.postExamples,
    //     topics: initialCharacterFileData.characterFile.topics,
    //     messageExamples: initialCharacterFileData.characterFile.messageExamples,
    //     style: initialCharacterFileData.characterFile.style,
    //     finishedAt: new Date(),
    //   })
    //   .where(eq(charactersTable.userId, userId))
    // await db.insert(charactersTable).values({
    //   userId,
    //   name: results[0].twitterName,
    //   username: results[0].username,
    //   websites: user.business.website || "",
    //   system: initialCharacterFileData.characterFile.system,
    //   bio: initialCharacterFileData.characterFile.bio,
    //   lore: initialCharacterFileData.characterFile.lore,
    //   adjectives: initialCharacterFileData.characterFile.adjectives,
    //   knowledge: initialCharacterFileData.characterFile.knowledge,
    //   postExamples: initialCharacterFileData.characterFile.postExamples,
    //   topics: initialCharacterFileData.characterFile.topics,
    //   messageExamples: initialCharacterFileData.characterFile.messageExamples,
    //   style: initialCharacterFileData.characterFile.style,
    //   finishedAt: new Date(),
    //   createdAt: new Date(),
    // })

    // return res.status(200).json({
    //   initialCharacterFileData,
    //   error: createInitialCharacterFileError,
    // })

    const refined = await refineCharacterFile(
      initialCharacterFileData,
      results[0].contentStrings,
      {
        name: results[0].twitterName,
        twitterUsername: results[0].username,
      },
      {
        useNaturalGeneration: true,
        loopCount: 3,
      }
    )

    // Map messageExamples to the correct format
    const messageExamples = refined.characterFile.messageExamples.map(
      (conversation) =>
        conversation.map((msg) => ({
          user: msg.name,
          content: msg.content,
        }))
    )

    // Save character to database
    const [character] = await db
      .insert(charactersTable)
      .values({
        userId,
        name: results[0].twitterName,
        username: results[0].username,
        websites: user.business.website || "",
        system: refined.characterFile.system || "",
        bio: refined.characterFile.bio,
        lore: refined.characterFile.lore,
        adjectives: refined.characterFile.adjectives,
        knowledge: refined.characterFile.knowledge,
        postExamples: refined.characterFile.postExamples,
        topics: refined.characterFile.topics,
        messageExamples: messageExamples,
        style: refined.characterFile.style,
        finishedAt: new Date(),
      })
      .returning()

    console.log(
      `[Character Creation] Successfully created character ${character.id} for user ${userId}`
    )
  } catch (error) {
    console.error(
      `[Character Creation] Background process failed for user ${userId}:`,
      error
    )
    return res.status(200).json({
      error: "Character creation failed",
      details: error instanceof Error ? error.message : "Unknown error",
    })
    // Don't throw - this is a background process
  }
  // })

  // Return immediately with success
  console.log(
    `[Character Creation] Queued character creation for user ${userId}`
  )
  return res.status(200).json({
    success: true,
    message: "Character creation started",
  })
})

router.post("/create-temp", async (req, res) => {
  const { userId } = req.body
  if (!userId) {
    return res.status(400).json({ error: "Missing userId" })
  }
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
    return res.status(400).json({
      error: "User not found or missing business or onboardingProcess",
    })
  }
  // const { data: linkedinData, error: linkedinError } = await scrapeLinkedin(
  //   "https://www.linkedin.com/in/dominic-clerici/"
  // )

  // const { results, errors } = await getUsersTimelineByUsername(
  //   [
  //     user.onboardingProcess.credentials.twitterUsername,
  //     ...user.business.inspirationAccounts,
  //   ],
  //   user.onboardingProcess.credentials.twitterUsername
  // )
  const { results, errors } = twitter_shamus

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
    return res.status(500).json({ error: "Error creating character file" })
  }

  // const posts = await generatePosts(
  //   characterFile,
  //   20,
  //   POST_GEN_MODEL,
  //   results[0].twitterName,
  //   results[0].username
  // )
  // const replies = await generateRandomReplies(characterFile)

  // const viewPosts = posts.data.map((post) => post.post)

  // return res.status(200).json({ viewPosts, characterFile, posts })

  const {
    iterations,
    improvedCharacterFile,
    finalMetrics,
    totalImprovement,
    error,
  } = await trainCharacter(characterFile, results, REFINEMENT_MODEL, 5)

  const postsInitial = await generatePosts(
    characterFile,
    6,
    POST_GEN_MODEL,
    results[0].twitterName,
    results[0].username
  )
  const postsTrained = await generatePosts(
    improvedCharacterFile,
    6,
    POST_GEN_MODEL,
    results[0].twitterName,
    results[0].username
  )

  return res.status(200).json({
    iterations,
    characterFile,
    improvedCharacterFile,
    finalMetrics,
    totalImprovement,
    error,
    postsInitial,
    postsTrained,
  })

  // return res.status(200).json(linkedinData)
})

export default router
