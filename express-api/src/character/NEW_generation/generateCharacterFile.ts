import { GenerationStepData } from "@squib/db"
import { UserInfoWithOnboarding } from "../../types"
import scrapeUsersData from "./scraping/scrapeUsersData"
import filterTweetsWithLLM from "./data_processing/filterTweetsWithLLM"
import updateDbProgress from "./utils/updateDbProgress"
import createInitialCharacterFile from "./character-file/initial/createInitialCharacterFile"
import refineCharacterFile from "./character-file/refine/refineCharacterFile"
import ensureCharacterFile from "./character-file/ensureCharacterFile"
import removeRedundancy from "./character-file/removeRedundancy"

export default async function generateCharacterFile(
  user: UserInfoWithOnboarding,
  characterId: string
) {
  // create object that we will be
  let progressObject: GenerationStepData = {
    scrapingTwitter: {
      data: [],
      totalProgress: 0,
      isSkipping: true,
    },
    scrapingWebsite: {
      data: [],
      totalProgress: 0,
      isSkipping: true,
    },
    scrapingLinkedIn: {
      data: {
        error: null,
      },
      totalProgress: 0,
      isSkipping: true,
    },
    dataProcessing: {
      error: null,
      progress: 0,
    },
    generation: {
      error: null,
      progress: 0,
    },
  }

  // scrape the users data based on what they put in.
  const {
    twitterResults,
    websiteResults,
    linkedinResults,
    scrapingProgressObject,
  } = await scrapeUsersData(user, {
    progressObject,
    onboardingId: user.onboarding.id,
  })

  progressObject = scrapingProgressObject

  // now we are going to prepare the data for the character file from their onboarding data.
  // first process tweets
  const { data: filteredTweets, error: filteredTweetsError } =
    await filterTweetsWithLLM(twitterResults)

  progressObject.dataProcessing.progress = 1
  if (filteredTweetsError || !filteredTweets) {
    console.log(
      `[Generate Character File] Error filtering tweets: ${filteredTweetsError}`
    )
    progressObject.dataProcessing.error = "Failed to process data"
    return {
      error: filteredTweetsError,
    }
  }
  await updateDbProgress(progressObject, user.onboarding.id)

  // now lets start generating the character file with the proccessed tweets and linkedin data

  const { characterFile, newProgressObject } = await createInitialCharacterFile(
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

  progressObject = newProgressObject

  // this makes sure the character file covers all the data that we have from linkedin, onboarding form, and websites.
  const ensuredCharacterFile = await ensureCharacterFile(characterFile, {
    user,
    tweets: filteredTweets,
    linkedinData: linkedinResults,
    websiteData: websiteResults,
  })

  const redundancyRemovedCharacterFile =
    await removeRedundancy(ensuredCharacterFile)

  const data = await refineCharacterFile(redundancyRemovedCharacterFile, {
    user,
    tweets: filteredTweets,
    linkedinData: linkedinResults,
    websiteData: websiteResults,
    progressObject,
    onboardingId: user.onboarding.id,
  })

  return data
}
