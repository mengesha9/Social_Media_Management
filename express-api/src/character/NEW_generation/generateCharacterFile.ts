import {
  charactersTable,
  db,
  eq,
  GenerationStepData,
  onboardingTable,
  postFeedbackDisplayTable,
  ScrapingStepData,
  agentsTable,
} from "@squib/db"
import { UserInfoWithOnboarding } from "../../types"
import scrapeUsersData from "./scraping/scrapeUsersData"
import filterTweetsWithLLM from "./data_processing/filterTweetsWithLLM"
import updateDbProgress from "./utils/updateDbProgress"
import createInitialCharacterFile, {
  CharacterFile,
  InsufficientDataError,
} from "./character-file/initial/createInitialCharacterFile"
import refineCharacterFile from "./character-file/refine/refineCharacterFile"
import ensureCharacterFile from "./character-file/ensureCharacterFile"
import removeRedundancy from "./character-file/removeRedundancy"
import {
  callManagerGenerateOnboardingPosts,
  callManagerGenerateOnboardingReplies,
} from "./utils/callManager"
import sendEmailOnCompletion from "../utils/sendEmailOnCompletion"
import parseFiles, { GenerationStepDataWithArrayErrors } from "./data_processing/parseFiles"

export default async function generateCharacterFile(user: UserInfoWithOnboarding, agentId: string) {
  const twitterAccountList = [
    user.onboarding.mainTwitterAccount
      ? {
          name: user.onboarding.mainTwitterAccount,
          error: null,
          progress: 0,
        }
      : null,
    ...user.onboarding.otherTwitterAccounts.map((username: string) => ({
      name: username,
      error: null,
      progress: 0,
    })),
  ].filter(Boolean) as ScrapingStepData[]
  const websiteList = user.onboarding.websites.map((website: string) => ({
    name: website,
    error: null,
    progress: 0,
  }))

  // create object that we will be
  let progressObject: GenerationStepData = {
    scrapingTwitter: {
      data: [
        ...twitterAccountList,
        {
          name: "Optimize data",
          error: null,
          progress: 0,
        },
      ],
      totalProgress: 0,
      isSkipping: twitterAccountList.length === 0,
    },
    scrapingWebsite: {
      data: websiteList,
      totalProgress: 0,
      isSkipping: websiteList.length === 0,
    },
    scrapingLinkedIn: {
      data: [
        {
          name: "Read LinkedIn profile",
          error: null,
          progress: 0,
        },
        {
          name: "Optimize LinkedIn data",
          error: null,
          progress: 0,
        },
      ],
      totalProgress: 0,
      isSkipping: !user.onboarding.linkedinUrl,
    },
    parseFiles: {
      data: [
        {
          name: "Download files",
          error: [],
          progress: 0,
        },
        {
          name: "Sanitize and parse files",
          error: [],
          progress: 0,
        },
        {
          name: "Analyze files",
          error: [],
          progress: 0,
        },
        {
          name: "Optimize file structure",
          error: [],
          progress: 0,
        },
      ],
      totalProgress: 0,
      isSkipping: user.onboarding.referenceFiles.length === 0,
    },
    generation: {
      data: [
        {
          name: "Clean data",
          error: [],
          progress: 0,
        },
        {
          name: "Assemble persona",
          error: [],
          progress: 0,
        },
        {
          name: "Validate integrity",
          error: [],
          progress: 0,
        },
        {
          name: "Clean up",
          error: [],
          progress: 0,
        },
      ],
      totalProgress: 0,
      isSkipping: false,
    },
    fineTuning: {
      data: [
        {
          name: "Simulate persona",
          error: null,
          progress: 0,
        },
        {
          name: "Gather data",
          error: null,
          progress: 0,
        },
        {
          name: "Evaluate performance",
          error: null,
          progress: 0,
        },
        {
          name: "Fine tune personality",
          error: null,
          progress: 0,
        },
        {
          name: "Fine tune style",
          error: null,
          progress: 0,
        },
        {
          name: "Clean up",
          error: null,
          progress: 0,
        },
      ],
      totalProgress: 0,
      isSkipping: false,
    },
  }

  await db
    .update(onboardingTable)
    .set({
      generationStatus: "running",
      generationStepData: progressObject,
      generationStartedAt: new Date(),
    })
    .where(eq(onboardingTable.id, user.onboarding.id))

  // scrape the users data based on what they put in.
  const { twitterResults, websiteResults, linkedinResults } = await scrapeUsersData(user, {
    progressObject,
    onboardingId: user.onboarding.id,
  })

  // get the parsed files
  const parsedFiles = await parseFiles(
    user.onboarding.referenceFiles,
    progressObject as GenerationStepDataWithArrayErrors,
    user,
  )

  // now lets start generating the character file with the proccessed tweets and linkedin data
  let characterFile: CharacterFile
  try {
    const characterFileResult = await createInitialCharacterFile(
      {
        user,
        tweets: twitterResults,
        linkedinData: linkedinResults,
        websiteData: websiteResults,
        progressObject,
        onboardingId: user.onboarding.id,
        files: parsedFiles,
      },
      progressObject,
    )
    if (!characterFileResult?.characterFile) {
      throw new Error("Failed to generate character file")
    }
    characterFile = characterFileResult.characterFile
    await new Promise((resolve) => setTimeout(resolve, 5000))
  } catch (error) {
    if (error instanceof InsufficientDataError) {
      console.log(`[Generate Character File] Insufficient data error: ${error.message}`)

      // Store error information in generationStepData
      progressObject.generation.data[0].error = "insufficient_data"

      // Update the database to indicate insufficient data and redirect to onboarding
      await db
        .update(onboardingTable)
        .set({
          generationStatus: "failed",
          generationStepData: progressObject,
          generationCompletedAt: new Date(),
        })
        .where(eq(onboardingTable.id, user.onboarding.id))

      return { error: "insufficient_data", message: error.message }
    }

    // Handle other errors
    console.error(`[Generate Character File] Unexpected error: ${error}`)

    // Store error information in generationStepData
    progressObject.generation.data[0].error = "generation_failed"

    await db
      .update(onboardingTable)
      .set({
        generationStatus: "failed",
        generationStepData: progressObject,
        generationCompletedAt: new Date(),
      })
      .where(eq(onboardingTable.id, user.onboarding.id))

    return { error: "generation_failed", message: "Character generation failed" }
  }

  // this makes sure the character file covers all the data that we have from linkedin, onboarding form, and websites.
  progressObject.generation.data[2].progress = 0.11
  await updateDbProgress(progressObject, user.onboarding.id)
  const ensuredCharacterFile = await ensureCharacterFile(characterFile, {
    user,
    tweets: twitterResults,
    linkedinData: linkedinResults,
    websiteData: websiteResults,
  })
  await new Promise((resolve) => setTimeout(resolve, 5000))
  progressObject.generation.data[2].progress = 1
  await updateDbProgress(progressObject, user.onboarding.id)

  progressObject.generation.data[3].progress = 0.11
  await updateDbProgress(progressObject, user.onboarding.id)
  const redundancyRemovedCharacterFile = await removeRedundancy(ensuredCharacterFile)
  await new Promise((resolve) => setTimeout(resolve, 5000))
  progressObject.generation.data[3].progress = 1
  await updateDbProgress(progressObject, user.onboarding.id)

  // let refinedData: { refinedCharacterFile: CharacterFile }
  // if (twitterResults.length > 0) {
  //   refinedData = await refineCharacterFile(redundancyRemovedCharacterFile, {
  //     user,
  //     tweets: twitterResults,
  //     linkedinData: linkedinResults,
  //     websiteData: websiteResults,
  //     progressObject,
  //     onboardingId: user.onboarding.id,
  //   })
  // } else {
  //   console.log("[Refinement loop], No twitter data, skipping refinement loop")
  //   refinedData = { refinedCharacterFile: redundancyRemovedCharacterFile }
  // }
  const refinedData = { refinedCharacterFile: redundancyRemovedCharacterFile }

  // Create character in database first so training loop can reference it
  const [characterRow] = await db
    .insert(charactersTable)
    .values({
      name: user.onboarding.name,
      userId: user.id,
      system: refinedData.refinedCharacterFile.system,
      bio: refinedData.refinedCharacterFile.bio,
      lore: refinedData.refinedCharacterFile.lore,
      adjectives: refinedData.refinedCharacterFile.adjectives,
      knowledge: refinedData.refinedCharacterFile.knowledge,
      postExamples: refinedData.refinedCharacterFile.postExamples,
      topics: refinedData.refinedCharacterFile.topics,
      messageExamples: refinedData.refinedCharacterFile.messageExamples,
      style: refinedData.refinedCharacterFile.style,
    })
    .returning({ id: charactersTable.id })
  console.log("[Generate Character File] Created character in database")

  // Check agent limit before creating agent
  const existingAgents = await db.query.agentsTable.findMany({
    where: eq(agentsTable.userId, user.id),
  })
  
  console.log(`[Generate Character File] User ${user.id} has ${existingAgents.length} agents, limit is ${user.agentLimit}`)
  
  if (existingAgents.length >= user.agentLimit) {
    console.error(`[Generate Character File] User ${user.id} has reached agent limit (${user.agentLimit})`)
    // Delete the character we just created since we can't create an agent for it
    await db.delete(charactersTable).where(eq(charactersTable.id, characterRow.id))
    return { 
      data: null, 
      error: `You have reached your agent limit of ${user.agentLimit}. Please upgrade your plan to create more agents.` 
    }
  }

  // Create agent record for this character
  // Use the platform from the onboarding record
  const primaryClient = user.onboarding.platform || "twitter"
  const linkedinPostCount = Array.isArray(linkedinResults)
    ? linkedinResults.reduce((sum: number, result: any) => sum + result.selectedPosts.length, 0)
    : 0
  const twitterPostCount = Array.isArray(twitterResults)
    ? twitterResults.reduce((sum: number, result: any) => sum + result.selectedTweets.length, 0)
    : 0

  console.log(
    `[Generate Character File] Using platform ${primaryClient} from onboarding record (LinkedIn: ${linkedinPostCount} posts, Twitter: ${twitterPostCount} tweets)`,
  )

  await db
    .update(agentsTable)
    .set({
      characterId: characterRow.id,
    })
    .where(eq(agentsTable.id, agentId))
  console.log(
    `[Generate Character File] Created ${primaryClient} agent ${agentId} for character ${characterRow.id}`,
  )

  await db
    .update(charactersTable)
    .set({ agentId: agentRow.id })
    .where(eq(charactersTable.id, characterRow.id))

  // Generate sample posts and replies for user review (independent of training)
  console.log("[Generate Character File] Generating sample posts and replies for user review")
  progressObject.fineTuning.data[5].progress = 0.02
  await updateDbProgress(progressObject, user.onboarding.id)

  const postsForGrading = await callManagerGenerateOnboardingPosts(
    refinedData.refinedCharacterFile,
    12,
    user.onboarding.typicalPostLength as [number, number],
    agentId,
  )
  if (postsForGrading.length === 0) {
    console.error(`[Generate Character File] Error generating posts`)
    return { error: "Error generating posts" }
  }
  progressObject.fineTuning.data[5].progress = 0.59
  await updateDbProgress(progressObject, user.onboarding.id)

  const repliesForGrading = await callManagerGenerateOnboardingReplies(
    refinedData.refinedCharacterFile,
    6,
    user.onboarding.typicalReplyLength as [number, number],
    agentId,
  )

  if (repliesForGrading.length === 0) {
    console.error(`[Generate Character File] Error generating replies`)
    return { error: "Error generating replies" }
  }

  // Update progress after reply generation (successful or not)
  progressObject.fineTuning.data[5].progress = 1
  await updateDbProgress(progressObject, user.onboarding.id)

  // const [characterRow] = await db
  //   .insert(charactersTable)
  //   .values({
  //     name: user.onboarding.name,
  //     userId: user.id,
  //     system: refinedData.refinedCharacterFile.system,
  //     bio: refinedData.refinedCharacterFile.bio,
  //     lore: refinedData.refinedCharacterFile.lore,
  //     adjectives: refinedData.refinedCharacterFile.adjectives,
  //     knowledge: refinedData.refinedCharacterFile.knowledge,
  //     postExamples: refinedData.refinedCharacterFile.postExamples,
  //     topics: refinedData.refinedCharacterFile.topics,
  //     messageExamples: refinedData.refinedCharacterFile.messageExamples,
  //     style: refinedData.refinedCharacterFile.style,
  //   })
  //   .returning({ id: charactersTable.id })

  // delete all existing posts and replies for this specific character
  await db
    .delete(postFeedbackDisplayTable)
    .where(eq(postFeedbackDisplayTable.characterId, characterRow.id))

  await new Promise((resolve) => setTimeout(resolve, 500))

  await db.insert(postFeedbackDisplayTable).values(
    postsForGrading.map((item) => ({
      userId: user.id,
      characterId: characterRow.id,
      type: "post" as const,
      post: item.post,
      thought: item.thought,
      selectedAdjective: item.selectedAdjective,
      topic: item.selectedTopic,
    })),
  )

  // Only insert replies if we have any
  if (repliesForGrading.length > 0) {
    await db.insert(postFeedbackDisplayTable).values(
      repliesForGrading.map(
        (item: {
          reply: string
          originalPost: string
          thought: string
          selectedAdjective: string
          selectedTopic: string
        }) => ({
          userId: user.id,
          characterId: characterRow.id,
          type: "reply" as const,
          post: item.reply,
          replyingTo: item.originalPost,
          thought: item.thought,
          selectedAdjective: item.selectedAdjective,
          topic: item.selectedTopic,
        }),
      ),
    )
  }

  // Run training loop if we have sufficient Twitter data
  // console.log(`[Generate Character File] Twitter results length: ${twitterResults.length}`)
  // if (twitterResults.length >= 5) {
  //   console.log(`[Generate Character File] Starting training loop`)
  //   progressObject.fineTuning.data[0].progress = 0.1 // Simulate persona
  // }

  // Run training loop if we have sufficient platform data (≥5 tweets or LinkedIn posts)
  const totalTweets = Array.isArray(twitterResults)
    ? twitterResults.flatMap((userResult: any) => userResult.selectedTweets).length
    : 0
  const totalLinkedInPosts = Array.isArray(linkedinResults)
    ? linkedinResults.flatMap((userResult: any) => userResult.selectedPosts).length
    : 0

  console.log(
    `[Generate Character File] Twitter users: ${Array.isArray(twitterResults) ? twitterResults.length : 0}, Total tweets: ${totalTweets}`,
  )
  console.log(
    `[Generate Character File] LinkedIn data: ${Array.isArray(linkedinResults) ? linkedinResults.length : 0}, Total posts: ${totalLinkedInPosts}`,
  )
  console.log(
    `[Generate Character File] Platform priority: LinkedIn (${totalLinkedInPosts} posts) vs Twitter (${totalTweets} tweets)`,
  )

  // Determine platform and content for training
  let trainingPlatform: "twitter" | "linkedin" | null = null
  let trainingContent: any = null

  // Priority: LinkedIn first, then Twitter (separate from agent client selection)
  if (Array.isArray(linkedinResults) && totalLinkedInPosts >= 5) {
    trainingPlatform = "linkedin"
    trainingContent = {
      username: user.onboarding.linkedinUrl || "unknown",
      displayName: user.onboarding.name,
      bio: user.onboarding.shortDescription || null,
      selectedContent: linkedinResults
        .flatMap((userResult: any) => userResult.selectedPosts)
        .slice(0, 50),
      platform: "linkedin",
    }
    console.log(
      `[Generate Character File] Selected LinkedIn for training (${totalLinkedInPosts} posts ≥ 5)`,
    )
  } else if (Array.isArray(twitterResults) && totalTweets >= 5) {
    trainingPlatform = "twitter"
    trainingContent = {
      username: user.onboarding.mainTwitterAccount || "unknown",
      displayName: user.onboarding.name,
      bio: user.onboarding.shortDescription || null,
      selectedContent: twitterResults
        .flatMap((userResult: any) => userResult.selectedTweets)
        .slice(0, 50),
      platform: "twitter",
    }
    console.log(
      `[Generate Character File] Selected Twitter for training (${totalTweets} tweets ≥ 5, LinkedIn: ${totalLinkedInPosts} posts)`,
    )
  } else {
    console.log(
      `[Generate Character File] No platform has sufficient data for training (LinkedIn: ${totalLinkedInPosts} posts, Twitter: ${totalTweets} tweets, need ≥5 of either)`,
    )
  }

  if (trainingPlatform && trainingContent) {
    console.log(
      `[Generate Character File] Starting ${trainingPlatform} training loop for character refinement`,
    )
    progressObject.fineTuning.data[0].progress = 0.1 // Starting training
    await updateDbProgress(progressObject, user.onboarding.id)

    progressObject.fineTuning.data[1].progress = 0.2 // Preparing training data
    await updateDbProgress(progressObject, user.onboarding.id)

    try {
      console.log(
        `[Generate Character File] Calling training API at ${process.env.SIGMA_URL}/train/loop`,
      )

      // Retry logic for training API call
      let trainingResponse: Response | null = null
      const maxRetries = 2
      const retryDelay = 5000 // 5 seconds

      for (let attempt = 1; attempt <= maxRetries; attempt++) {
        try {
          console.log(`[Generate Character File] Training attempt ${attempt}/${maxRetries}`)

          // Create AbortController for timeout management
          const controller = new AbortController()
          const timeoutId = setTimeout(() => controller.abort(), 20 * 60 * 1000) // 20 minutes timeout

          trainingResponse = await fetch(`${process.env.SIGMA_URL}/train/loop`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "X-Sigma-Secret": process.env.SIGMA_SECRET!,
            },
            body: JSON.stringify({
              agentId: agentId,
              characterId: characterRow.id,
              userId: user.id,
              platform: trainingPlatform,
              platformContent: trainingContent,
            }),
            signal: controller.signal,
          })

          clearTimeout(timeoutId)

          // If successful, break out of retry loop
          if (trainingResponse.ok) {
            break
          } else {
            console.warn(
              `[Generate Character File] Training attempt ${attempt} failed with status: ${trainingResponse.status}`,
            )
            if (attempt === maxRetries) {
              console.error(
                `[Generate Character File] All training attempts failed after ${maxRetries} tries`,
              )
            }
          }
        } catch (fetchError) {
          if (fetchError instanceof Error && fetchError.name === "AbortError") {
            console.warn(
              `[Generate Character File] Training attempt ${attempt} timed out after 20 minutes`,
            )
          } else {
            console.warn(
              `[Generate Character File] Training attempt ${attempt} failed with error: ${fetchError}`,
            )
          }

          if (attempt < maxRetries) {
            console.log(`[Generate Character File] Retrying in ${retryDelay}ms...`)
            await new Promise((resolve) => setTimeout(resolve, retryDelay))
          } else {
            console.error(
              `[Generate Character File] All training attempts failed after ${maxRetries} tries`,
            )
            throw fetchError
          }
        }
      }

      progressObject.fineTuning.data[2].progress = 0.6 // Running training iterations
      await updateDbProgress(progressObject, user.onboarding.id)

      if (trainingResponse && trainingResponse.ok) {
        console.log(
          `[Generate Character File] Training API response status: ${trainingResponse.status}`,
        )
        const trainingData = await trainingResponse.json()
        console.log(
          `[Generate Character File] ${trainingPlatform} training completed: ${trainingData.data?.memoriesCreated || 0} memories created`,
        )

        progressObject.fineTuning.data[3].progress = 1 // Training completed - character refined
        progressObject.fineTuning.data[4].progress = 1 // Memories created for agent
        progressObject.fineTuning.data[5].progress = 1 // Final post generation completed
      } else {
        console.error(
          `[Generate Character File] Training failed: ${trainingResponse?.statusText || "No response received"}`,
        )

        // Mark as completed even if training fails
        progressObject.fineTuning.data[3].progress = 1
        progressObject.fineTuning.data[4].progress = 1
        progressObject.fineTuning.data[5].progress = 1
      }
    } catch (error) {
      console.error(`[Generate Character File] Training error after all retries: ${error}`)

      // Mark as completed even if training fails
      progressObject.fineTuning.data[2].progress = 1
      progressObject.fineTuning.data[3].progress = 1
      progressObject.fineTuning.data[4].progress = 1
      progressObject.fineTuning.data[5].progress = 1
    }

    await updateDbProgress(progressObject, user.onboarding.id)
  } else {
    console.log(
      `[Generate Character File] Insufficient content for training (${totalTweets} tweets, ${totalLinkedInPosts} LinkedIn posts, need ≥5 of either), skipping training loop`,
    )
    console.log(
      `[Generate Character File] Character will be used as-is without training refinement`,
    )

    // Mark fine-tuning as skipped
    progressObject.fineTuning.data.forEach((item) => {
      item.progress = 1
    })
    await updateDbProgress(progressObject, user.onboarding.id)
  }

  // this will be the final thing that happens
  const notifyUser = await db
    .select({
      notifyUserOnComplete: onboardingTable.notifyUserOnComplete,
    })
    .from(onboardingTable)
    .where(eq(onboardingTable.id, user.onboarding.id))
  if (notifyUser[0].notifyUserOnComplete) {
    try {
      const { success, error } = await sendEmailOnCompletion(user)
      if (!success || error) {
        console.error(`[Generate Character File] Error sending email: `, error)
      }
    } catch (error) {
      console.error(`[Generate Character File] Error sending email: `, error)
    }
  }

  // set all values in progress object to 1 incase some bugged out
  progressObject.scrapingTwitter.data.forEach((item) => {
    item.progress = 1
  })
  progressObject.scrapingWebsite.data.forEach((item) => {
    item.progress = 1
  })
  progressObject.scrapingLinkedIn.data.forEach((item) => {
    item.progress = 1
  })
  progressObject.parseFiles.data.forEach((item) => {
    item.progress = 1
  })
  progressObject.generation.data.forEach((item) => {
    item.progress = 1
  })
  progressObject.fineTuning.data.forEach((item) => {
    item.progress = 1
  })

  await db
    .update(onboardingTable)
    .set({
      generationStepData: progressObject,
      generationStatus: "completed",
      generationCompletedAt: new Date(),
      characterId: characterRow.id,
    })
    .where(eq(onboardingTable.id, user.onboarding.id))

  return { success: true }
}
