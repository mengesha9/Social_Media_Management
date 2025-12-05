import logger from "@squib/logger"
import { ApifyClient } from "apify-client"

export interface ApifyLinkedInProfile {
  name: string
  headline: string
  about: string
  location: string
  followersCount: number
  connectionsCount: number
  profilePictureUrl?: string
  backgroundImageUrl?: string
  posts: ApifyLinkedInPost[]
}

export interface ApifyLinkedInPost {
  text: string
  postedAt: string
  likesCount: number
  commentsCount: number
  sharesCount: number
  postUrl: string
  media?: {
    type: string
    url: string
  }[]
}

export class ApifyLinkedInScraper {
  private client: ApifyClient
  private actorId = "2SyF0bVxmgGr8IVCZ" // dev_fusion~linkedin-profile-scraper actor ID

  constructor() {
    const apiToken = process.env.APIFY_API_TOKEN
    if (!apiToken) {
      throw new Error("APIFY_API_TOKEN environment variable not found")
    }
    this.client = new ApifyClient({
      token: apiToken,
    })
  }

  async scrapeProfile(profileUrl: string): Promise<ApifyLinkedInProfile> {
    try {
      logger.info(`Starting Apify LinkedIn scrape for ${profileUrl}`)

      // Prepare Actor input
      const input = {
        profileUrls: [profileUrl],
      }

      // Run the Actor and wait for it to finish
      const run = await this.client.actor(this.actorId).call(input)

      // Wait for the actor to finish
      await this.client.run(run.id).waitForFinish()

      const runInfo = await this.client.run(run.id).get()
      if (runInfo && (runInfo.status === "FAILED" || runInfo.status === "ABORTED")) {
        const errorMessage =
          (runInfo as any).statusData?.errorMessage ||
          (runInfo as any).errorMessage ||
          "Unknown error from Apify actor"
        logger.error(`Apify LinkedIn scraper failed: ${errorMessage}`)
        throw new Error(`LinkedIn scraping failed: ${errorMessage}`)
      }

      // Get the results
      const { items } = await this.client.dataset(run.defaultDatasetId).listItems()

      if (!items || items.length === 0) {
        throw new Error("No data returned from Apify LinkedIn scraper")
      }

      const profileData = items[0] as any

      logger.info(
        "Apify LinkedIn profile data structure:",
        JSON.stringify(Object.keys(profileData)),
      )

      if (profileData.error) {
        const errorMessage =
          typeof profileData.error === "string"
            ? profileData.error
            : profileData.error.message ||
              profileData.error.toString() ||
              "Unknown error from Apify"
        logger.error(`Apify LinkedIn scraper returned error: ${errorMessage}`, {
          errorObject: profileData.error,
          fullResponse: JSON.stringify(profileData).substring(0, 500),
        })
        throw new Error(`LinkedIn scraping failed: ${errorMessage}`)
      }

      const keys = Object.keys(profileData)
      if (keys.length === 1 && keys[0] === "error") {
        const errorMessage =
          typeof profileData.error === "string"
            ? profileData.error
            : profileData.error?.message ||
              JSON.stringify(profileData.error) ||
              "Unknown error from Apify"
        logger.error(`Apify LinkedIn scraper returned only error object: ${errorMessage}`)
        throw new Error(`LinkedIn scraping failed: ${errorMessage}`)
      }

      if (
        !profileData.name &&
        !profileData.fullName &&
        (!profileData.firstName || !profileData.lastName)
      ) {
        logger.warn("Apify LinkedIn profile data missing name fields:", JSON.stringify(profileData))
      }

      // Transform Apify data to our format
      const transformedProfile: ApifyLinkedInProfile = {
        name:
          this.getString(profileData.name) ||
          this.getString(profileData.fullName) ||
          (this.getString(profileData.firstName) && this.getString(profileData.lastName)
            ? `${profileData.firstName} ${profileData.lastName}`
            : "") ||
          "",
        headline:
          this.getString(profileData.headline) ||
          this.getString(profileData.tagline) ||
          this.getString(profileData.description) ||
          "",
        about:
          this.getString(profileData.about) ||
          this.getString(profileData.summary) ||
          this.getString(profileData.aboutText) ||
          "",
        location:
          this.getString(profileData.location) ||
          this.getString(profileData.locationName) ||
          this.getString(profileData.geoLocationName) ||
          "",
        followersCount:
          this.getNumber(profileData.followersCount) ||
          this.parseNumberFromText(profileData.followersText),
        connectionsCount:
          this.getNumber(profileData.connectionsCount) ||
          this.parseNumberFromText(profileData.connectionsText),
        profilePictureUrl:
          this.getString(profileData.profilePictureUrl) ||
          this.getString(profileData.profilePicture) ||
          this.getString(profileData.img) ||
          undefined,
        backgroundImageUrl:
          this.getString(profileData.backgroundImageUrl) ||
          this.getString(profileData.backgroundImage) ||
          undefined,
        posts: this.transformPosts(
          Array.isArray(profileData.posts)
            ? profileData.posts
            : Array.isArray(profileData.userPosts)
              ? profileData.userPosts
              : Array.isArray(profileData.activities)
                ? profileData.activities
                : Array.isArray(profileData.updates)
                  ? profileData.updates
                  : [],
        ),
      }

      logger.info(`Successfully scraped LinkedIn profile: ${profileUrl}`)
      return transformedProfile
    } catch (error) {
      logger.error(`Failed to scrape LinkedIn profile ${profileUrl}:`, error)
      throw error
    }
  }

  private getString(value: any): string | null {
    if (typeof value === "string" && value.trim() !== "") {
      return value
    }
    return null
  }

  private getNumber(value: any): number | null {
    if (typeof value === "number") {
      return value
    }
    if (typeof value === "string") {
      const parsed = parseInt(value.replace(/[^0-9]/g, ""))
      return isNaN(parsed) ? null : parsed
    }
    return null
  }

  private parseNumberFromText(value: any): number {
    const str = this.getString(value)
    if (str) {
      const parsed = parseInt(str.replace(/[^0-9]/g, ""))
      return isNaN(parsed) ? 0 : parsed
    }
    return 0
  }

  private transformPosts(posts: any[]): ApifyLinkedInPost[] {
    if (!posts || !Array.isArray(posts)) {
      return []
    }

    return posts.map((post) => {
      // Parse numbers from text if needed
      const parseLikes = (value: any) => {
        if (typeof value === "number") return value
        if (typeof value === "string") return parseInt(value.replace(/[^0-9]/g, "")) || 0
        return 0
      }

      return {
        text: post.text || post.postText || post.content || post.description || "",
        postedAt: post.postedAt || post.timestamp || post.publishedAt || new Date().toISOString(),
        likesCount: parseLikes(
          post.likesCount ||
            post.numLikes ||
            post.socialCount?.numLikes ||
            post.reactions?.total ||
            0,
        ),
        commentsCount: parseLikes(
          post.commentsCount || post.numComments || post.socialCount?.numComments || 0,
        ),
        sharesCount: parseLikes(
          post.sharesCount || post.numShares || post.socialCount?.numShares || 0,
        ),
        postUrl: post.postUrl || post.url || post.link || "",
        media: post.media || post.images,
      }
    })
  }
}
