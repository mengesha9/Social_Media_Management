import {
  agentsTable,
  and,
  BusinessFile,
  charactersTable,
  db,
  documentUploadsTable,
  eq,
  InferSelectModel,
  memoriesTable,
  MessageExample,
  onboardingTable,
  postFeedbackDisplayTable,
  ProgressData,
} from "@squib/db"
import callLLM from "@squib/llm"
import logger from "@squib/logger"
import { z } from "zod"
import { ScrapedLinkedInProfile, ScrapedLinkedInTimeline } from "../platforms/linkedin/types"
import { startGettingLinkedinProfile } from "../platforms/linkedin/utils"
import { getSupabase } from "../utils/getSupabase"
import { CreationPostGenerationService } from "./CreationPostGenerationService"
import generateAdjectives from "./generateProperties/adjectives"
import generateBio from "./generateProperties/bio"
import generateKnowledge from "./generateProperties/knowledge"
import generateLore from "./generateProperties/lore"
import generateMessageExamples from "./generateProperties/messageExamples"
import generatePostExamples from "./generateProperties/postExamples"
import generateStyle from "./generateProperties/style"
import generateSystem from "./generateProperties/system"
import generateTopics from "./generateProperties/topic"
import { CharacterRefinement } from "./refinement"
import { filterScrapedTweets } from "./tweet-filter"
import { ScrapeResult, TwitterScrapingFetchClient } from "./twitter-fetch"
import { ScrapedUrlSummary, scrapeMultipleUrls } from "./url-scraper"
import ensureCharacterFile from "./validation/ensureCharacterFile"
import removeRedundancy from "./validation/removeRedundancy"

export type CharacterFile = {
  system: string // the system prompt for the character
  bio: string[] // the users background
  lore: string[] // the users backstory and lore
  knowledge: string[] // things that the user knows about
  messageExamples: MessageExample[][] // examples of a conversation the user has had
  postExamples: string[] // examples of posts the user has made
  topics: string[] // topics the user is interested in or likes to talk about
  style: {
    all: string[] // the users overall style of writing
    chat: string[] // the users style of writing when in a conversation
    post: string[] // the users style of writing when posting
  }
  adjectives: string[] // adjectives that describe the user and their writing
  postLengthConstraints?: { min: number; max: number } // post length preferences
  replyLengthConstraints?: { min: number; max: number } // reply length preferences
}

export type CharacterFileData = {
  onboarding: InferSelectModel<typeof onboardingTable>
  twitterData?: ScrapeResult[]
  linkedinProfile?: ScrapedLinkedInProfile
  linkedinTimeline?: ScrapedLinkedInTimeline
  websiteSummaries?: Array<{
    url: string
    title: string
    summary: string
    keyTopics: string[]
    relevantKnowledge: string[]
  }>
}

export class GenerationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "GenerationError"
  }
}

class InsufficientDataError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "InsufficientDataError"
  }
}

export class CreationClient {
  private onboarding: InferSelectModel<typeof onboardingTable>
  private linkedinScrapeStatus: "running" | "skipped" | "error" | "pending" | "complete"
  private twitterScrapeStatus: "running" | "skipped" | "error" | "pending" | "complete"
  private linkedinTimelineScrapeStatus: "running" | "skipped" | "error" | "pending" | "complete"
  private websiteScrapeStatus: "running" | "skipped" | "error" | "pending" | "complete"
  private twitterScrapingFetchClient: TwitterScrapingFetchClient
  private linkedinProfileData: ScrapedLinkedInProfile | null = null
  private linkedinTimelineData: ScrapedLinkedInTimeline | null = null
  private websiteSummaries: ScrapedUrlSummary[] = []
  private overallTimeout: NodeJS.Timeout | null = null
  private didTimeout: boolean = false
  private linkedinProfileFinalized: boolean = false
  private generationStarted: boolean = false
  private onCleanup?: (onboardingId: string) => void
  private isCleanedUp: boolean = false
  private overallTimeoutDurationMs: number = 60 * 60 * 1000

  private twitterScrapingResults: ScrapeResult[] = []
  private lastProgressUpdate: number = 0
  private progressUpdateInterval: number = 5000 // 5 seconds minimum between updates
  private linkedinProfileTimeout: NodeJS.Timeout | null = null
  private linkedinProgressInterval: NodeJS.Timeout | null = null
  private progressObject: ProgressData = []

  constructor(
    onboarding: InferSelectModel<typeof onboardingTable>,
    options?: { onCleanup?: (onboardingId: string) => void; overallTimeoutMs?: number },
  ) {
    this.onboarding = onboarding
    this.onCleanup = options?.onCleanup
    this.overallTimeoutDurationMs = options?.overallTimeoutMs ?? 60 * 60 * 1000
    this.twitterScrapingFetchClient = new TwitterScrapingFetchClient()
    this.linkedinScrapeStatus = "pending"
    this.twitterScrapeStatus = "pending"
    this.linkedinTimelineScrapeStatus = "complete"
    this.websiteScrapeStatus = "pending"
  }

  private cleanupResources(reason: "timeout" | "completed" | "failed"): void {
    if (this.isCleanedUp) return
    if (reason === "timeout") {
      this.didTimeout = true
    }
    if (this.overallTimeout) {
      clearTimeout(this.overallTimeout)
      this.overallTimeout = null
    }
    if (this.linkedinProfileTimeout) {
      clearTimeout(this.linkedinProfileTimeout)
      this.linkedinProfileTimeout = null
    }
    if (this.linkedinProgressInterval) {
      clearInterval(this.linkedinProgressInterval)
      this.linkedinProgressInterval = null
    }
    this.isCleanedUp = true
    logger.info(
      `[CreationClient] Cleanup completed for onboarding ${this.onboarding.id} (reason: ${reason})`,
    )
    try {
      this.onCleanup?.(this.onboarding.id)
    } catch (err) {
      logger.error(`[CreationClient] Error during onCleanup callback:`, err)
    }
  }

  // Helper method to update progress in database
  private async updateProgress(
    sectionName: string,
    itemName: string,
    progress: number,
    error?: string,
    forceUpdate: boolean = false,
  ): Promise<void> {
    const now = Date.now()

    // Always update the in-memory progress object
    this.progressObject = this.progressObject.map((section) => {
      if (section.name === sectionName) {
        return {
          ...section,
          data: section.data.map((item) => {
            if (item.name === itemName) {
              return {
                ...item,
                progress: Math.min(1, Math.max(0, progress)),
                ...(error && { error }),
              }
            }
            return item
          }),
        }
      }
      return section
    })

    // Skip database update if too soon (unless forced or it's a completion/error update)
    if (
      !forceUpdate &&
      progress !== 1 &&
      !error &&
      now - this.lastProgressUpdate < this.progressUpdateInterval
    ) {
      return
    }

    try {
      // Update database
      await db
        .update(onboardingTable)
        .set({
          generationStepData: this.progressObject,
          updatedAt: new Date(),
        })
        .where(eq(onboardingTable.id, this.onboarding.id))

      this.lastProgressUpdate = now
      logger.info(
        `[CreationClient] Updated progress: ${sectionName}/${itemName} = ${(progress * 100).toFixed(0)}%`,
      )
    } catch (error) {
      logger.error(`[CreationClient] Failed to update progress:`, error)
    }
  }

  async start() {
    this.overallTimeout = setTimeout(async () => {
      logger.error(`[CreationClient] Overall timeout reached for onboarding ${this.onboarding.id}`)
      this.didTimeout = true
      await db
        .update(onboardingTable)
        .set({
          generationStatus: "failed",
          updatedAt: new Date(),
        })
        .where(eq(onboardingTable.id, this.onboarding.id))
      this.cleanupResources("timeout")
    }, this.overallTimeoutDurationMs)

    const currentOnboarding = await db.query.onboardingTable.findFirst({
      where: eq(onboardingTable.id, this.onboarding.id),
    })

    if (!currentOnboarding) return

    this.progressObject = currentOnboarding.generationStepData as ProgressData // get initial progress object

    if (this.onboarding.mainTwitterAccount || this.onboarding.otherTwitterAccounts.length > 0) {
      this.startTwitterScrapingJob()
    } else {
      this.twitterScrapeStatus = "complete"
    }
    if (this.onboarding.linkedinUrl) {
      logger.info("Starting LinkedIn profile scraping with url", this.onboarding.linkedinUrl)
      this.startLinkedinProfileJob()
      // this.startLinkedinTimelineJob()
    } else {
      this.linkedinScrapeStatus = "complete"
      this.linkedinTimelineScrapeStatus = "complete"
    }

    // Start website scraping if URLs provided
    if (
      this.onboarding.websites &&
      Array.isArray(this.onboarding.websites) &&
      this.onboarding.websites.length > 0
    ) {
      logger.info(
        `Starting website scraping for ${this.onboarding.websites.length} URLs`,
        this.onboarding.websites,
      )
      this.startWebsiteScrapingJob()
    } else {
      this.websiteScrapeStatus = "complete"
    }

    // if no accounts or URLs, move to next step
    if (
      !this.onboarding.mainTwitterAccount &&
      this.onboarding.otherTwitterAccounts.length === 0 &&
      !this.onboarding.linkedinUrl &&
      (!this.onboarding.websites || this.onboarding.websites.length === 0)
    ) {
      this.generateInitialCharacter()
      return
    }
  }

  async startTwitterScrapingJob() {
    this.twitterScrapeStatus = "running"
    await this.twitterScrapingFetchClient.initialize()
    const promises: Promise<any>[] = []

    // Create progress callback for main account
    const mainAccountProgressCallback = async (progress: number, error?: string) => {
      await this.updateProgress(
        "twitterScrape",
        this.onboarding.mainTwitterAccount!,
        progress,
        error,
      )
    }

    if (this.onboarding.mainTwitterAccount) {
      promises.push(
        this.twitterScrapingFetchClient
          .scrapeTwitterAccount(
            this.onboarding.mainTwitterAccount!,
            400,
            true,
            mainAccountProgressCallback,
          )
          .catch(async (error) => {
            // Mark main account as failed
            logger.error(
              `[CreationClient] Failed to scrape main account @${this.onboarding.mainTwitterAccount}:`,
              error,
            )
            await this.updateProgress(
              "twitterScrape",
              this.onboarding.mainTwitterAccount!,
              1,
              `Failed: ${error.message}`,
            )
            return null // Return null to continue with other accounts
          }),
      )
    }
    if (this.onboarding.otherTwitterAccounts.length > 0) {
      this.onboarding.otherTwitterAccounts.forEach((account) => {
        // Create progress callback for each other account
        const otherAccountProgressCallback = async (progress: number) => {
          await this.updateProgress("twitterScrape", account, progress)
        }
        promises.push(
          this.twitterScrapingFetchClient
            .scrapeTwitterAccount(account, 200, true, otherAccountProgressCallback)
            .catch(async (error) => {
              // Mark account as failed
              logger.error(`[CreationClient] Failed to scrape @${account}:`, error)
              await this.updateProgress("twitterScrape", account, 1, `Failed: ${error.message}`)
              return null // Return null to continue with other accounts
            }),
        )
      })
    }

    const results = await Promise.all(promises)

    // Filter out null results from failed accounts
    const validResults = results.filter((result) => result !== null)

    // Filter tweets using LLM to select most relevant ones
    logger.info("[CreationClient] Starting tweet filtering process")
    const filteredResults = await filterScrapedTweets(validResults)

    // Replace tweets with filtered tweets but keep all other data
    const finalResults = filteredResults.map((result) => ({
      ...result,
      tweets: result.filteredTweets,
    }))

    this.twitterScrapingResults.push(...finalResults)
    logger.info(
      `[CreationClient] Tweet filtering complete. Total tweets after filtering: ${finalResults.reduce((sum, r) => sum + r.tweets.length, 0)}`,
    )

    // Mark all Twitter accounts as complete
    if (this.onboarding.mainTwitterAccount) {
      await this.updateProgress("twitterScrape", this.onboarding.mainTwitterAccount, 1)
    }
    for (const account of this.onboarding.otherTwitterAccounts) {
      await this.updateProgress("twitterScrape", account, 1)
    }

    this.twitterScrapeStatus = "complete"
    if (
      this.linkedinScrapeStatus === "complete" &&
      this.linkedinTimelineScrapeStatus === "complete" &&
      this.websiteScrapeStatus === "complete"
    ) {
      this.maybeStartGeneration()
    } else {
      logger.info(
        "Twitter scraping complete, but other data sources are not complete, so we wait...",
      )
    }
  }

  async startLinkedinProfileJob() {
    this.linkedinScrapeStatus = "running"
    // Start with some progress to show it's working
    await this.updateProgress("linkedinScrape", this.onboarding.linkedinUrl!, 0.1)
    await startGettingLinkedinProfile(this.onboarding.linkedinUrl!, this.onboarding.id)

    // Set up smooth progress updates every 15 seconds
    // Progress goes from 0.1 to 0.45 over 5 minutes (0.45 - 0.1 = 0.35 over 300 seconds)
    // Each 15-second interval adds ~0.0175 progress
    const linkedinTimeoutMs = 5 * 60 * 1000 // 5 minutes
    const progressIntervalMs = 15 * 1000 // 15 seconds
    const startProgress = 0.1
    const maxAutoProgress = 0.45 // Leave room for actual data arrival (0.5) and completion (1.0)
    const progressIncrement =
      (maxAutoProgress - startProgress) / (linkedinTimeoutMs / progressIntervalMs)
    let currentProgress = startProgress

    this.linkedinProgressInterval = setInterval(async () => {
      if (this.linkedinProfileFinalized || this.didTimeout || this.isCleanedUp) {
        if (this.linkedinProgressInterval) {
          clearInterval(this.linkedinProgressInterval)
          this.linkedinProgressInterval = null
        }
        return
      }
      currentProgress = Math.min(currentProgress + progressIncrement, maxAutoProgress)
      await this.updateProgress("linkedinScrape", this.onboarding.linkedinUrl!, currentProgress)
    }, progressIntervalMs)

    // 5 minute timeout
    this.linkedinProfileTimeout = setTimeout(() => {
      if (this.linkedinProgressInterval) {
        clearInterval(this.linkedinProgressInterval)
        this.linkedinProgressInterval = null
      }
      this.linkedinScrapeStatus = "complete"
      this.linkedinProfileFinalized = true
      this.updateProgress("linkedinScrape", this.onboarding.linkedinUrl!, 1, "Timeout")
      if (
        this.linkedinTimelineScrapeStatus === "complete" &&
        this.twitterScrapeStatus === "complete" &&
        this.websiteScrapeStatus === "complete"
      ) {
        this.maybeStartGeneration()
      }
    }, linkedinTimeoutMs)
  }

  // async startLinkedinTimelineJob() {
  //   this.linkedinTimelineScrapeStatus = "running"
  //   // Timeline scraping runs in parallel with profile scraping
  //   await startGettingLinkedinPosts([this.onboarding.linkedinUrl!], this.onboarding.id)
  // }

  async finishLinkedinProfileJob(data: ScrapedLinkedInProfile) {
    if (this.didTimeout || this.isCleanedUp) {
      logger.info(
        `[CreationClient] Ignoring LinkedIn profile data for onboarding ${this.onboarding.id} after timeout/cleanup`,
      )
      return
    }
    try {
      if (this.linkedinProfileTimeout) clearTimeout(this.linkedinProfileTimeout)
      if (this.linkedinProgressInterval) {
        clearInterval(this.linkedinProgressInterval)
        this.linkedinProgressInterval = null
      }
      if (this.linkedinProfileFinalized) {
        logger.info(
          `[CreationClient] Late LinkedIn profile webhook ignored for onboarding ${this.onboarding.id}`,
        )
        return
      }
      if (this.linkedinScrapeStatus !== "running") return

      logger.info(
        `[CreationClient] LinkedIn profile data received for onboarding ${this.onboarding.id}`,
      )
      this.linkedinProfileData = data
      // Update progress to 50% when profile is done
      await this.updateProgress("linkedinScrape", this.onboarding.linkedinUrl!, 0.5)
    } catch (error) {
      logger.error(`[CreationClient] Error processing LinkedIn profile data:`, error)
      await this.updateProgress(
        "linkedinScrape",
        this.onboarding.linkedinUrl!,
        0.5,
        "Error processing profile data",
      )
    } finally {
      this.linkedinScrapeStatus = "complete"
      this.linkedinProfileFinalized = true
      if (
        this.linkedinTimelineScrapeStatus === "complete" &&
        this.twitterScrapeStatus === "complete" &&
        this.websiteScrapeStatus === "complete"
      ) {
        await this.updateProgress("linkedinScrape", this.onboarding.linkedinUrl!, 1)
        this.maybeStartGeneration()
      }
    }
  }

  async finishLinkedinTimelineJob(data: ScrapedLinkedInTimeline) {
    if (this.didTimeout || this.isCleanedUp) {
      logger.info(
        `[CreationClient] Ignoring LinkedIn timeline data for onboarding ${this.onboarding.id} after timeout/cleanup`,
      )
      return
    }
    try {
      logger.info(
        `[CreationClient] LinkedIn timeline data received for onboarding ${this.onboarding.id}`,
      )
      this.linkedinTimelineData = data
    } catch (error) {
      logger.error(`[CreationClient] Error processing LinkedIn timeline data:`, error)
      await this.updateProgress(
        "linkedinScrape",
        this.onboarding.linkedinUrl!,
        1,
        "Error processing timeline data",
      )
    } finally {
      this.linkedinTimelineScrapeStatus = "complete"
      if (
        this.linkedinScrapeStatus === "complete" &&
        this.twitterScrapeStatus === "complete" &&
        this.websiteScrapeStatus === "complete"
      ) {
        await this.updateProgress("linkedinScrape", this.onboarding.linkedinUrl!, 1)
        this.maybeStartGeneration()
      }
    }
  }

  async startWebsiteScrapingJob() {
    this.websiteScrapeStatus = "running"
    try {
      const urls = this.onboarding.websites || []

      // Also include LinkedIn URL if provided (for company pages)
      const allUrls = [...urls]
      if (this.onboarding.linkedinUrl && !allUrls.includes(this.onboarding.linkedinUrl)) {
        allUrls.push(this.onboarding.linkedinUrl)
      }

      logger.info(`[CreationClient] Starting to scrape ${allUrls.length} website URLs`)

      // Update progress to show scraping has started
      await this.updateProgress("websiteScrape", "websites", 0.1)

      // Scrape all URLs (with concurrency limit of 3)
      const results = await scrapeMultipleUrls(allUrls, 3)

      logger.info(
        `[CreationClient] Website scraping complete. Successfully scraped ${results.length}/${allUrls.length} URLs`,
      )

      this.websiteSummaries = results
      await this.updateProgress("websiteScrape", "websites", 1)
    } catch (error) {
      logger.error(`[CreationClient] Error during website scraping:`, error)
      await this.updateProgress("websiteScrape", "websites", 1, `Error: ${String(error)}`)
    } finally {
      this.websiteScrapeStatus = "complete"
      if (
        this.linkedinScrapeStatus === "complete" &&
        this.linkedinTimelineScrapeStatus === "complete" &&
        this.twitterScrapeStatus === "complete"
      ) {
        this.maybeStartGeneration()
      } else {
        logger.info("Website scraping complete, waiting for other data sources...")
      }
    }
  }

  private maybeStartGeneration() {
    if (this.generationStarted) {
      return
    }
    const allComplete =
      this.linkedinScrapeStatus === "complete" &&
      this.linkedinTimelineScrapeStatus === "complete" &&
      this.twitterScrapeStatus === "complete" &&
      this.websiteScrapeStatus === "complete"

    if (!allComplete) {
      return
    }

    this.generationStarted = true
    logger.info(
      `[CreationClient] All data sources complete. Starting character generation for ${this.onboarding.name}`,
    )
    this.generateInitialCharacter()
  }

  async generateInitialCharacter() {
    if (this.didTimeout) {
      return
    }
    try {
      logger.info(`[CreationClient] Starting character file generation for ${this.onboarding.name}`)

      // Prepare data for character generation
      const characterData: CharacterFileData = {
        onboarding: this.onboarding,
        twitterData:
          this.twitterScrapingResults.length > 0 ? this.twitterScrapingResults : undefined,
        linkedinProfile: this.linkedinProfileData || undefined,
        linkedinTimeline: this.linkedinTimelineData || undefined,
        websiteSummaries: this.websiteSummaries.length > 0 ? this.websiteSummaries : undefined,
      }

      // Update progress - starting character generation
      await this.updateProgress("generateCharacter", "generateCharacter", 0.1)

      logger.info(`[CreationClient] Starting 9 parallel LLM generation calls...`)
      const startTime = Date.now()

      // Use Promise.allSettled to handle individual failures gracefully
      const results = await Promise.allSettled([
        generateTopics(characterData).catch((err) => {
          logger.error(`[CreationClient] generateTopics failed:`, err)
          throw err
        }),
        generateBio(characterData).catch((err) => {
          logger.error(`[CreationClient] generateBio failed:`, err)
          throw err
        }),
        generateLore(characterData).catch((err) => {
          logger.error(`[CreationClient] generateLore failed:`, err)
          throw err
        }),
        generateKnowledge(characterData).catch((err) => {
          logger.error(`[CreationClient] generateKnowledge failed:`, err)
          throw err
        }),
        generatePostExamples(characterData).catch((err) => {
          logger.error(`[CreationClient] generatePostExamples failed:`, err)
          throw err
        }),
        generateMessageExamples(characterData).catch((err) => {
          logger.warn(
            `[CreationClient] Failed to generate message examples, using empty array:`,
            err,
          )
          return [] // Return empty array as fallback
        }),
        generateStyle(characterData).catch((err) => {
          logger.error(`[CreationClient] generateStyle failed:`, err)
          throw err
        }),
        generateAdjectives(characterData).catch((err) => {
          logger.error(`[CreationClient] generateAdjectives failed:`, err)
          throw err
        }),
        generateSystem(characterData).catch((err) => {
          logger.error(`[CreationClient] generateSystem failed:`, err)
          throw err
        }),
      ])

      const [
        topics,
        bio,
        lore,
        knowledge,
        postExamples,
        messageExamples,
        style,
        adjectives,
        system,
      ] = await Promise.all([
        generateTopics(characterData),
        generateBio(characterData),
        generateLore(characterData),
        generateKnowledge(characterData),
        generatePostExamples(characterData),
        generateMessageExamples(characterData),
        generateStyle(characterData),
        generateAdjectives(characterData),
        generateSystem(characterData),
      ])

      await this.updateProgress("generateCharacter", "generateCharacter", 1)

      // Log summary
      logger.info(`[CreationClient] Character file generation complete:`)
      logger.info(`- System: ${system ? "Generated" : "Failed"}`)
      logger.info(`- Bio: ${bio.length} statements`)
      logger.info(`- Lore: ${lore.length} statements`)
      logger.info(`- Knowledge: ${knowledge.length} areas`)
      logger.info(`- Topics: ${topics.length} topics`)
      logger.info(`- Post Examples: ${postExamples.length} posts`)
      logger.info(`- Message Examples: ${messageExamples.length} conversations`)
      logger.info(
        `- Style: all(${style.all.length}), chat(${style.chat.length}), post(${style.post.length})`,
      )
      logger.info(`- Adjectives: ${adjectives.length} adjectives`)

      // Get length constraints from onboarding data for character file
      // Note: Onboarding stores WORDS, but we need CHARACTERS (1 word ≈ 5 chars)
      logger.info(
        `[CreationClient] DEBUG - onboarding.typicalPostLength:`,
        JSON.stringify(this.onboarding.typicalPostLength),
      )
      logger.info(
        `[CreationClient] DEBUG - onboarding object keys:`,
        Object.keys(this.onboarding).join(", "),
      )

      // Convert word-based length to character-based length (1 word ≈ 5 chars)
      // Platform-specific max lengths: Twitter=280, Reddit=40000, LinkedIn=3000
      const platform = (this.onboarding.platform as string) || "twitter"
      const platformMaxLength = platform === "twitter" ? 280 : platform === "reddit" ? 40000 : 3000 // LinkedIn

      const postLengthConstraints = this.onboarding.typicalPostLength
        ? {
            min: Math.max(this.onboarding.typicalPostLength[0] * 5, 40), // At least 40 chars
            max: Math.min(this.onboarding.typicalPostLength[1] * 5, platformMaxLength), // Respect platform limits
          }
        : { min: 60, max: platformMaxLength }

      const replyLengthConstraints = this.onboarding.typicalReplyLength
        ? {
            min: Math.max(this.onboarding.typicalReplyLength[0] * 5, 40), // At least 40 chars
            max: Math.min(this.onboarding.typicalReplyLength[1] * 5, platformMaxLength), // Respect platform limits
          }
        : { min: 60, max: platformMaxLength }

      // Safety check: ensure min <= max (should never happen now, but defensive)
      if (postLengthConstraints.min > postLengthConstraints.max) {
        logger.warn(
          `[CreationClient] Post length constraints had min > max (${postLengthConstraints.min} > ${postLengthConstraints.max}). Using defaults.`,
        )
        postLengthConstraints.min = 60
        postLengthConstraints.max = platformMaxLength
      }
      if (replyLengthConstraints.min > replyLengthConstraints.max) {
        logger.warn(
          `[CreationClient] Reply length constraints had min > max (${replyLengthConstraints.min} > ${replyLengthConstraints.max}). Using defaults.`,
        )
        replyLengthConstraints.min = 60
        replyLengthConstraints.max = platformMaxLength
      }

      logger.info(
        `[CreationClient] Post length constraints: ${postLengthConstraints.min}-${postLengthConstraints.max} characters (from ${this.onboarding.typicalPostLength?.[0] || "default"}-${this.onboarding.typicalPostLength?.[1] || "default"} words)`,
      )

      let characterFile: CharacterFile = {
        system,
        bio,
        lore,
        knowledge,
        messageExamples,
        postExamples,
        topics,
        style,
        adjectives,
        postLengthConstraints,
        replyLengthConstraints,
      }

      logger.info(
        `[CreationClient] Initial character file assembled, starting validation and optimization`,
      )

      // Step 1: Ensure character file has all necessary content based on available data
      await this.updateProgress("generateCharacter", "ensurePersona", 0.1)
      characterFile = await ensureCharacterFile(characterFile, characterData)
      logger.info(`[CreationClient] Character file validation completed`)
      await this.updateProgress("generateCharacter", "ensurePersona", 1)

      // Step 2: Remove redundancies across different properties
      await this.updateProgress("generateCharacter", "removeRedundancies", 0.1)
      characterFile = await removeRedundancy(characterFile)
      logger.info(`[CreationClient] Redundancy removal completed`)
      await this.updateProgress("generateCharacter", "removeRedundancies", 1)

      // Step 3: Final validation to ensure we still have sufficient content
      const finalValidation = this.validateCharacterFileCompleteness(characterFile)
      if (!finalValidation.isComplete) {
        logger.warn(
          `[CreationClient] Character file missing required content: ${finalValidation.missingProperties.join(", ")}`,
        )
        // Try to regenerate missing properties
        for (const missingProp of finalValidation.missingProperties) {
          await this.regenerateMissingProperty(characterFile, missingProp, characterData)
        }
      }

      // Step 4: Run character refinement for Twitter agents with sufficient data
      logger.info(`[CreationClient] Checking if refinement should run:`)
      logger.info(`- Twitter scraping results: ${this.twitterScrapingResults.length}`)
      logger.info(`- Main Twitter account: ${this.onboarding.mainTwitterAccount}`)
      logger.info(`- Platform: ${this.onboarding.platform}`)

      const isTwitterAgent =
        this.twitterScrapingResults.length > 0 &&
        this.onboarding.mainTwitterAccount &&
        this.onboarding.platform === "twitter"
      if (isTwitterAgent) {
        logger.info(
          `[CreationClient] Starting character refinement for Twitter agent ${this.onboarding.name}`,
        )

        const refinement = new CharacterRefinement(characterData)

        if (refinement.shouldRunRefinement()) {
          // Check if refinementLoop section exists in progress object
          const hasRefinementLoop = this.progressObject.some(
            (section) => section.name === "refinementLoop",
          )

          if (!hasRefinementLoop) {
            logger.warn(
              "[CreationClient] refinementLoop section not found in progress object, adding it now",
            )
            // Add the refinementLoop section if it doesn't exist
            this.progressObject.push({
              label: "Train Persona",
              name: "refinementLoop",
              data: [
                { label: "Create Simulation Environment", name: "firstIteration", progress: 0 },
                { label: "Validate Environment", name: "secondIteration", progress: 0 },
                { label: "Create Actions", name: "thirdIteration", progress: 0 },
                { label: "Evaluate Actions", name: "fourthIteration", progress: 0 },
                { label: "Refine Persona", name: "fifthIteration", progress: 0 },
                { label: "Clean Up", name: "sixthIteration", progress: 0 },
              ],
            })
          }

          try {
            if (this.didTimeout) {
              return
            }

            // Start initial progress for refinement
            await this.updateProgress("refinementLoop", "firstIteration", 0.1, undefined, true)

            const refinementResult = await refinement.refineCharacter(
              characterFile,
              this.progressObject,
            )

            // Mark all refinement steps as complete (force updates)
            await this.updateProgress("refinementLoop", "firstIteration", 1, undefined, true)
            await this.updateProgress("refinementLoop", "secondIteration", 1, undefined, true)
            await this.updateProgress("refinementLoop", "thirdIteration", 1, undefined, true)
            await this.updateProgress("refinementLoop", "fourthIteration", 1, undefined, true)
            await this.updateProgress("refinementLoop", "fifthIteration", 1, undefined, true)
            await this.updateProgress("refinementLoop", "sixthIteration", 1, undefined, true)
            await this.updateProgress("refinementLoop", "seventhIteration", 1, undefined, true)

            if (refinementResult.refinedCharacterFile) {
              logger.info(
                `[CreationClient] Character refinement complete. Final accuracy: ${(refinementResult.finalAccuracy * 100).toFixed(1)}%`,
              )
              logger.info(
                `[CreationClient] Used character file from iteration ${refinementResult.bestIteration} of ${refinementResult.totalIterations}`,
              )

              // Use the refined character file
              characterFile = refinementResult.refinedCharacterFile
            }
          } catch (error) {
            logger.error(`[CreationClient] Character refinement failed:`, error)
            // Continue with the original character file
          }
        } else {
          logger.info(`[CreationClient] Skipping character refinement - insufficient Twitter data`)
        }
      }

      // Process onboarding documents BEFORE saving the character to prevent race conditions
      logger.info(`[CreationClient] Processing onboarding documents for memory creation`)
      try {
        await this.processOnboardingDocuments(characterFile.topics)
      } catch (error) {
        logger.error(`[CreationClient] Error processing onboarding documents:`, error)
        // Don't fail the entire generation if document processing fails
        // Continue with character creation
      }

      logger.info(
        `[CreationClient] DEBUG - About to insert character with postLengthConstraints:`,
        JSON.stringify(characterFile.postLengthConstraints),
      )
      logger.info(
        `[CreationClient] DEBUG - characterFile.postLengthConstraints type:`,
        typeof characterFile.postLengthConstraints,
      )
      logger.info(
        `[CreationClient] DEBUG - characterFile.postLengthConstraints value:`,
        characterFile.postLengthConstraints,
      )

      const [characterRow] = await db
        .insert(charactersTable)
        .values({
          system: characterFile.system,
          bio: characterFile.bio,
          lore: characterFile.lore,
          knowledge: characterFile.knowledge,
          name: this.onboarding.name,
          style: characterFile.style,
          messageExamples: characterFile.messageExamples,
          postExamples: characterFile.postExamples,
          topics: characterFile.topics,
          adjectives: characterFile.adjectives,
          userId: this.onboarding.userId,
          agentId: this.onboarding.agentId,
          postLengthConstraints: characterFile.postLengthConstraints,
          replyLengthConstraints: characterFile.replyLengthConstraints,
          createdAt: new Date(),
        })
        .returning({ id: charactersTable.id })

      logger.info(`[CreationClient] DEBUG - Character inserted with ID: ${characterRow.id}`)

      if (!characterRow) {
        throw new Error("Failed to save character to database")
      }

      await db
        .update(onboardingTable)
        .set({
          characterId: characterRow.id,
        })
        .where(eq(onboardingTable.id, this.onboarding.id))

      await db
        .update(agentsTable)
        .set({
          characterId: characterRow.id,
        })
        .where(eq(agentsTable.id, this.onboarding.agentId!))

      this.onboarding.characterId = characterRow.id

      // Generate initial posts for user feedback
      await this.generateInitialPosts(characterFile)

      // Generate Reddit-specific settings if this is a Reddit agent
      if ((this.onboarding.platform as string) === "reddit") {
        await this.generateRedditSettings(characterFile)
      }

      logger.info(`[CreationClient] Character file generation complete for ${this.onboarding.name}`)

      // Ensure all progress items are marked as complete
      await this.markAllProgressComplete()

      // Mark generation as completed
      await db
        .update(onboardingTable)
        .set({
          generationStatus: "completed",
          generationStepData: this.progressObject,
          generationCompletedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(onboardingTable.id, this.onboarding.id))

      if (this.overallTimeout) clearTimeout(this.overallTimeout)
      // Send email notification if user requested it
      // Fetch the current value from database in case it was updated during generation
      const currentOnboarding = await db.query.onboardingTable.findFirst({
        where: eq(onboardingTable.id, this.onboarding.id),
      })

      logger.info(
        `[CreationClient] Checking if should send completion email: notifyUserOnComplete = ${currentOnboarding?.notifyUserOnComplete}`,
      )
      if (currentOnboarding?.notifyUserOnComplete) {
        try {
          logger.info(`[CreationClient] Sending completion email to user ${this.onboarding.userId}`)

          // Call the express API to send the email
          const response = await fetch(
            `${process.env.EXPRESS_API_URL}/character/send-completion-email`,
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "X-Express-Secret": process.env.EXPRESS_SECRET || "",
              },
              body: JSON.stringify({
                userId: this.onboarding.userId,
                agentId: this.onboarding.agentId,
                onboardingId: this.onboarding.id,
              }),
            },
          )

          if (!response.ok) {
            logger.error(
              `[CreationClient] Failed to send completion email: ${response.status} ${response.statusText}`,
            )
          } else {
            logger.info(`[CreationClient] Completion email sent successfully`)
          }
        } catch (error) {
          logger.error(`[CreationClient] Error sending completion email:`, error)
          // Don't throw - email failure shouldn't fail the generation
        }
      }

      this.cleanupResources("completed")
      return characterFile
    } catch (error) {
      if (error instanceof GenerationError) {
        logger.error(`[CreationClient] Failed to generate character file: ${error.message}`)
        if (error.message.includes("topics")) {
          throw new InsufficientDataError(
            "Insufficient data to generate topics. User needs to provide more information.",
          )
        }
      }
      logger.error(`[CreationClient] Error generating character file:`, error)

      // Mark generation as failed
      await db
        .update(onboardingTable)
        .set({
          generationStatus: "failed",
          updatedAt: new Date(),
        })
        .where(eq(onboardingTable.id, this.onboarding.id))
      this.cleanupResources("failed")
      throw error
    }
  }

  // Helper function to validate character file completeness
  private validateCharacterFileCompleteness(characterFile: CharacterFile): {
    isComplete: boolean
    missingProperties: string[]
  } {
    if (this.didTimeout) {
      return {
        isComplete: false,
        missingProperties: [],
      }
    }
    const missingProperties: string[] = []

    // Check minimum requirements for each property
    if (!characterFile.system || characterFile.system.trim().length === 0) {
      missingProperties.push("system")
    }
    if (!characterFile.bio || characterFile.bio.length < 2) {
      missingProperties.push("bio")
    }
    if (!characterFile.lore || characterFile.lore.length < 3) {
      missingProperties.push("lore")
    }
    if (!characterFile.knowledge || characterFile.knowledge.length < 3) {
      missingProperties.push("knowledge")
    }
    if (!characterFile.topics || characterFile.topics.length < 5) {
      missingProperties.push("topics")
    }
    if (!characterFile.postExamples || characterFile.postExamples.length < 5) {
      missingProperties.push("postExamples")
    }
    if (!characterFile.messageExamples || characterFile.messageExamples.length < 3) {
      missingProperties.push("messageExamples")
    }
    if (!characterFile.adjectives || characterFile.adjectives.length < 5) {
      missingProperties.push("adjectives")
    }
    if (
      !characterFile.style ||
      characterFile.style.all.length < 2 ||
      characterFile.style.chat.length < 2 ||
      characterFile.style.post.length < 2
    ) {
      missingProperties.push("style")
    }

    return {
      isComplete: missingProperties.length === 0,
      missingProperties,
    }
  }

  // Helper function to regenerate a missing property
  private async regenerateMissingProperty(
    characterFile: CharacterFile,
    property: string,
    data: CharacterFileData,
  ): Promise<void> {
    if (this.didTimeout) {
      return
    }

    try {
      switch (property) {
        case "system":
          characterFile.system = await generateSystem(data)
          break
        case "bio":
          const newBio = await generateBio(data)
          characterFile.bio = [...characterFile.bio, ...newBio].slice(0, 5)
          break
        case "lore":
          const newLore = await generateLore(data)
          characterFile.lore = [...characterFile.lore, ...newLore].slice(0, 8)
          break
        case "knowledge":
          const newKnowledge = await generateKnowledge(data)
          characterFile.knowledge = [...characterFile.knowledge, ...newKnowledge].slice(0, 12)
          break
        case "topics":
          const newTopics = await generateTopics(data)
          characterFile.topics = [...characterFile.topics, ...newTopics].slice(0, 30)
          break
        case "postExamples":
          const newPosts = await generatePostExamples(data)
          characterFile.postExamples = [...characterFile.postExamples, ...newPosts].slice(0, 15)
          break
        case "messageExamples":
          const newMessages = await generateMessageExamples(data)
          characterFile.messageExamples = [...characterFile.messageExamples, ...newMessages].slice(
            0,
            10,
          )
          break
        case "adjectives":
          const newAdjectives = await generateAdjectives(data)
          characterFile.adjectives = [...characterFile.adjectives, ...newAdjectives].slice(0, 15)
          break
        case "style":
          const newStyle = await generateStyle(data)
          characterFile.style = {
            all: [...characterFile.style.all, ...newStyle.all].slice(0, 5),
            chat: [...characterFile.style.chat, ...newStyle.chat].slice(0, 5),
            post: [...characterFile.style.post, ...newStyle.post].slice(0, 5),
          }
          break
      }
    } catch (error) {
      logger.error(`[CreationClient] Failed to regenerate ${property}:`, error)
    }
  }
  // Generate initial posts for user feedback
  private async generateInitialPosts(characterFile: CharacterFile): Promise<void> {
    if (this.didTimeout) {
      return
    }
    try {
      if (!this.onboarding.agentId) {
        logger.warn("[CreationClient] No agent ID available, skipping initial post generation")
        return
      }

      // Update progress for post generation
      await this.updateProgress("createExamplePosts", "createExamplePosts", 0.1)

      const postGenerationService = new CreationPostGenerationService()
      const platform =
        (this.onboarding.platform as "twitter" | "linkedin" | "reddit" | undefined) || "twitter"
      // Reddit and Twitter get 12 example posts, LinkedIn gets 3
      const postCount = platform === "linkedin" ? 3 : 12

      logger.info(
        `[CreationClient] Generating ${postCount} initial ${platform} posts for user feedback`,
      )

      // Progress callback to update progress in real-time as posts are generated
      const updatePostProgress = async (progress: number) => {
        try {
          // Map progress (0-1) to 0.1-0.9 range for the step
          const mappedProgress = 0.1 + progress * 0.8
          await this.updateProgress("createExamplePosts", "createExamplePosts", mappedProgress)
        } catch (error) {
          // Don't let progress update errors stop generation
          logger.error("[CreationClient] Failed to update post generation progress:", error)
        }
      }

      const posts = await postGenerationService.generatePosts(
        characterFile,
        this.onboarding.agentId,
        postCount,
        platform,
        updatePostProgress, // Pass progress callback for real-time updates
      )

      // Update progress to 90% after generation completes
      await this.updateProgress("createExamplePosts", "createExamplePosts", 0.9)

      // Save posts to display table
      if (posts.length > 0 && this.onboarding.characterId) {
        await db.insert(postFeedbackDisplayTable).values(
          posts.map((post) => ({
            ...post,
            userId: this.onboarding.userId!,
            agentId: this.onboarding.agentId!,
            characterId: this.onboarding.characterId!,
            type: "post" as const,
          })),
        )
        logger.info(`[CreationClient] Saved ${posts.length} posts to feedback display table`)
      }

      // Update the timestamp but keep status as "running" during initial generation
      await db
        .update(onboardingTable)
        .set({
          updatedAt: new Date(),
        })
        .where(eq(onboardingTable.id, this.onboarding.id))

      // Mark post generation as complete (force update to ensure it saves)
      await this.updateProgress("createExamplePosts", "createExamplePosts", 1, undefined, true)
    } catch (error) {
      logger.error("[CreationClient] Failed to generate initial posts:", error)
      // Don't throw - post generation failure shouldn't fail the entire character creation
    }
  }

  // Generate Reddit-specific settings (target subreddits)
  private async generateRedditSettings(characterFile: CharacterFile): Promise<void> {
    if (this.didTimeout) {
      return
    }
    try {
      logger.info("[CreationClient] Generating Reddit target subreddits based on persona")

      const bioText = Array.isArray(characterFile.bio)
        ? characterFile.bio.join(" ")
        : characterFile.bio || ""
      const topicsText = characterFile.topics?.join(", ") || ""
      const knowledgeText = characterFile.knowledge?.join(", ") || ""
      const background = this.onboarding.background || ""
      const industry = this.onboarding.industry || ""
      const shortDescription = this.onboarding.shortDescription || ""

      const prompt = `You are helping select the best target subreddits for a Reddit agent based on their persona and expertise.

<agent_persona>
Name: ${this.onboarding.name}
Industry: ${industry}
Background: ${background}
Description: ${shortDescription}
Bio: ${bioText}
Topics of Interest: ${topicsText}
Knowledge Areas: ${knowledgeText}
</agent_persona>

Based on this persona, suggest 5-8 highly relevant subreddits where this agent would:
1. Have genuine expertise to contribute
2. Find an engaged audience
3. Fit naturally into the community

CRITICAL RULES:
- Choose active, established subreddits (avoid niche or dead communities)
- Mix broader communities (100k+ members) with specialized ones (10k-100k members)
- Ensure subreddits match the agent's knowledge and voice
- Avoid controversial or polarizing communities
- Return subreddit names WITHOUT the "r/" prefix

Return ONLY the subreddit names as a JSON array.`

      const subredditSchema = z.object({
        subreddits: z.array(z.string()).min(5).max(8),
      })

      const response = await callLLM<z.infer<typeof subredditSchema>>(prompt, {
        apiKey: process.env.ANTHROPIC_API_KEY!,
        provider: "anthropic",
        modelSize: "medium",
        maxTokens: 500,
        temperature: 0.7,
        zodSchema: subredditSchema,
      })

      if (!response || !response.subreddits || response.subreddits.length === 0) {
        logger.warn("[CreationClient] LLM failed to generate subreddits, using defaults")
        return
      }

      // Update onboarding with generated subreddits
      let existingInfo: Record<string, unknown> = {}
      if (this.onboarding.additionalReferencesInfo) {
        try {
          existingInfo = JSON.parse(this.onboarding.additionalReferencesInfo)
        } catch {
          logger.warn("[CreationClient] additionalReferencesInfo is not valid JSON, starting fresh")
        }
      }

      const updatedInfo = {
        ...existingInfo,
        targetSubreddits: response.subreddits,
        engagementLevel: existingInfo.engagementLevel || "medium",
        avoidNSFW: existingInfo.avoidNSFW ?? true,
        preferredSort: "hot",
      }

      await db
        .update(onboardingTable)
        .set({
          additionalReferencesInfo: JSON.stringify(updatedInfo),
          updatedAt: new Date(),
        })
        .where(eq(onboardingTable.id, this.onboarding.id))

      logger.info("[CreationClient] Generated and saved Reddit target subreddits", {
        subreddits: response.subreddits,
      })
    } catch (error) {
      logger.error("[CreationClient] Failed to generate Reddit settings:", error)
      // Don't throw - Reddit settings failure shouldn't fail the entire character creation
    }
  }

  // Document Processing Methods
  private readonly documentChunkingSchema = z.object({
    chunks: z.array(
      z.object({
        content: z.string().describe("The text content of this chunk (500-800 characters)"),
        importance: z
          .enum(["high", "medium", "low"])
          .describe("Importance level based on relevance and value"),
        topics: z.array(z.string()).describe("Topics this chunk relates to"),
        chunkType: z
          .enum(["key_insight", "context", "detail"])
          .describe("Type of information in this chunk"),
        summary: z.string().describe("Brief 1-sentence summary of this chunk's main point"),
      }),
    ),
  })

  /**
   * Process uploaded documents from onboarding and create memory chunks
   */
  private async processOnboardingDocuments(characterTopics: string[]): Promise<void> {
    if (!this.onboarding.referenceFiles || this.onboarding.referenceFiles.length === 0) {
      logger.info(
        `[CreationClient] No reference files to process for onboarding ${this.onboarding.id}`,
      )
      return
    }

    // Validate that the agent exists before processing documents
    if (!this.onboarding.agentId) {
      logger.error(`[CreationClient] No agent ID available for onboarding ${this.onboarding.id}`)
      return
    }

    const agent = await db.query.agentsTable.findFirst({
      where: eq(agentsTable.id, this.onboarding.agentId),
    })

    if (!agent) {
      logger.error(
        `[CreationClient] Agent ${this.onboarding.agentId} not found, skipping document processing`,
      )
      return
    }

    // Filter for documents only (not images)
    const documentFiles = this.onboarding.referenceFiles.filter(
      (file: BusinessFile) => !file.isImage,
    )

    if (documentFiles.length === 0) {
      logger.info(
        `[CreationClient] No document files to process for onboarding ${this.onboarding.id}`,
      )
      return
    }

    logger.info(
      `[CreationClient] Processing ${documentFiles.length} document files for memory creation`,
    )

    // Process documents with limited concurrency to avoid overwhelming Supabase
    const concurrencyLimit = 2
    const results: Array<{ file: BusinessFile; success: boolean; error?: string }> = []

    for (let i = 0; i < documentFiles.length; i += concurrencyLimit) {
      const batch = documentFiles.slice(i, i + concurrencyLimit)
      const batchPromises = batch.map(async (file) => {
        try {
          await this.processSingleDocument(file, characterTopics)
          return { file, success: true }
        } catch (error) {
          logger.error(`[CreationClient] Error processing document ${file.name}:`, error)
          return {
            file,
            success: false,
            error: error instanceof Error ? error.message : "Unknown error",
          }
        }
      })

      const batchResults = await Promise.all(batchPromises)
      results.push(...batchResults)
    }

    const successCount = results.filter((r) => r.success).length
    const failureCount = results.length - successCount

    logger.info(
      `[CreationClient] Document processing complete: ${successCount} successful, ${failureCount} failed`,
    )

    // Update document status to "AI Analyzed" for successfully processed documents
    if (successCount > 0) {
      try {
        const successfulFiles = results.filter((r) => r.success).map((r) => r.file)

        for (const file of successfulFiles) {
          // Find the document in the database by matching file path
          const document = await db.query.documentUploadsTable.findFirst({
            where: and(
              eq(documentUploadsTable.agentId, this.onboarding.agentId!),
              eq(documentUploadsTable.name, file.name),
            ),
          })

          if (document) {
            await db
              .update(documentUploadsTable)
              .set({
                updated_at: new Date(),
              })
              .where(eq(documentUploadsTable.id, document.id))

            logger.debug(`[CreationClient] Updated document "${file.name}" status to "AI Analyzed"`)
          }
        }

        logger.info(
          `[CreationClient] Updated ${successfulFiles.length} documents to "AI Analyzed" status`,
        )
      } catch (statusUpdateError) {
        logger.error(`[CreationClient] Error updating document statuses:`, statusUpdateError)
        // Don't fail the entire process if status updates fail
      }
    }

    if (failureCount > 0) {
      const failedFiles = results.filter((r) => !r.success).map((r) => r.file.name)
      logger.warn(`[CreationClient] Failed to process documents: ${failedFiles.join(", ")}`)
    }
  }

  /**
   * Process a single document file from onboarding
   */
  private async processSingleDocument(
    file: BusinessFile,
    characterTopics: string[],
  ): Promise<void> {
    try {
      logger.info(`[CreationClient] Processing document: ${file.name}`)

      // 1. Download the document content from Supabase
      const documentContent = await this.downloadDocumentContent(file.path)
      if (!documentContent || documentContent.trim().length === 0) {
        logger.warn(`[CreationClient] Document ${file.name} is empty or could not be read`)
        return
      }

      // 2. Generate semantic chunks using AI
      const chunks = await this.createSemanticChunks(documentContent, file.name, characterTopics)

      if (!chunks || chunks.length === 0) {
        logger.warn(`[CreationClient] No chunks generated for document ${file.name}`)
        return
      }

      // 3. Store each chunk as a knowledge memory
      let memoriesCreated = 0
      for (const chunk of chunks) {
        const success = await this.storeDocumentMemory({
          agentId: this.onboarding.agentId!,
          content: chunk.content,
          summary: chunk.summary,
          topics: chunk.topics,
          importance: chunk.importance,
          chunkType: chunk.chunkType,
          documentName: file.name,
        })

        if (success) {
          memoriesCreated++
        }
      }

      logger.info(
        `[CreationClient] Created ${memoriesCreated}/${chunks.length} memories for document ${file.name}`,
      )
    } catch (error) {
      logger.error(`[CreationClient] Error processing document ${file.name}:`, error)
      // Re-throw to be handled by the calling function
      throw error
    }
  }

  /**
   * Download document content from Supabase storage
   */
  private async downloadDocumentContent(filePath: string): Promise<string | null> {
    try {
      const supabase = getSupabase()

      // Download the file from the onboarding-research-files bucket
      const { data, error } = await supabase.storage
        .from("onboarding-research-files")
        .download(filePath)

      if (error || !data) {
        logger.error(`[CreationClient] Error downloading file ${filePath}:`, error)
        return null
      }

      // Convert blob to text
      const text = await data.text()
      return text
    } catch (error) {
      logger.error(`[CreationClient] Error reading document content for ${filePath}:`, error)
      return null
    }
  }

  /**
   * Create semantic chunks from document content using AI
   */
  private async createSemanticChunks(
    content: string,
    documentName: string,
    characterTopics: string[],
  ): Promise<Array<{
    content: string
    importance: "high" | "medium" | "low"
    topics: string[]
    chunkType: "key_insight" | "context" | "detail"
    summary: string
  }> | null> {
    try {
      const maxChunks = Math.min(8, Math.max(3, Math.floor(content.length / 1000)))

      const prompt = `Break this document into ${maxChunks} meaningful chunks for an AI agent's knowledge base.

Document: "${documentName}"
Agent Topics: ${characterTopics.join(", ")}

Content (first 3000 chars):
${content.substring(0, 3000)}

Create chunks that are:
- 400-700 characters each
- Self-contained and meaningful
- Focus on key insights and facts
- Assign importance: high/medium/low
- Assign type: key_insight/context/detail
- Match topics when possible: ${characterTopics.slice(0, 5).join(", ")}

Make each chunk useful for informing responses about these topics.`

      logger.info(`[CreationClient] Sending chunking request to LLM for "${documentName}"`)

      const response = await callLLM<z.infer<typeof this.documentChunkingSchema>>(prompt, {
        apiKey: process.env.ANTHROPIC_API_KEY!,
        provider: "anthropic",
        maxTokens: 2500,
        maxTimeout: 30000,
        zodSchema: this.documentChunkingSchema,
        temperature: 0.5,
      })

      if (!response || !response.chunks) {
        throw new Error("No chunks returned from LLM")
      }

      logger.info(
        `[CreationClient] Generated ${response.chunks.length} semantic chunks for "${documentName}"`,
      )
      return response.chunks
    } catch (error) {
      logger.error(`[CreationClient] Error generating semantic chunks for ${documentName}:`, error)
      return null
    }
  }

  /**
   * Store a document memory chunk directly in the database
   */
  private async storeDocumentMemory(options: {
    agentId: string
    content: string
    summary: string
    topics: string[]
    importance: string
    chunkType: string
    documentName: string
  }): Promise<boolean> {
    try {
      // Check for existing memory with the same content to prevent duplicates
      const existingMemory = await db.query.memoriesTable.findFirst({
        where: and(
          eq(memoriesTable.agentId, options.agentId),
          eq(memoriesTable.content, options.content),
          eq(memoriesTable.action, "knowledge"),
          eq(memoriesTable.platform, "document"),
        ),
      })

      if (existingMemory) {
        logger.debug(
          `[CreationClient] Memory already exists for content: ${options.content.substring(0, 100)}...`,
        )
        return true // Consider it successful since the memory already exists
      }

      const memoryId = crypto.randomUUID()

      logger.debug(`[CreationClient] Storing memory chunk: ${options.content.substring(0, 100)}...`)

      // Store the memory with proper tags for retrieval
      await db.insert(memoriesTable).values({
        id: memoryId,
        agentId: options.agentId,
        action: "knowledge",
        content: options.content,
        platform: "document",
        embedding: null, // Will be generated by sigma-engine memory system
        status: "approved", // Document knowledge is pre-approved
        platformId: null,
        targetUserId: null,
        tags: [
          "document",
          "knowledge",
          `importance:${options.importance}`,
          `chunk_type:${options.chunkType}`,
          `source:${options.documentName.toLowerCase().replace(/\s+/g, "_")}`,
          ...options.topics.map((topic) => `topic:${topic.toLowerCase()}`),
        ],
        createdAt: new Date(),
        feedback: null,
        executedAt: null,
      })

      logger.debug(`[CreationClient] Successfully stored memory ${memoryId}`)
      return true
    } catch (error) {
      logger.error(`[CreationClient] Error storing document memory:`, error)
      return false
    }
  }

  // Helper method to mark all progress items as complete
  private async markAllProgressComplete(): Promise<void> {
    try {
      // Update all progress items to 100%
      this.progressObject = this.progressObject.map((section) => ({
        ...section,
        data: section.data.map((item) => ({
          ...item,
          progress: 1,
          // Remove any errors since everything completed successfully
          error: undefined,
        })),
      }))

      logger.info("[CreationClient] Marked all progress items as complete")
    } catch (error) {
      logger.error("[CreationClient] Failed to mark progress as complete:", error)
    }
  }
}
