import {
  charactersTable,
  db,
  eq,
  GenerationStepData,
  onboardingTable,
  postFeedbackDisplayTable,
  ScrapingStepData,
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
import generatePosts from "./posts/generatePosts"
import generateReplies from "./posts/generateReplies"
import sendEmailOnCompletion from "../utils/sendEmailOnCompletion"
import parseFiles, {
  GenerationStepDataWithArrayErrors,
} from "./data_processing/parseFiles"

export default async function generateCharacterFile(
  user: UserInfoWithOnboarding
) {
  const twitterAccountList = [
    user.onboarding.mainTwitterAccount
      ? {
          name: user.onboarding.mainTwitterAccount,
          error: null,
          progress: 0,
        }
      : null,
    ...user.onboarding.otherTwitterAccounts.map((username) => ({
      name: username,
      error: null,
      progress: 0,
    })),
  ].filter(Boolean) as ScrapingStepData[]
  const websiteList = user.onboarding.websites.map((website) => ({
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
  const { twitterResults, websiteResults, linkedinResults } =
    await scrapeUsersData(user, {
      progressObject,
      onboardingId: user.onboarding.id,
    })

  // get the parsed files
  const parsedFiles = await parseFiles(
    user.onboarding.referenceFiles,
    progressObject as GenerationStepDataWithArrayErrors,
    user
  )

  // now lets start generating the character file with the proccessed tweets and linkedin data
  let characterFile: CharacterFile;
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
      progressObject
    )
    if (!characterFileResult?.characterFile) {
      throw new Error("Failed to generate character file")
    }
    characterFile = characterFileResult.characterFile;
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
  const redundancyRemovedCharacterFile =
    await removeRedundancy(ensuredCharacterFile)
  await new Promise((resolve) => setTimeout(resolve, 5000))
  progressObject.generation.data[3].progress = 1
  await updateDbProgress(progressObject, user.onboarding.id)

  let refinedData: { refinedCharacterFile: CharacterFile }
  if (twitterResults.length > 0) {
    refinedData = await refineCharacterFile(redundancyRemovedCharacterFile, {
      user,
      tweets: twitterResults,
      linkedinData: linkedinResults,
      websiteData: websiteResults,
      progressObject,
      onboardingId: user.onboarding.id,
    })
  } else {
    console.log("[Refinement loop], No twitter data, skipping refinement loop")
    refinedData = { refinedCharacterFile: redundancyRemovedCharacterFile }
  }

  progressObject.fineTuning.data[5].progress = 0.02
  await updateDbProgress(progressObject, user.onboarding.id)
  const postsForGrading = await generatePosts(
    refinedData.refinedCharacterFile,
    12,
    user.onboarding.typicalPostLength as [number, number]
  )
  if (postsForGrading.length === 0) {
    console.error(`[Generate Character File] Error generating posts`)
    return { error: "Error generating posts" }
  }
  progressObject.fineTuning.data[5].progress = 0.59
  await updateDbProgress(progressObject, user.onboarding.id)

  const repliesForGrading = await generateReplies(
    refinedData.refinedCharacterFile,
    6,
    user.onboarding.typicalReplyLength as [number, number]
  )

  if (repliesForGrading.length === 0) {
    console.error(`[Generate Character File] Error generating replies`)
    return { error: "Error generating replies" }
  }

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
      postLengthConstraints: {
        min: user.onboarding.typicalPostLength[0] * 4,
        max: user.onboarding.typicalPostLength[1] * 4,
      },
      replyLengthConstraints: {
        min: user.onboarding.typicalReplyLength[0] * 4,
        max: user.onboarding.typicalReplyLength[1] * 4,
      },
      messageExamples: refinedData.refinedCharacterFile.messageExamples,
      style: refinedData.refinedCharacterFile.style,
    })
    .returning({ id: charactersTable.id })

  // delete all existing posts and replies for the user
  await db
    .delete(postFeedbackDisplayTable)
    .where(eq(postFeedbackDisplayTable.userId, user.id))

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
    }))
  )

  await db.insert(postFeedbackDisplayTable).values(
    repliesForGrading.map((item) => ({
      userId: user.id,
      characterId: characterRow.id,
      type: "reply" as const,
      post: item.reply,
      replyingTo: item.originalPost,
      thought: item.thought,
      selectedAdjective: item.selectedAdjective,
      topic: item.selectedTopic,
    }))
  )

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
