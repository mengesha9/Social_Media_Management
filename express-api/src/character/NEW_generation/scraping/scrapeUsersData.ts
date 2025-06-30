import { GenerationStepData } from "@squib/db"
import { UserInfoWithOnboarding } from "../../../types"
import scrapeTwitterAccounts, {
  RettiwtScrapeResult,
} from "./scrapeTwitterAccounts"
import scrapeLinkedIn, { TESTING_DATA } from "./scrapeLinkedIn"
import updateDbProgress from "../utils/updateDbProgress"
import { FilteredTweet } from "../data_processing/filterTweetsWithLLM"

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
    const { data: linkedinData, error: linkedinError } = await scrapeLinkedIn(
      user.onboarding.linkedinUrl!
    )

    await new Promise((resolve) => setTimeout(resolve, 5000))
    // were gonna simulate the linkedin progress for now
    // const { data: linkedinData, error: linkedinError } = TESTING_DATA

    progressObject.scrapingLinkedIn.data[0].progress = 1
    progressObject.scrapingLinkedIn.data[1].progress = 1
    if (!linkedinData || linkedinError) {
      progressObject.scrapingLinkedIn.data[1].error = linkedinError
    } else {
      linkedinResults = linkedinData
    }
    await updateDbProgress(progressObject, onboardingId)
  }

  return {
    twitterResults,
    websiteResults,
    linkedinResults,
  }
}
