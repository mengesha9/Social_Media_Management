import { db, GenerationStepData, onboardingTable } from "@squib/db"
import { UserInfoWithOnboarding } from "../../../types"
import scrapeTwitterAccounts, {
  RettiwtScrapeResult,
} from "./scrapeTwitterAccounts"
import scrapeLinkedIn, { TESTING_DATA } from "./scrapeLinkedIn"
import updateDbProgress from "../utils/updateDbProgress"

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
  const willScrapeTwitter =
    user.onboarding.mainTwitterAccount ||
    user.onboarding.otherTwitterAccounts.length > 0
  const willScrapeWebsites = user.onboarding.websites.length > 0
  const willScrapeLinkedIn = user.onboarding.linkedinUrl

  let twitterResults: RettiwtScrapeResult[] = []
  let websiteResults: any[] = []
  let linkedinResults: any = null
  let scrapingProgressObject = { ...progressObject }

  scrapingProgressObject.scrapingTwitter.isSkipping = !willScrapeTwitter
  scrapingProgressObject.scrapingWebsite.isSkipping = !willScrapeWebsites
  scrapingProgressObject.scrapingLinkedIn.isSkipping = !willScrapeLinkedIn

  if (willScrapeTwitter) {
    const { results, progressObject: scrapedAccountsProgressObject } =
      await scrapeTwitterAccounts(
        [
          user.onboarding.mainTwitterAccount,
          ...user.onboarding.otherTwitterAccounts,
        ],
        user.onboarding.mainTwitterAccount,
        {
          progressObject: scrapingProgressObject,
          onboardingId: user.onboarding.id,
        }
      )
    twitterResults = results
    scrapingProgressObject = scrapedAccountsProgressObject
  }

  // then we scrape the website if they added one.
  if (willScrapeWebsites) {
    // TODO: implement web scraping
  }
  if (willScrapeLinkedIn) {
    // const { data: linkedinData, error: linkedinError } = await scrapeLinkedIn(
    //   user.onboarding.linkedinUrl!
    // )
    const { data: linkedinData, error: linkedinError } = TESTING_DATA

    scrapingProgressObject.scrapingLinkedIn.totalProgress = 100
    if (!linkedinData || linkedinError) {
      scrapingProgressObject.scrapingLinkedIn.data = {
        error: `Failed to get LinkedIn data for ${user.onboarding.linkedinUrl}`,
      }
    } else {
      linkedinResults = linkedinData
    }
    await updateDbProgress(scrapingProgressObject, onboardingId)
  }

  return {
    twitterResults,
    websiteResults,
    linkedinResults,
    scrapingProgressObject,
  }
}
