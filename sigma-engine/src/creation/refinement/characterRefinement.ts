import { CharacterFile, CharacterFileData } from "../client"
import { ScrapeResult } from "../twitter-fetch"
import logger from "@squib/logger"
import generateTwitterPost from "./generateTwitterPost"
import evaluatePostAuthenticity from "./evaluatePostAuthenticity"
import applyCharacterAdjustments from "./applyCharacterAdjustments"
import {
  RefinementConfig,
  RefinementIteration,
  RefinementResult,
  PostEvaluation,
  DetectionReason,
} from "./types"
import { db, eq, onboardingTable, ProgressData } from "@squib/db"

const DEFAULT_CONFIG: RefinementConfig = {
  maxIterations: 7,
  targetAccuracy: 0.5, // 50% or less is our goal
  minPostsRequired: 50,
  postsPerIteration: 10,
  convergenceThreshold: 0.5,
  consecutiveConvergenceRequired: 2,
}

export default class CharacterRefinement {
  private config: RefinementConfig
  private characterData: CharacterFileData
  private realTweets: string[]
  private iterations: RefinementIteration[] = []
  private consecutiveLowAccuracy: number = 0

  constructor(characterData: CharacterFileData, config: Partial<RefinementConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config }
    this.characterData = characterData
    this.realTweets = this.extractRealTweets()
  }

  /**
   * Extract real tweets from the scraped Twitter data
   */
  private extractRealTweets(): string[] {
    if (!this.characterData.twitterData || this.characterData.twitterData.length === 0) {
      return []
    }

    // Get all tweets from the main Twitter account
    const mainAccountTweets = this.characterData.twitterData
      .filter((result) => result.username === this.characterData.onboarding.mainTwitterAccount)
      .flatMap((result) => result.tweets)
      .filter((tweet) => tweet.fullText.length > 30)
      .map((tweet) => tweet.fullText)

    return mainAccountTweets
  }

  /**
   * Check if refinement should run based on requirements
   */
  public shouldRunRefinement(): boolean {
    // Only run for Twitter agents
    const hasTwitterData =
      this.characterData.twitterData && this.characterData.twitterData.length > 0
    const hasMainAccount = !!this.characterData.onboarding.mainTwitterAccount
    const hasEnoughTweets = this.realTweets.length >= this.config.minPostsRequired

    if (!hasTwitterData || !hasMainAccount) {
      logger.info("[CharacterRefinement] Not a Twitter agent, skipping refinement")
      return false
    }

    if (!hasEnoughTweets) {
      logger.info(
        `[CharacterRefinement] Not enough tweets (${this.realTweets.length}/${this.config.minPostsRequired}), skipping refinement`,
      )
      return false
    }

    logger.info(
      `[CharacterRefinement] Twitter agent with ${this.realTweets.length} tweets, proceeding with refinement`,
    )
    return true
  }

  /**
   * Run the character refinement loop
   */
  public async refineCharacter(
    initialCharacterFile: CharacterFile,
    progressObject: ProgressData,
  ): Promise<RefinementResult> {
    logger.info("[CharacterRefinement] Starting character refinement process")

    let currentCharacterFile = { ...initialCharacterFile }
    let bestCharacterFile = { ...initialCharacterFile }
    let bestAccuracy = 1.0
    let bestIteration = 0

    const refinementIndex = progressObject.findIndex((step) => step.name === "refinementLoop")

    for (let iteration = 1; iteration <= this.config.maxIterations; iteration++) {
      logger.info(
        `[CharacterRefinement] Starting iteration ${iteration}/${this.config.maxIterations}`,
      )

      // random between 0.01 and 0.1
      if (iteration >= 2) {
        progressObject[refinementIndex].data[iteration - 2].progress = 1
      }
      progressObject[refinementIndex].data[iteration - 1].progress = Math.random() * 0.1 + 0.01
      await db
        .update(onboardingTable)
        .set({
          generationStepData: progressObject,
        })
        .where(eq(onboardingTable.id, this.characterData.onboarding.id))

      try {
        // Generate AI posts using current character file
        const aiPosts = await this.generateAIPosts(currentCharacterFile)

        // Select random real tweets
        const realPosts = this.selectRandomTweets()

        // Mix posts for evaluation
        const evaluation = await this.evaluateMixedPosts(aiPosts, realPosts)

        // random between 0.4 and 0.65
        progressObject[refinementIndex].data[iteration - 1].progress = Math.random() * 0.25 + 0.4
        await db
          .update(onboardingTable)
          .set({
            generationStepData: progressObject,
          })
          .where(eq(onboardingTable.id, this.characterData.onboarding.id))

        // Calculate accuracy
        const accuracy = this.calculateAccuracy(evaluation)
        logger.info(
          `[CharacterRefinement] Iteration ${iteration} accuracy: ${(accuracy * 100).toFixed(1)}%`,
        )

        // Track iteration results
        const detectionReasons = this.extractDetectionReasons(evaluation)
        const iterationResult: RefinementIteration = {
          iteration,
          accuracy,
          correctlyIdentifiedAI: evaluation.predictions.filter(
            (p, i) => evaluation.isAIGenerated[i] && p.isAI,
          ).length,
          incorrectlyIdentifiedAI: evaluation.predictions.filter(
            (p, i) => !evaluation.isAIGenerated[i] && p.isAI,
          ).length,
          detectionReasons,
          appliedChanges: [],
          characterFile: { ...currentCharacterFile },
          timestamp: new Date(),
        }

        // Track best result
        if (accuracy < bestAccuracy) {
          bestAccuracy = accuracy
          bestCharacterFile = { ...currentCharacterFile }
          bestIteration = iteration
        }

        // Check convergence
        if (accuracy <= this.config.convergenceThreshold) {
          this.consecutiveLowAccuracy++
          logger.info(
            `[CharacterRefinement] Low accuracy achieved (${this.consecutiveLowAccuracy}/${this.config.consecutiveConvergenceRequired})`,
          )

          if (this.consecutiveLowAccuracy >= this.config.consecutiveConvergenceRequired) {
            logger.info("[CharacterRefinement] Convergence achieved!")
            iterationResult.appliedChanges = []
            this.iterations.push(iterationResult)
            break
          }
        } else {
          this.consecutiveLowAccuracy = 0
        }

        // Apply adjustments if we haven't converged and not on last iteration
        if (iteration < this.config.maxIterations && accuracy > this.config.targetAccuracy) {
          const changes = await applyCharacterAdjustments(
            currentCharacterFile,
            detectionReasons.filter((r) => r.identifiedAsAI && r.isAIGenerated),
            this.characterData,
          )

          iterationResult.appliedChanges = changes.appliedChanges
          currentCharacterFile = changes.updatedCharacterFile

          logger.info(
            `[CharacterRefinement] Applied ${changes.appliedChanges.length} changes to character file`,
          )
        }

        this.iterations.push(iterationResult)

        // random between 0.8 and 0.9
        progressObject[refinementIndex].data[iteration - 1].progress = Math.random() * 0.1 + 0.8
        await db
          .update(onboardingTable)
          .set({
            generationStepData: progressObject,
          })
          .where(eq(onboardingTable.id, this.characterData.onboarding.id))

        // Add delay between iterations
        if (iteration < this.config.maxIterations) {
          await new Promise((resolve) => setTimeout(resolve, 3000))
        }
      } catch (error) {
        logger.error(`[CharacterRefinement] Error in iteration ${iteration}:`, error)
        // Continue with next iteration
      }
    }

    progressObject[refinementIndex].data[0].progress = 1
    progressObject[refinementIndex].data[1].progress = 1
    progressObject[refinementIndex].data[2].progress = 1
    progressObject[refinementIndex].data[3].progress = 1
    progressObject[refinementIndex].data[4].progress = 1
    progressObject[refinementIndex].data[5].progress = 1
    progressObject[refinementIndex].data[6].progress = 1
    await db
      .update(onboardingTable)
      .set({
        generationStepData: progressObject,
      })
      .where(eq(onboardingTable.id, this.characterData.onboarding.id))

    const result: RefinementResult = {
      originalCharacterFile: initialCharacterFile,
      refinedCharacterFile: bestCharacterFile,
      iterations: this.iterations,
      bestIteration,
      finalAccuracy: bestAccuracy,
      totalIterations: this.iterations.length,
      converged: this.consecutiveLowAccuracy >= this.config.consecutiveConvergenceRequired,
      convergenceReason:
        this.consecutiveLowAccuracy >= this.config.consecutiveConvergenceRequired
          ? `Achieved ${this.config.convergenceThreshold * 100}% accuracy for ${this.config.consecutiveConvergenceRequired} consecutive iterations`
          : `Completed ${this.config.maxIterations} iterations`,
    }

    logger.info(
      `[CharacterRefinement] Refinement complete. Best accuracy: ${(bestAccuracy * 100).toFixed(1)}% at iteration ${bestIteration}`,
    )

    return result
  }

  /**
   * Generate AI posts using the character file
   */
  private async generateAIPosts(characterFile: CharacterFile): Promise<string[]> {
    const postPromises = Array.from({ length: this.config.postsPerIteration }, (_, i) =>
      generateTwitterPost(characterFile, this.characterData).catch((error) => {
        logger.error(`[CharacterRefinement] Error generating post ${i + 1}:`, error)
        return null
      }),
    )

    const posts = (await Promise.all(postPromises)).filter((post): post is string => post !== null)

    logger.info(`[CharacterRefinement] Generated ${posts.length} AI posts`)
    return posts
  }

  /**
   * Select random tweets from the real tweets
   */
  private selectRandomTweets(): string[] {
    const selected: string[] = []
    const availableTweets = [...this.realTweets]

    for (let i = 0; i < this.config.postsPerIteration && availableTweets.length > 0; i++) {
      const randomIndex = Math.floor(Math.random() * availableTweets.length)
      selected.push(availableTweets[randomIndex])
      availableTweets.splice(randomIndex, 1)
    }

    logger.info(`[CharacterRefinement] Selected ${selected.length} real tweets`)
    return selected
  }

  /**
   * Evaluate mixed posts to identify AI-generated ones
   */
  private async evaluateMixedPosts(
    aiPosts: string[],
    realPosts: string[],
  ): Promise<PostEvaluation> {
    // Combine and shuffle posts
    const allPosts: { post: string; isAI: boolean }[] = [
      ...aiPosts.map((post) => ({ post, isAI: true })),
      ...realPosts.map((post) => ({ post, isAI: false })),
    ]

    // Shuffle array
    for (let i = allPosts.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[allPosts[i], allPosts[j]] = [allPosts[j], allPosts[i]]
    }

    const posts = allPosts.map((p) => p.post)
    const isAIGenerated = allPosts.map((p) => p.isAI)

    // Evaluate posts
    const evaluation = await evaluatePostAuthenticity(posts, this.characterData.onboarding.name)

    return {
      posts,
      isAIGenerated,
      predictions: evaluation.predictions,
    }
  }

  /**
   * Calculate accuracy of AI detection
   */
  private calculateAccuracy(evaluation: PostEvaluation): number {
    const correct = evaluation.predictions.filter(
      (pred, index) => pred.isAI === evaluation.isAIGenerated[index],
    ).length

    return correct / evaluation.predictions.length
  }

  /**
   * Extract detection reasons from evaluation
   */
  private extractDetectionReasons(evaluation: PostEvaluation): DetectionReason[] {
    return evaluation.predictions.map((pred, index) => ({
      postIndex: index,
      isAIGenerated: evaluation.isAIGenerated[index],
      identifiedAsAI: pred.isAI,
      reasoning: pred.reasoning,
      specificPatterns: pred.patterns,
      confidence: pred.confidence,
    }))
  }
}
