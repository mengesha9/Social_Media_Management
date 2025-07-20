import { GenerationStepData } from "@squib/db"
import { UserInfoWithOnboarding } from "../../../types"
import scrapeTwitterAccounts, {
  RettiwtScrapeResult,
} from "./scrapeTwitterAccounts"
import scrapeLinkedIn from "./scrapeLinkedIn"
import updateDbProgress from "../utils/updateDbProgress"
import { FilteredTweet } from "../data_processing/filterTweetsWithLLM"
import logger from "@squib/logger"

export default async function scrapeUsersData(
  user: UserInfoWithOnboarding,
  {
    progressObject,
    onboardingId,
  }: {
    progressObject: GenerationStepData
    onboardingId: string
  }
) {
  let twitterResults: FilteredTweet[] = []
  let websiteResults: any[] = []
  let linkedinResults: any = null

  if (!progressObject.scrapingTwitter.isSkipping) {
    const { results } = await scrapeTwitterAccounts(
      [
        user.onboarding.mainTwitterAccount,
        ...user.onboarding.otherTwitterAccounts,
      ],
      user.onboarding.mainTwitterAccount,
      {
        progressObject,
        onboardingId: user.onboarding.id,
      }
    )
    twitterResults = results as FilteredTweet[]
  }

  // then we scrape the website if they added one.
  if (!progressObject.scrapingWebsite.isSkipping) {
    // TODO: implement web scraping
  }
  if (!progressObject.scrapingLinkedIn.isSkipping) {
    progressObject.scrapingLinkedIn.data[0].progress = 0.23
    await updateDbProgress(progressObject, onboardingId)
    
    // Initiate BrightData scraping - this will be handled asynchronously via webhooks
    const { data: linkedinData, error: linkedinError } = await scrapeLinkedIn(
      user.onboarding.linkedinUrl!
    )

    progressObject.scrapingLinkedIn.data[0].progress = 1
    progressObject.scrapingLinkedIn.data[1].progress = 1
    
    if (!linkedinData || linkedinError) {
      progressObject.scrapingLinkedIn.data[1].error = linkedinError
      logger.error(`[scrapeUsersData] LinkedIn scraping failed: ${linkedinError}`)
      // Set explicit failure indicator - this will prevent mock data fallback
      linkedinResults = { scrapingFailed: true, error: linkedinError }
    } else {
      // BrightData scraping has been initiated successfully
      logger.info(`[scrapeUsersData] BrightData LinkedIn scraping initiated:`, linkedinData)
      
      // Set explicit pending indicator - this will allow mock data fallback for development
      linkedinResults = { scrapingInitiated: true, data: linkedinData }
    }
    await updateDbProgress(progressObject, onboardingId)
  }

  return {
    twitterResults,
    websiteResults,
    linkedinResults,
  }
}