import {
  db,
  eq,
  GenerationStepData,
  onboardingTable,
  ScrapingStepData,
} from "@squib/db"
import { UserInfoWithOnboarding } from "../../types"
import scrapeUsersData from "./scraping/scrapeUsersData"
import filterTweetsWithLLM from "./data_processing/filterTweetsWithLLM"
import updateDbProgress from "./utils/updateDbProgress"
import createInitialCharacterFile from "./character-file/initial/createInitialCharacterFile"
import refineCharacterFile from "./character-file/refine/refineCharacterFile"
import ensureCharacterFile from "./character-file/ensureCharacterFile"
import removeRedundancy from "./character-file/removeRedundancy"
import generatePosts from "./posts/generatePosts"
import generateReplies from "./posts/generateReplies"
import sendEmailOnCompletion from "../utils/sendEmailOnCompletion"

export default async function generateCharacterFile(
  user: UserInfoWithOnboarding,
  characterId: string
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
      data: twitterAccountList,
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
    generation: {
      data: [
        {
          name: "Clean data",
          error: null,
          progress: 0,
        },
        {
          name: "Assemble persona",
          error: null,
          progress: 0,
        },
        {
          name: "Validate integrity",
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
    })
    .where(eq(onboardingTable.id, user.onboarding.id))

  // scrape the users data based on what they put in.
  const { twitterResults, websiteResults, linkedinResults } =
    await scrapeUsersData(user, {
      progressObject,
      onboardingId: user.onboarding.id,
    })

  // now we are going to prepare the data for the character file from their onboarding data.
  // first process tweets
  const { data: filteredTweets, error: filteredTweetsError } =
    await filterTweetsWithLLM(twitterResults)

  progressObject.generation.data[0].progress = 1
  if (filteredTweetsError || !filteredTweets) {
    console.log(
      `[Generate Character File] Error filtering tweets: ${filteredTweetsError}`
    )
    progressObject.generation.data[0].error = "Failed to clean data"
    return {
      error: filteredTweetsError,
    }
  }
  await updateDbProgress(progressObject, user.onboarding.id)

  // now lets start generating the character file with the proccessed tweets and linkedin data

  const { characterFile } = await createInitialCharacterFile(
    {
      user,
      tweets: filteredTweets,
      linkedinData: linkedinResults,
      websiteData: websiteResults,
      progressObject,
      onboardingId: user.onboarding.id,
    },
    progressObject
  )
  await new Promise((resolve) => setTimeout(resolve, 5000))

  // this makes sure the character file covers all the data that we have from linkedin, onboarding form, and websites.
  progressObject.generation.data[2].progress = 0.11
  await updateDbProgress(progressObject, user.onboarding.id)
  const ensuredCharacterFile = await ensureCharacterFile(characterFile, {
    user,
    tweets: filteredTweets,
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

  const data = await refineCharacterFile(redundancyRemovedCharacterFile, {
    user,
    tweets: filteredTweets,
    linkedinData: linkedinResults,
    websiteData: websiteResults,
    progressObject,
    onboardingId: user.onboarding.id,
  })

  progressObject.fineTuning.data[5].progress = 0.02
  await updateDbProgress(progressObject, user.onboarding.id)
  const postsForGrading = await generatePosts(
    data.refinedCharacterFile,
    30,
    "anthropic",
    user.onboarding.mainTwitterAccount || undefined,
    user.onboarding.mainTwitterAccount || undefined,
    user.onboarding.typicalPostLength as [number, number]
  )
  progressObject.fineTuning.data[5].progress = 0.59
  await updateDbProgress(progressObject, user.onboarding.id)

  const repliesForGrading = await generateReplies(
    data.refinedCharacterFile,
    15,
    "anthropic",
    user.onboarding.mainTwitterAccount || undefined,
    user.onboarding.mainTwitterAccount || undefined
  )

  // this will be the final thing that happens

  progressObject.fineTuning.data[5].progress = 1
  await updateDbProgress(progressObject, user.onboarding.id)

  if (user.onboarding.notifyUserOnComplete) {
    await sendEmailOnCompletion(user)
  }

  return data
}
