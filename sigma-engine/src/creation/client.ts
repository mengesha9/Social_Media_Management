import {
  InferSelectModel,
  onboardingTable,
  db,
  eq,
  MessageExample,
  charactersTable,
  ProgressData,
  agentsTable,
  postFeedbackDisplayTable,
} from "@squib/db"
import { ScrapeResult, TwitterScrapingFetchClient } from "./twitter-fetch"
import { startGettingLinkedinProfile } from "../platforms/linkedin/utils"
import logger from "@squib/logger"
import { ScrapedLinkedInProfile, ScrapedLinkedInTimeline } from "../platforms/linkedin/types"
import generateTopics from "./generateProperties/topic"
import generateBio from "./generateProperties/bio"
import generateLore from "./generateProperties/lore"
import generateKnowledge from "./generateProperties/knowledge"
import generatePostExamples from "./generateProperties/postExamples"
import generateMessageExamples from "./generateProperties/messageExamples"
import generateStyle from "./generateProperties/style"
import generateAdjectives from "./generateProperties/adjectives"
import generateSystem from "./generateProperties/system"
import removeRedundancy from "./validation/removeRedundancy"
import ensureCharacterFile from "./validation/ensureCharacterFile"
import { CharacterRefinement } from "./refinement"
import { filterScrapedTweets, FilteredScrapeResult } from "./tweet-filter"
import { CreationPostGenerationService } from "./CreationPostGenerationService"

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
}

export type CharacterFileData = {
  onboarding: InferSelectModel<typeof onboardingTable>
  twitterData?: ScrapeResult[]
  linkedinProfile?: ScrapedLinkedInProfile
  linkedinTimeline?: ScrapedLinkedInTimeline
}

export class GenerationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "GenerationError"
  }
}

export class InsufficientDataError extends Error {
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
  private twitterScrapingFetchClient: TwitterScrapingFetchClient
  private linkedinProfileData: ScrapedLinkedInProfile | null = null
  private linkedinTimelineData: ScrapedLinkedInTimeline | null = null

  private twitterScrapingResults: ScrapeResult[] = []
  private lastProgressUpdate: number = 0
  private progressUpdateInterval: number = 5000 // 5 seconds minimum between updates

  private progressObject: ProgressData = []

  constructor(onboarding: InferSelectModel<typeof onboardingTable>) {
    this.onboarding = onboarding
    this.twitterScrapingFetchClient = new TwitterScrapingFetchClient()
    this.linkedinScrapeStatus = "pending"
    this.twitterScrapeStatus = "pending"
    this.linkedinTimelineScrapeStatus = "complete"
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
            throw error // Re-throw for main account as it's critical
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
      this.linkedinTimelineScrapeStatus === "complete"
    ) {
      this.generateInitialCharacter()
    } else {
      logger.info("Twitter scraping complete, but LinkedIn scraping is not complete, so we wait...")
    }
  }

  async startLinkedinProfileJob() {
    this.linkedinScrapeStatus = "running"
    // Start with some progress to show it's working
    await this.updateProgress("linkedinScrape", this.onboarding.linkedinUrl!, 0.1)
    await startGettingLinkedinProfile(this.onboarding.linkedinUrl!, this.onboarding.id)
  }

  // async startLinkedinTimelineJob() {
  //   this.linkedinTimelineScrapeStatus = "running"
  //   // Timeline scraping runs in parallel with profile scraping
  //   await startGettingLinkedinPosts([this.onboarding.linkedinUrl!], this.onboarding.id)
  // }

  async finishLinkedinProfileJob(data: ScrapedLinkedInProfile) {
    try {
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
      if (
        this.linkedinTimelineScrapeStatus === "complete" &&
        this.twitterScrapeStatus === "complete"
      ) {
        await this.updateProgress("linkedinScrape", this.onboarding.linkedinUrl!, 1)
        this.generateInitialCharacter()
      }
    }
  }

  async finishLinkedinTimelineJob(data: ScrapedLinkedInTimeline) {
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
      if (this.linkedinScrapeStatus === "complete" && this.twitterScrapeStatus === "complete") {
        await this.updateProgress("linkedinScrape", this.onboarding.linkedinUrl!, 1)
        this.generateInitialCharacter()
      }
    }
  }

  async generateInitialCharacter() {
    try {
      logger.info(`[CreationClient] Starting character file generation for ${this.onboarding.name}`)

      // Prepare data for character generation
      const characterData: CharacterFileData = {
        onboarding: this.onboarding,
        twitterData:
          this.twitterScrapingResults.length > 0 ? this.twitterScrapingResults : undefined,
        linkedinProfile: this.linkedinProfileData || undefined,
        linkedinTimeline: this.linkedinTimelineData || undefined,
      }

      // Update progress - starting character generation
      await this.updateProgress("generateCharacter", "generateCharacter", 0.1)

      // Generate character file properties one by one with simulated progress
      const generationStartTime = Date.now()

      // Start progress simulation
      const progressSimulation = this.simulateCharacterGenerationProgress()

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

      // Stop progress simulation and set to complete
      progressSimulation.cancel()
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
            // Start initial progress for refinement
            await this.updateProgress("refinementLoop", "firstIteration", 0.1, undefined, true)

            // Start refinement progress simulation
            const refinementProgressSimulation = this.simulateRefinementProgress()

            const refinementResult = await refinement.refineCharacter(characterFile)

            // Stop simulation
            refinementProgressSimulation.cancel()

            // Mark all refinement steps as complete (force updates)
            await this.updateProgress("refinementLoop", "firstIteration", 1, undefined, true)
            await this.updateProgress("refinementLoop", "secondIteration", 1, undefined, true)
            await this.updateProgress("refinementLoop", "thirdIteration", 1, undefined, true)
            await this.updateProgress("refinementLoop", "fourthIteration", 1, undefined, true)
            await this.updateProgress("refinementLoop", "fifthIteration", 1, undefined, true)
            await this.updateProgress("refinementLoop", "sixthIteration", 1, undefined, true)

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
          createdAt: new Date(),
        })
        .returning({ id: charactersTable.id })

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

      throw error
    }
  }

  // Helper function to validate character file completeness
  private validateCharacterFileCompleteness(characterFile: CharacterFile): {
    isComplete: boolean
    missingProperties: string[]
  } {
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
    logger.info(`[CreationClient] Regenerating missing property: ${property}`)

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

  // Helper function to save character to database
  private async saveCharacterToDatabase(
    characterId: string,
    characterFile: CharacterFile,
  ): Promise<void> {
    try {
      await db
        .update(charactersTable)
        .set({
          system: characterFile.system,
          bio: characterFile.bio,
          lore: characterFile.lore,
          knowledge: characterFile.knowledge,
          messageExamples: characterFile.messageExamples,
          postExamples: characterFile.postExamples,
          topics: characterFile.topics,
          style: characterFile.style,
          adjectives: characterFile.adjectives,
        })
        .where(eq(charactersTable.id, characterId))

      logger.info(`[CreationClient] Saved character ${characterId} to database`)
    } catch (error) {
      logger.error(`[CreationClient] Failed to save character to database:`, error)
      throw error
    }
  }

  // Generate initial posts for user feedback
  private async generateInitialPosts(characterFile: CharacterFile): Promise<void> {
    try {
      if (!this.onboarding.agentId) {
        logger.warn("[CreationClient] No agent ID available, skipping initial post generation")
        return
      }

      // Update progress for post generation
      await this.updateProgress("createExamplePosts", "createExamplePosts", 0.1)

      const postGenerationService = new CreationPostGenerationService()
      const platform = this.onboarding.platform || "twitter"
      const postCount = platform === "twitter" ? 12 : 3

      logger.info(
        `[CreationClient] Generating ${postCount} initial ${platform} posts for user feedback`,
      )

      const posts = await postGenerationService.generatePosts(
        characterFile,
        this.onboarding.agentId,
        postCount,
        platform,
      )

      // Update progress to 80% after generation
      await this.updateProgress("createExamplePosts", "createExamplePosts", 0.8)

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

      // Update onboarding status to indicate posts are ready for feedback
      await db
        .update(onboardingTable)
        .set({
          generationStatus: "refining",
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

  // Helper method to simulate character generation progress
  private simulateCharacterGenerationProgress(): { cancel: () => void } {
    let cancelled = false
    const totalDuration = 30000 // Estimate 30 seconds for character generation
    const updateInterval = 7000 // Update every 7 seconds

    const simulate = async () => {
      const startTime = Date.now()
      while (!cancelled) {
        const elapsed = Date.now() - startTime
        const progress = Math.min(elapsed / totalDuration, 0.9) // Cap at 90%

        await this.updateProgress("generateCharacter", "generateCharacter", progress)

        if (progress >= 0.9) break
        await new Promise((resolve) => setTimeout(resolve, updateInterval))
      }
    }

    simulate().catch((error) => {
      logger.error("[CreationClient] Error in character generation progress simulation:", error)
    })

    return {
      cancel: () => {
        cancelled = true
      },
    }
  }

  // Helper method to simulate refinement progress
  private simulateRefinementProgress(): { cancel: () => void } {
    let cancelled = false
    const steps = [
      "firstIteration",
      "secondIteration",
      "thirdIteration",
      "fourthIteration",
      "fifthIteration",
      "sixthIteration",
    ]
    const stepDuration = 15000 // 15 seconds per step
    const updateInterval = 5000 // Update every 5 seconds

    const simulate = async () => {
      for (let i = 0; i < steps.length && !cancelled; i++) {
        const step = steps[i]
        const stepStartTime = Date.now()

        // Force initial update for each step
        await this.updateProgress("refinementLoop", step, 0.1, undefined, true)

        while (!cancelled) {
          const elapsed = Date.now() - stepStartTime
          const progress = Math.min(elapsed / stepDuration, 1)

          await this.updateProgress("refinementLoop", step, progress)

          if (progress >= 1) break
          await new Promise((resolve) => setTimeout(resolve, updateInterval))
        }
      }
    }

    simulate().catch((error) => {
      logger.error("[CreationClient] Error in refinement progress simulation:", error)
    })

    return {
      cancel: () => {
        cancelled = true
      },
    }
  }
}
