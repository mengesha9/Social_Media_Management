import logger from "@squib/logger"
import { SigmaRuntime } from "../../core/SigmaRuntime"
import { agentsTable, charactersTable, db, eq, InferSelectModel, memoriesTable } from "@squib/db"
import callLLM from "@squib/llm"
import { z } from "zod"
import { MemoryAdapter } from "../../memory/MemoryAdapter"
import { ContextManager } from "../../memory/context"
import { ANTHROPIC_KEY } from "../../index"
import { startGettingLinkedinPosts, startGettingLinkedinProfile } from "../linkedin/utils"
import { zodToXML, XMLTextToJSON } from "@squib/llm"

// =================================================================
// Training Request Tracking System
// =================================================================

interface PendingTrainingRequest {
  requestId: string
  characterId: string
  userId: string
  agentId: string
  platform: "twitter" | "linkedin"
  profileUrl?: string
  initiatedAt: Date
  timeout: NodeJS.Timeout
  resolve: (result: any) => void
  reject: (error: Error) => void
}

// Global store for pending training requests
const pendingTrainingRequests = new Map<string, PendingTrainingRequest>()

// Generate unique request ID
function generateRequestId(): string {
  return `training_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`
}

// =================================================================
// Abstract Base Classes and Interfaces
// =================================================================

// Abstract platform data interface
interface PlatformContent {
  username: string
  displayName: string
  bio: string | null
  selectedContent: string[]
  platform: "twitter" | "linkedin"
}

// Abstract training iteration interface
interface TrainingIteration {
  iteration: number
  generatedContent: string[]
  realContent: string[]
  accuracy: number
  improvements: z.infer<typeof CharacterImprovementSchema>
  timestamp: Date
}

// =================================================================
// Enhanced Platform-Agnostic Schemas with Proper Validation
// =================================================================

// Schema for refined platform content input
const PlatformContentSchema = z.object({
  username: z.string().min(1, "Username is required"),
  displayName: z.string().min(1, "Display name is required"),
  bio: z.string().nullable(),
  selectedContent: z.array(z.string().min(1, "Content cannot be empty")).min(1, "At least one content item is required"),
  platform: z.enum(["twitter", "linkedin"]),
})

export type PlatformContentType = z.infer<typeof PlatformContentSchema>

// Schema for training loop input
const TrainingLoopInputSchema = z.object({
  characterId: z.string().uuid("Invalid character ID format"),
  userId: z.string().uuid("Invalid user ID format"),
  platformContent: PlatformContentSchema,
  agentId: z.string().uuid("Invalid agent ID format"),
  linkedinProfileUrl: z.string().url("Invalid LinkedIn profile URL").optional(),
})

export type TrainingLoopInput = z.infer<typeof TrainingLoopInputSchema>

// Export schema for external validation
export { TrainingLoopInputSchema }

// Enhanced Schema for LLM content generation responses
const ContentGenerationSchema = z.object({
  content: z.array(z.string().min(1, "Content cannot be empty")).length(10, "Must generate exactly 10 content items"),
  reasoning: z.string().min(10, "Reasoning must be at least 10 characters"),
  contentType: z.enum(["tweet", "post"]).optional(),
  qualityScore: z.string().optional(), // Changed from number to string to match LLM response
})

// Enhanced Schema for content classification
const ContentClassificationSchema = z.object({
  classifications: z
    .array(
      z.object({
        contentIndex: z.number().min(1).max(20, "Content index must be between 1 and 20"),
        isReal: z.string(), // Changed from boolean to string to match LLM response
        confidence: z.number().min(0).max(1, "Confidence must be between 0 and 1"),
        reasoning: z.string().min(5, "Reasoning must be at least 5 characters"),
        qualityScore: z.number().min(0).max(1).optional(),
      }),
    )
    .length(20, "Must classify exactly 20 content items"),
  overallAccuracy: z.number().min(0).max(1, "Overall accuracy must be between 0 and 1"),
  patterns: z.object({
    realContentPatterns: z.array(z.string().min(1, "Pattern cannot be empty")),
    generatedContentPatterns: z.array(z.string().min(1, "Pattern cannot be empty")),
    suggestions: z.array(z.string().min(1, "Suggestion cannot be empty")),
  }),
  analysisMetrics: z.object({
    averageConfidence: z.number().min(0).max(1),
    patternCount: z.number().min(0),
    suggestionCount: z.number().min(0),
  }).optional(),
})

// Enhanced Schema for character improvements
const CharacterImprovementSchema = z.object({
  improvements: z.object({
    bio: z.array(z.string().min(1, "Bio item cannot be empty")).optional(),
    lore: z.array(z.string().min(1, "Lore item cannot be empty")).optional(),
    topics: z.array(z.string().min(1, "Topic cannot be empty")).optional(),
    adjectives: z.array(z.string().min(1, "Adjective cannot be empty")).optional(),
    style: z
      .object({
        all: z.array(z.string().min(1, "Style item cannot be empty")).optional(),
        chat: z.array(z.string().min(1, "Style item cannot be empty")).optional(),
        post: z.array(z.string().min(1, "Style item cannot be empty")).optional(),
      })
      .optional(),
    postExamples: z.array(z.string().min(1, "Post example cannot be empty")).optional(),
  }),
  reasoning: z.string().min(10, "Reasoning must be at least 10 characters"),
  priority: z.number().min(1).max(10, "Priority must be between 1 and 10").optional(),
  improvementType: z.enum(["style", "content", "structure", "voice", "comprehensive"]).optional(),
})

// =================================================================
// BrightData Integration Functions
// =================================================================

/**
 * Trigger LinkedIn scraping via BrightData and return pending status
 * This function initiates BrightData scraping jobs for both profile and posts
 * Results are sent to webhook endpoints in index.ts where training resumes
 */
async function triggerLinkedInScraping(
  profileUrl: string,
  trainingInput: TrainingLoopInput,
): Promise<{ success: false; pending: true; requestId: string }> {
  const requestId = generateRequestId()
  
  logger.info(`Triggering LinkedIn scraping for profile: ${profileUrl}, requestId: ${requestId}`)
  
  try {
    // Validate profile URL
    const urlSchema = z.string().url("Invalid LinkedIn profile URL")
    urlSchema.parse(profileUrl)
    
    if (!profileUrl.includes('linkedin.com')) {
      throw new Error("URL must be a LinkedIn profile URL")
    }
    
    logger.info(`Starting BrightData scraping jobs for LinkedIn profile: ${profileUrl}`)
    
    // Start BrightData scraping for both profile and posts
    const [profileResult, postsResult] = await Promise.allSettled([
      startGettingLinkedinProfile(profileUrl),
      startGettingLinkedinPosts([profileUrl])
    ])
    
    // Check if both jobs started successfully
    const profileSuccess = profileResult.status === 'fulfilled' && profileResult.value.success
    const postsSuccess = postsResult.status === 'fulfilled' && postsResult.value.success
    
    if (!profileSuccess || !postsSuccess) {
      logger.error("Failed to start one or both BrightData scraping jobs:", {
        profileUrl,
        profileSuccess,
        postsSuccess,
        profileError: profileResult.status === 'rejected' ? profileResult.reason : null,
        postsError: postsResult.status === 'rejected' ? postsResult.reason : null,
      })
      
      // Still continue with the request if at least one job started
      if (!profileSuccess && !postsSuccess) {
        throw new Error("Failed to start any BrightData scraping jobs")
      }
      
      logger.warn("Continuing with partial scraping job success:", {
        profileUrl,
        profileSuccess,
        postsSuccess,
      })
    }
    
    // Log successful job initiations
    if (profileSuccess && profileResult.status === 'fulfilled') {
      logger.info("LinkedIn profile scraping job started:", {
        profileUrl,
        snapshotId: profileResult.value.snapshotId,
      })
    }
    
    if (postsSuccess && postsResult.status === 'fulfilled') {
      logger.info("LinkedIn posts scraping job started:", {
        profileUrl,
        snapshotId: postsResult.value.snapshotId,
      })
    }
    
    // Create pending training request with timeout
    const pendingRequest: PendingTrainingRequest = {
      requestId,
      characterId: trainingInput.characterId,
      userId: trainingInput.userId,
      agentId: trainingInput.agentId,
      platform: trainingInput.platformContent.platform,
      profileUrl,
      initiatedAt: new Date(),
      timeout: setTimeout(() => {
        // Clean up timed out request
        const request = pendingTrainingRequests.get(requestId)
        if (request) {
          logger.warn(`LinkedIn scraping request timed out after 10 minutes: ${requestId}`)
          request.reject(new Error("LinkedIn scraping timed out after 10 minutes"))
          pendingTrainingRequests.delete(requestId)
        }
      }, 10 * 60 * 1000), // 10 minute timeout
      resolve: () => {}, // Will be set by promise
      reject: () => {},  // Will be set by promise
    }
    
    // Store the pending request
    pendingTrainingRequests.set(requestId, pendingRequest)
    
    logger.info(`LinkedIn scraping initiated successfully, requestId: ${requestId}`, {
      profileUrl,
      characterId: trainingInput.characterId,
      userId: trainingInput.userId,
      agentId: trainingInput.agentId,
      profileJobStarted: profileSuccess,
      postsJobStarted: postsSuccess,
    })
    
    return {
      success: false,
      pending: true,
      requestId
    }
    
  } catch (error) {
    logger.error(`Failed to trigger LinkedIn scraping for ${profileUrl}:`, {
      error: error instanceof Error ? error.message : String(error),
      profileUrl,
      requestId,
      characterId: trainingInput.characterId,
      userId: trainingInput.userId,
      agentId: trainingInput.agentId,
    })
    
    // Clean up any pending request that might have been created
    if (pendingTrainingRequests.has(requestId)) {
      const request = pendingTrainingRequests.get(requestId)
      if (request?.timeout) {
        clearTimeout(request.timeout)
      }
      pendingTrainingRequests.delete(requestId)
    }
    
    throw new Error(`Failed to trigger LinkedIn scraping: ${error instanceof Error ? error.message : 'Unknown error'}`)
  }
}

/**
 * Process incoming LinkedIn data from BrightData webhooks
 * This function is called from webhook endpoints in index.ts when scraping is complete
 * It resumes the training process with the scraped data
 */
export async function processLinkedInWebhookData(
  profileData: any,
  timelineData: any,
  profileUrl: string,
): Promise<void> {
  logger.info(`Processing LinkedIn webhook data for profile: ${profileUrl}`)
  
  try {
    // Validate profile URL
    const urlSchema = z.string().url("Invalid LinkedIn profile URL")
    urlSchema.parse(profileUrl)
    
    if (!profileUrl.includes('linkedin.com')) {
      throw new Error("URL must be a LinkedIn profile URL")
    }
    
    // Validate webhook data
    if (!profileData && !timelineData) {
      logger.error("No profile or timeline data provided for LinkedIn webhook processing:", {
        profileUrl,
        hasProfile: !!profileData,
        hasTimeline: !!timelineData,
      })
      throw new Error("No profile or timeline data provided")
    }
    
    // Find pending training requests for this profile
    const pendingRequests = Array.from(pendingTrainingRequests.values()).filter(
      req => req.profileUrl === profileUrl && req.platform === "linkedin"
    )
    
    if (pendingRequests.length === 0) {
      logger.warn(`No pending training requests found for LinkedIn profile: ${profileUrl}`)
      return
    }
    
    logger.info(`Found ${pendingRequests.length} pending training requests for LinkedIn profile: ${profileUrl}`)
    
    // Process each pending request
    for (const pendingRequest of pendingRequests) {
      try {
        logger.info(`Processing pending LinkedIn training request: ${pendingRequest.requestId}`)
        
        // Clear timeout
        clearTimeout(pendingRequest.timeout)
        
        // Extract and validate posts from timeline data
        let posts: string[] = []
        if (timelineData?.data && Array.isArray(timelineData.data)) {
          posts = timelineData.data
            .map((post: any) => post?.post_text || post?.text || post?.content)
            .filter((text: string) => text && text.trim().length > 0)
        } else if (timelineData?.posts && Array.isArray(timelineData.posts)) {
          posts = timelineData.posts
            .map((post: any) => post?.text || post?.content || post?.post_text)
            .filter((text: string) => text && text.trim().length > 0)
        }
        
        if (posts.length === 0) {
          logger.warn(`No posts found in timeline data for profile: ${profileUrl}`, {
            requestId: pendingRequest.requestId,
            timelineDataKeys: timelineData ? Object.keys(timelineData) : [],
            timelineDataType: Array.isArray(timelineData?.data) ? 'array' : typeof timelineData?.data,
          })
          
          // Don't fail completely if we have no posts, but warn
          posts = [] // Continue with empty posts array
        }
        
        // Extract profile information
        let profileInfo = {
          public_id: "linkedin-user",
          full_name: "LinkedIn User",
          about: null,
        }
        
        if (profileData?.data) {
          profileInfo = {
            public_id: profileData.data.public_id || profileData.data.username || "linkedin-user",
            full_name: profileData.data.full_name || profileData.data.name || "LinkedIn User",
            about: profileData.data.about || profileData.data.bio || null,
          }
        }
        
        // Create and validate platform content from scraped data
        const platformContent: PlatformContentType = {
          username: profileInfo.public_id,
          displayName: profileInfo.full_name,
          bio: profileInfo.about,
          selectedContent: posts,
          platform: "linkedin"
        }
        
        // Validate platform content
        const validatedPlatformContent = PlatformContentSchema.parse(platformContent)
        
        logger.info(`Extracted LinkedIn data for training:`, {
          requestId: pendingRequest.requestId,
          profileUrl,
          username: validatedPlatformContent.username,
          displayName: validatedPlatformContent.displayName,
          bioLength: validatedPlatformContent.bio?.length || 0,
          postsCount: validatedPlatformContent.selectedContent.length,
        })
        
        // Create training input
        const trainingInput: TrainingLoopInput = {
          characterId: pendingRequest.characterId,
          userId: pendingRequest.userId,
          agentId: pendingRequest.agentId,
          platformContent: validatedPlatformContent
        }
        
        // Validate training input
        const validatedTrainingInput = TrainingLoopInputSchema.parse(trainingInput)
        
        logger.info(`Resuming LinkedIn training for requestId: ${pendingRequest.requestId}`, {
          characterId: validatedTrainingInput.characterId,
          userId: validatedTrainingInput.userId,
          agentId: validatedTrainingInput.agentId,
          contentCount: validatedTrainingInput.platformContent.selectedContent.length,
        })
        
        // Resume training with scraped data
        const client = new LinkedInTrainingClient()
        const result = await client.runTrainingLoop(validatedTrainingInput)
        
        if (result.success) {
          logger.info(`LinkedIn training completed successfully for requestId: ${pendingRequest.requestId}`, {
            iterations: result.iterations.length,
            finalAccuracy: result.iterations[result.iterations.length - 1]?.accuracy,
            memoriesCreated: result.memoriesCreated,
          })
        } else {
          logger.error(`LinkedIn training failed for requestId: ${pendingRequest.requestId}`, {
            error: result.error,
            iterations: result.iterations.length,
          })
        }
        
        // Clean up pending request
        pendingTrainingRequests.delete(pendingRequest.requestId)
        
      } catch (error) {
        logger.error(`Failed to process LinkedIn webhook data for requestId: ${pendingRequest.requestId}:`, {
          error: error instanceof Error ? error.message : String(error),
          requestId: pendingRequest.requestId,
          profileUrl,
          characterId: pendingRequest.characterId,
          userId: pendingRequest.userId,
          agentId: pendingRequest.agentId,
        })
        
        // Clean up pending request even on error
        if (pendingRequest.timeout) {
          clearTimeout(pendingRequest.timeout)
        }
        pendingTrainingRequests.delete(pendingRequest.requestId)
      }
    }
    
    logger.info(`Completed processing LinkedIn webhook data for profile: ${profileUrl}`)
    
  } catch (error) {
    logger.error(`Failed to process LinkedIn webhook data for profile ${profileUrl}:`, {
      error: error instanceof Error ? error.message : String(error),
      profileUrl,
      hasProfileData: !!profileData,
      hasTimelineData: !!timelineData,
    })
    
    // Clean up any pending requests for this profile on critical error
    const pendingRequests = Array.from(pendingTrainingRequests.values()).filter(
      req => req.profileUrl === profileUrl && req.platform === "linkedin"
    )
    
    for (const request of pendingRequests) {
      if (request.timeout) {
        clearTimeout(request.timeout)
      }
      pendingTrainingRequests.delete(request.requestId)
    }
  }
}

// =================================================================
// Abstract Platform Training Client
// =================================================================

abstract class PlatformTrainingClient {
  protected runtime: SigmaRuntime | null = null
  protected memoryAdapter: MemoryAdapter
  protected contextManager: ContextManager
  protected iterations: TrainingIteration[] = []

  protected abstract contentType: string // 'tweet' or 'post'
  protected abstract platformName: string // 'Twitter' or 'LinkedIn'

  constructor(runtime?: SigmaRuntime) {
    this.runtime = runtime || null
    this.memoryAdapter = new MemoryAdapter()
    this.contextManager = new ContextManager()
  }

  /**
   * Main training loop entry point with comprehensive validation
   */
  async runTrainingLoop(input: TrainingLoopInput): Promise<{
    success: boolean
    pending?: boolean
    requestId?: string
    finalCharacter?: InferSelectModel<typeof charactersTable>
    iterations: TrainingIteration[]
    memoriesCreated: number
    error?: string
  }> {
    try {
      // Validate input with detailed error reporting
      const validatedInput = TrainingLoopInputSchema.parse(input)

      logger.info(`Validated training input for ${this.platformName}:`, {
        characterId: validatedInput.characterId,
        userId: validatedInput.userId,
        agentId: validatedInput.agentId,
        platform: validatedInput.platformContent.platform,
        contentCount: validatedInput.platformContent.selectedContent.length
      })

      // For LinkedIn, check if we need to scrape data first
      if (validatedInput.platformContent.platform === "linkedin") {
      // Check if we have enough content for training
        if (
          !validatedInput.platformContent.selectedContent ||
          validatedInput.platformContent.selectedContent.length < 5
        ) {
          // If we have a LinkedIn profile URL, trigger BrightData scraping
          if (validatedInput.linkedinProfileUrl) {
            logger.info(`Insufficient LinkedIn content, triggering BrightData scraping for: ${validatedInput.linkedinProfileUrl}`)
            
            const result = await triggerLinkedInScraping(
              validatedInput.linkedinProfileUrl,
              validatedInput
            )
            
            return {
              success: false,
              pending: true,
              requestId: result.requestId,
              iterations: [],
              memoriesCreated: 0,
              error: `LinkedIn scraping initiated. Training will resume when data is available.`
            }
          } else {
            logger.warn(
              `Insufficient LinkedIn content for training and no profile URL provided. Need at least 5 posts, got ${validatedInput.platformContent.selectedContent?.length || 0}`,
            )
            return {
              success: false,
              iterations: [],
              memoriesCreated: 0,
              error: `Insufficient LinkedIn content for training. Need at least 5 posts, got ${validatedInput.platformContent.selectedContent?.length || 0}. Please provide a LinkedIn profile URL for scraping.`,
            }
          }
        }
      }

      // Check if we have enough content for training (Twitter or LinkedIn with existing content)
      if (
        !validatedInput.platformContent.selectedContent ||
        validatedInput.platformContent.selectedContent.length < 5
      ) {
        logger.warn(
          `Insufficient ${this.platformName} content for training. Need at least 5 ${this.contentType}s, got ${validatedInput.platformContent.selectedContent?.length || 0}`,
        )
        return {
          success: false,
          iterations: [],
          memoriesCreated: 0,
          error: `Insufficient ${this.platformName} content for training. Need at least 5 ${this.contentType}s, got ${validatedInput.platformContent.selectedContent?.length || 0}. Skipping training loop.`,
        }
      }

      // Fetch the character
      const character = await db.query.charactersTable.findFirst({
        where: eq(charactersTable.id, validatedInput.characterId),
      })

      if (!character) {
        throw new Error(`Character ${validatedInput.characterId} not found`)
      }

      // Initialize character if empty
      if (!character.bio || character.bio.length === 0) {
        character.bio = [
          `AI assistant based on ${validatedInput.platformContent.displayName}${this.platformName === "LinkedIn" ? " (Professional)" : ""}`,
        ]
      }

      let currentCharacter = { ...character }
      let memoriesCreated = 0

      const agentId = validatedInput.agentId
      if (!agentId) {
        throw new Error("Agent ID is required for training")
      }

      logger.info(
        `Starting ${this.platformName} training loop for character ${validatedInput.characterId}`,
      )

      // Run up to 5 iterations or until accuracy is low enough
      const MAX_ITERATIONS = 5
      const TARGET_ACCURACY = 0.6 // We want the LLM to be only 60% accurate

      for (let i = 0; i < MAX_ITERATIONS; i++) {
        logger.info(`Running ${this.platformName} training iteration ${i + 1}/${MAX_ITERATIONS}`)

        // Generate content using current character
        logger.info(`Iteration ${i + 1}: Generating 10 ${this.contentType}s`)
        const generatedContent = await this.generateContent(
          currentCharacter,
          validatedInput.platformContent,
        )

        // Validate generated content
        if (!generatedContent || generatedContent.length !== 10) {
          logger.error(`Invalid generated content in iteration ${i + 1}:`, { 
            length: generatedContent?.length || 0,
            expected: 10
          })
          throw new Error(`Failed to generate valid content in iteration ${i + 1}`)
        }

        // Sample 10 real content pieces
        const sampledRealContent = this.sampleContent(
          validatedInput.platformContent.selectedContent,
          10,
        )

        // Mix and classify content
        logger.info(
          `Iteration ${i + 1}: Mixing and classifying 20 ${this.contentType}s (10 real + 10 generated)`,
        )
        const classification = await this.classifyContent(
          generatedContent,
          sampledRealContent,
          currentCharacter,
        )

        // Validate classification result
        ContentClassificationSchema.parse(classification)

        logger.info(`Iteration ${i + 1} accuracy: ${classification.overallAccuracy.toFixed(2)}`)

        // Generate improvements if accuracy is too high
        let improvements: z.infer<typeof CharacterImprovementSchema> | null = null
        if (classification.overallAccuracy > TARGET_ACCURACY) {
          logger.info(
            `Iteration ${i + 1}: Accuracy too high (${classification.overallAccuracy.toFixed(2)}), generating improvements`,
          )
          improvements = await this.generateCharacterImprovements(
            currentCharacter,
            classification,
            validatedInput.platformContent,
          )

          // Validate improvements
          if (improvements) {
            CharacterImprovementSchema.parse(improvements)
          }

          // Apply improvements
          currentCharacter = this.applyImprovements(currentCharacter, improvements)
        }

        // Store iteration data
        this.iterations.push({
          iteration: i + 1,
          generatedContent,
          realContent: sampledRealContent,
          accuracy: classification.overallAccuracy,
          improvements: improvements || { improvements: {}, reasoning: "No improvements needed" },
          timestamp: new Date(),
        })

        // Create memories from this iteration
        logger.info(`Iteration ${i + 1}: Creating memories from this iteration`)
        if (agentId) {
          const iterationMemories = await this.createIterationMemories(
            agentId,
            i + 1,
            generatedContent,
            sampledRealContent,
            classification,
            improvements,
          )
          memoriesCreated += iterationMemories
          logger.info(`Iteration ${i + 1}: Created ${iterationMemories} memories`)
        } else {
          logger.info(`Iteration ${i + 1}: Skipping memory creation (no agent ID provided)`)
        }

        // Check if we've reached target accuracy
        if (classification.overallAccuracy <= TARGET_ACCURACY) {
          logger.info(
            `Target accuracy reached at iteration ${i + 1} (${classification.overallAccuracy.toFixed(2)} <= ${TARGET_ACCURACY})`,
          )
          break
        }
      }

      // Save final character to database
      await db
        .update(charactersTable)
        .set({
          bio: currentCharacter.bio,
          lore: currentCharacter.lore,
          topics: currentCharacter.topics,
          adjectives: currentCharacter.adjectives,
          style: currentCharacter.style,
          postExamples: currentCharacter.postExamples,
        })
        .where(eq(charactersTable.id, validatedInput.characterId))

      logger.info(
        `${this.platformName} training loop completed after ${this.iterations.length} iterations. Created ${memoriesCreated} memories.`,
      )

      return {
        success: true,
        finalCharacter: currentCharacter,
        iterations: this.iterations,
        memoriesCreated,
      }
    } catch (error) {
      logger.error(`${this.platformName} training loop failed:`, error)
      return {
        success: false,
        iterations: this.iterations,
        memoriesCreated: 0,
        error: error instanceof Error ? error.message : "Unknown error",
      }
    }
  }

  /**
   * Generate content using the current character - must be implemented by subclasses
   */
  protected abstract generateContent(
    character: InferSelectModel<typeof charactersTable>,
    platformContent: PlatformContentType,
  ): Promise<string[]>

  /**
   * Classify mixed real and generated content - must be implemented by subclasses
   */
  protected abstract classifyContent(
    generatedContent: string[],
    realContent: string[],
    character: InferSelectModel<typeof charactersTable>,
  ): Promise<z.infer<typeof ContentClassificationSchema>>

  /**
   * Generate character improvements - must be implemented by subclasses
   */
  protected abstract generateCharacterImprovements(
    character: InferSelectModel<typeof charactersTable>,
    classification: z.infer<typeof ContentClassificationSchema>,
    platformContent: PlatformContentType,
  ): Promise<z.infer<typeof CharacterImprovementSchema>>

  /**
   * Apply improvements to character
   */
  protected applyImprovements(
    character: InferSelectModel<typeof charactersTable>,
    improvements: z.infer<typeof CharacterImprovementSchema>,
  ): InferSelectModel<typeof charactersTable> {
    const updated = { ...character }

    if (improvements.improvements.bio) {
      updated.bio = [...(updated.bio || []), ...improvements.improvements.bio]
    }

    if (improvements.improvements.lore) {
      updated.lore = [...(updated.lore || []), ...improvements.improvements.lore]
    }

    if (improvements.improvements.topics) {
      updated.topics = [
        ...new Set([...(updated.topics || []), ...improvements.improvements.topics]),
      ]
    }

    if (improvements.improvements.adjectives) {
      updated.adjectives = [
        ...new Set([...(updated.adjectives || []), ...improvements.improvements.adjectives]),
      ]
    }

    if (improvements.improvements.style) {
      updated.style = {
        all: [...(updated.style?.all || []), ...(improvements.improvements.style.all || [])],
        chat: [...(updated.style?.chat || []), ...(improvements.improvements.style.chat || [])],
        post: [...(updated.style?.post || []), ...(improvements.improvements.style.post || [])],
      }
    }

    if (improvements.improvements.postExamples) {
      updated.postExamples = [
        ...(updated.postExamples || []),
        ...improvements.improvements.postExamples,
      ]
    }

    return updated
  }

  /**
   * Create memories from a training iteration
   */
  protected async createIterationMemories(
    agentId: string,
    iteration: number,
    generatedContent: string[],
    realContent: string[],
    classification: z.infer<typeof ContentClassificationSchema>,
    improvements: z.infer<typeof CharacterImprovementSchema> | null,
  ): Promise<number> {
    let memoriesCreated = 0
    const platform = this.platformName.toLowerCase() as "twitter" | "linkedin"

    // Check if agent exists in database before creating memories
    try {
      const agentExists = await db.query.agentsTable.findFirst({
        where: eq(agentsTable.id, agentId),
      })

      if (!agentExists) {
        logger.info(
          `Agent ${agentId} does not exist yet, skipping memory creation during ${platform} training`,
        )
        return 0
      }
    } catch (error) {
      logger.warn(
        `Could not verify agent existence for ${agentId}, skipping memory creation:`,
        error,
      )
      return 0
    }

    // Store successful generated content as post examples
    const successfulContent = generatedContent.filter((_, i) => {
      const classificationForContent = classification.classifications.find(
        (c) => c.contentIndex === i,
      )
      return (
        classificationForContent &&
        !classificationForContent.isReal &&
        classificationForContent.confidence < 0.6
      )
    })

    for (const content of successfulContent) {
      await this.memoryAdapter.createMemory({
        agentId,
        type: "post",
        content: {
          text: content,
          metadata: {
            source: `${platform}_training`,
            iteration,
            quality: "high",
            purpose: "example",
            platform,
          },
        },
        importance: 1.5,
        platformId: platform, // Set to agent's platform
        context: {
          platform,
          type: "topic",
          id: `${platform}_topic_training_iteration_${iteration}`,
          metadata: {
            // Hierarchical context information (following memories.md structure)
            contextHierarchy: [
              platform, // Platform level
              `topic_${platform}`, // Context type with platform
              `${platform}_topic_training_iteration_${iteration}`, // Specific context ID
            ],
            // Context relationships
            relatedContexts: {
              platformContext: platform,
              trainingContext: "content_training",
              topicContext: `topic_training_${platform}`,
            },
            training: true,
            iteration,
            platform,
          },
        },
        metadata: {
          // Standard metadata fields following memories.md
          platform,
          memorySystemVersion: "1.0.0",
          schemaCompliance: "memories.md-v1",
          createdBy: "PlatformTrainingClient",
          
          // Temporal metadata
          creationTimestamp: Date.now(),
          creationDate: new Date().toISOString(),
          timeOfDay: new Date().getHours(),
          dayOfWeek: new Date().getDay(),
          
          // Training metadata
          training: true,
          iteration,
          trainingPhase: "content_generation",
          quality: "high",
          purpose: "example",
          
          // Context features for clustering (following memories.md specification)
          contextFeatures: {
            platform,
            actionType: "post",
            contentType: "training_example",
            contentLength: content.length,
            wordCount: content.split(" ").length,
            hasHashtags: content.includes("#"),
            hasMentions: content.includes("@"),
            hasLinks: content.includes("http"),
            hasEmojis: /[\u{1F600}-\u{1F64F}]|[\u{1F300}-\u{1F5FF}]|[\u{1F680}-\u{1F6FF}]|[\u{1F1E0}-\u{1F1FF}]|[\u{2600}-\u{26FF}]|[\u{2700}-\u{27BF}]/u.test(content),
            hasQuestions: content.includes("?"),
            hasExclamations: content.includes("!"),
            timeOfDay: new Date().getHours(),
            dayOfWeek: new Date().getDay(),
            isTrainingContent: true,
            sentenceCount: content.split(/[.!?]+/).filter(s => s.trim().length > 0).length,
            readabilityScore: content.split(" ").length / Math.max(1, content.split(/[.!?]+/).filter(s => s.trim().length > 0).length),
          },
        },
      })
      memoriesCreated++
    }

    // Store patterns learned
    if (classification.patterns.realContentPatterns.length > 0) {
      await this.memoryAdapter.createMemory({
        agentId,
        type: "knowledge",
        content: {
          text: `${this.platformName} writing patterns to emulate: ${classification.patterns.realContentPatterns.join("; ")}`,
          metadata: {
            source: `${platform}_training_analysis`,
            iteration,
            type: "style_patterns",
            platform,
          },
        },
        importance: 2.0,
        platformId: platform, // Set to agent's platform
        context: {
          platform,
          type: "topic",
          id: `${platform}_topic_training_patterns_${iteration}`,
          metadata: {
            // Hierarchical context information (following memories.md structure)
            contextHierarchy: [
              platform, // Platform level
              `topic_${platform}`, // Context type with platform
              `${platform}_topic_training_patterns_${iteration}`, // Specific context ID
            ],
            // Context relationships
            relatedContexts: {
              platformContext: platform,
              trainingContext: "pattern_analysis",
              topicContext: `topic_training_${platform}`,
            },
            training: true,
            iteration,
            patternType: "style_patterns",
            platform,
          },
        },
        metadata: {
          // Standard metadata fields following memories.md
          platform,
          memorySystemVersion: "1.0.0",
          schemaCompliance: "memories.md-v1",
          createdBy: "PlatformTrainingClient",
          
          // Temporal metadata
          creationTimestamp: Date.now(),
          creationDate: new Date().toISOString(),
          timeOfDay: new Date().getHours(),
          dayOfWeek: new Date().getDay(),
          
          // Training metadata
          training: true,
          iteration,
          trainingPhase: "pattern_analysis",
          patternType: "style_patterns",
          patternsCount: classification.patterns.realContentPatterns.length,
          
          // Context features for clustering (following memories.md specification)
          contextFeatures: {
            platform,
            actionType: "knowledge",
            contentType: "training_patterns",
            contentLength: classification.patterns.realContentPatterns.join("; ").length,
            wordCount: classification.patterns.realContentPatterns.join("; ").split(" ").length,
            timeOfDay: new Date().getHours(),
            dayOfWeek: new Date().getDay(),
            isTrainingContent: true,
            isPatternAnalysis: true,
            patternCount: classification.patterns.realContentPatterns.length,
          },
        },
      })
      memoriesCreated++
    }

    // Store improvements as system knowledge
    if (improvements) {
      await this.memoryAdapter.createMemory({
        agentId,
        type: "system",
        content: {
          text: `${this.platformName} character improvements applied: ${improvements.reasoning}`,
          metadata: {
            source: `${platform}_training_improvements`,
            iteration,
            improvements: improvements.improvements,
            platform,
          },
        },
        importance: 1.8,
        platformId: platform, // Set to agent's platform
        context: {
          platform,
          type: "topic",
          id: `${platform}_topic_training_improvements_${iteration}`,
          metadata: {
            // Hierarchical context information (following memories.md structure)
            contextHierarchy: [
              platform, // Platform level
              `topic_${platform}`, // Context type with platform
              `${platform}_topic_training_improvements_${iteration}`, // Specific context ID
            ],
            // Context relationships
            relatedContexts: {
              platformContext: platform,
              trainingContext: "character_improvement",
              topicContext: `topic_training_${platform}`,
            },
            training: true,
            iteration,
            improvementType: "character_refinement",
            platform,
          },
        },
        metadata: {
          // Standard metadata fields following memories.md
          platform,
          memorySystemVersion: "1.0.0",
          schemaCompliance: "memories.md-v1",
          createdBy: "PlatformTrainingClient",
          
          // Temporal metadata
          creationTimestamp: Date.now(),
          creationDate: new Date().toISOString(),
          timeOfDay: new Date().getHours(),
          dayOfWeek: new Date().getDay(),
          
          // Training metadata
          training: true,
          iteration,
          trainingPhase: "character_improvement",
          improvementType: "character_refinement",
          improvementsApplied: improvements.improvements,
          
          // Context features for clustering (following memories.md specification)
          contextFeatures: {
            platform,
            actionType: "system",
            contentType: "training_improvements",
            contentLength: improvements.reasoning.length,
            wordCount: improvements.reasoning.split(" ").length,
            timeOfDay: new Date().getHours(),
            dayOfWeek: new Date().getDay(),
            isTrainingContent: true,
            isCharacterImprovement: true,
            improvementCount: Object.keys(improvements.improvements).length,
          },
        },
      })
      memoriesCreated++
    }

    return memoriesCreated
  }

  /**
   * Sample content randomly from the list
   */
  protected sampleContent(content: string[], count: number): string[] {
    const shuffled = [...content].sort(() => Math.random() - 0.5)
    return shuffled.slice(0, count)
  }

  /**
   * Evaluate content quality using LLM
   */
  protected async evaluateContentQuality(content: string[]): Promise<number[]> {
    const ContentQualitySchema = z.object({
      scores: z.array(z.number().min(0).max(1)).length(content.length),
      reasoning: z.string(),
    })

    const prompt = `Evaluate the quality of these generated ${this.platformName} ${this.contentType}s on a scale of 0.0 to 1.0, where 1.0 is the highest quality.

Consider these criteria for high-quality ${this.platformName} ${this.contentType}s:
${this.getQualityEvaluationCriteria()}

<${this.contentType}s>
${content.map((item, i) => `${i + 1}. ${item}`).join(this.getContentSeparator())}
</${this.contentType}s>

Provide a quality score (0.0-1.0) for each ${this.contentType} in the same order.`

    const response = await callLLM<z.infer<typeof ContentQualitySchema>>(prompt, {
      provider: "anthropic",
      modelSize: "large",
      maxTokens: 1000,
      temperature: 0.3,
      apiKey: ANTHROPIC_KEY,
      zodSchema: ContentQualitySchema,
      maxTimeout: 120000,
    })

    if (!response) {
      throw new Error(`Failed to get quality scores from LLM for ${this.platformName}`)
    }

    return response.scores
  }

  /**
   * Get quality evaluation criteria - must be implemented by subclasses
   */
  protected abstract getQualityEvaluationCriteria(): string

  /**
   * Get content separator for display - must be implemented by subclasses
   */
  protected abstract getContentSeparator(): string
}

// =================================================================
// Twitter Training Client
// =================================================================

export class TwitterTrainingClient extends PlatformTrainingClient {
  protected contentType = "tweet"
  protected platformName = "Twitter"

  protected async generateContent(
    character: InferSelectModel<typeof charactersTable>,
    platformContent: PlatformContentType,
  ): Promise<string[]> {
    const xmlInstructions = zodToXML(ContentGenerationSchema)
    
    const prompt = `You are tasked with generating tweets that match the style and voice of ${character.name}.

<character>
${JSON.stringify(
  {
    name: character.name,
    bio: character.bio,
    lore: character.lore,
    topics: character.topics,
    adjectives: character.adjectives,
    style: character.style,
    postExamples: character.postExamples,
  },
  null,
  2,
)}
</character>

<target_user>
Username: ${platformContent.username}
Display Name: ${platformContent.displayName}
Bio: ${platformContent.bio || "No bio available"}
</target_user>

<example_tweets>
${platformContent.selectedContent
  .slice(0, 10)
  .map((tweet, i) => `${i + 1}. ${tweet}`)
  .join("\n")}
</example_tweets>

Generate 10 tweets that could have been written by this user. The tweets should:
1. Match their writing style, tone, and voice
2. Cover similar topics to what they normally tweet about
3. Use similar language patterns and expressions
4. Be the appropriate length for their typical tweets
5. Feel authentic and natural, not forced or artificial

Think carefully about what makes their tweets unique and replicate those patterns.

${xmlInstructions}`

    const response = await callLLM<string>(prompt, {
      provider: "anthropic",
      modelSize: "large",
      maxTokens: 5000,
      temperature: 0.8,
      apiKey: ANTHROPIC_KEY,
      maxTimeout: 180000,
    })

    if (!response) {
      throw new Error("Failed to generate content from LLM")
    }

    try {
      const parsedResponse = XMLTextToJSON(response, ContentGenerationSchema)
      const validatedResponse = ContentGenerationSchema.parse(parsedResponse)
      return validatedResponse.content
    } catch (error) {
      logger.error("Failed to parse Twitter content generation response:", error)
      throw new Error(`Failed to parse content generation response: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  protected async classifyContent(
    generatedContent: string[],
    realContent: string[],
    character: InferSelectModel<typeof charactersTable>,
  ): Promise<z.infer<typeof ContentClassificationSchema>> {
    // Mix content randomly
    const mixedContent: { content: string; isReal: boolean; index: number }[] = []

    generatedContent.forEach((content, i) => {
      mixedContent.push({ content, isReal: false, index: i })
    })

    realContent.forEach((content, i) => {
      mixedContent.push({ content, isReal: true, index: i })
    })

    // Shuffle the array
    for (let i = mixedContent.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[mixedContent[i], mixedContent[j]] = [mixedContent[j], mixedContent[i]]
    }

    const xmlInstructions = zodToXML(ContentClassificationSchema)

    const prompt = `You are a detective trying to identify which tweets are real and which are AI-generated.

<character_info>
The AI is trying to imitate tweets from a user named ${character.name}.
</character_info>

<mixed_tweets>
${mixedContent.map((item, i) => `${i + 1}. ${item.content}`).join("\n")}
</mixed_tweets>

For each tweet, determine if it's REAL (written by the actual user) or GENERATED (written by AI).
Analyze patterns like:
- Writing style and voice consistency
- Topic authenticity
- Natural vs artificial language
- Typical tweet structure and length
- Unique expressions or patterns

Be thorough in your analysis and provide confidence scores for each classification.

IMPORTANT: 
- For isReal field: Use the string "true" if the content is REAL, or "false" if it's GENERATED. These MUST be string values, not boolean values.
- Confidence scores must be decimal values between 0 and 1 (e.g., 0.85 for 85% confidence, 0.92 for 92% confidence)
- Overall accuracy must also be a decimal between 0 and 1 (e.g., 0.75 for 75% accuracy)

${xmlInstructions}`

    const response = await callLLM<string>(prompt, {
      provider: "anthropic",
      modelSize: "large",
      maxTokens: 3000,
      temperature: 0.3,
      apiKey: ANTHROPIC_KEY,
      maxTimeout: 240000,
    })

    if (!response) {
      throw new Error("Failed to classify tweets")
    }

    try {
      const parsedResponse = XMLTextToJSON(response, ContentClassificationSchema)
      const validatedResponse = ContentClassificationSchema.parse(parsedResponse)

    // Calculate actual accuracy
    let correct = 0
      validatedResponse.classifications.forEach((classification, i) => {
      if (classification.isReal === String(mixedContent[i].isReal)) {
        correct++
      }
    })

      validatedResponse.overallAccuracy = correct / mixedContent.length

      return validatedResponse
    } catch (error) {
      logger.error("Failed to parse Twitter classification response:", error)
      throw new Error(`Failed to parse classification response: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  protected async generateCharacterImprovements(
    character: InferSelectModel<typeof charactersTable>,
    classification: z.infer<typeof ContentClassificationSchema>,
    platformContent: PlatformContentType,
  ): Promise<z.infer<typeof CharacterImprovementSchema>> {
    const xmlInstructions = zodToXML(CharacterImprovementSchema)
    
    const prompt = `You need to improve the AI character to better match the real user's tweets.

<current_character>
${JSON.stringify(
  {
    name: character.name,
    bio: character.bio,
    lore: character.lore,
    topics: character.topics,
    adjectives: character.adjectives,
    style: character.style,
    postExamples: character.postExamples,
  },
  null,
  2,
)}
</current_character>

<classification_results>
Accuracy: ${classification.overallAccuracy} (The AI wants LOWER accuracy, meaning the detective can't tell the difference)

Real Tweet Patterns:
${classification.patterns.realContentPatterns.join("\n- ")}

Generated Tweet Patterns:
${classification.patterns.generatedContentPatterns.join("\n- ")}

Suggestions from Analysis:
${classification.patterns.suggestions.join("\n- ")}
</classification_results>

<real_user_info>
Username: ${platformContent.username}
Display Name: ${platformContent.displayName}
Bio: ${platformContent.bio || "No bio available"}

Sample Real Tweets:
${platformContent.selectedContent
  .slice(0, 5)
  .map((tweet, i) => `${i + 1}. ${tweet}`)
  .join("\n")}
</real_user_info>

Generate specific improvements to make the AI-generated tweets indistinguishable from real ones.
Focus on:
1. Adding specific phrases, expressions, or patterns the real user uses
2. Adjusting topics to match what they actually tweet about
3. Capturing their unique voice and personality traits
4. Adding style guidelines that reflect their writing patterns
5. Including example posts that showcase their typical content

Be specific and actionable in your improvements.

${xmlInstructions}`

    const response = await callLLM<string>(prompt, {
      provider: "anthropic",
      modelSize: "large",
      maxTokens: 2000,
      temperature: 0.5,
      apiKey: ANTHROPIC_KEY,
      maxTimeout: 180000,
    })

    if (!response) {
      throw new Error("Failed to generate improvements")
    }

    try {
      const parsedResponse = XMLTextToJSON(response, CharacterImprovementSchema)
      const validatedResponse = CharacterImprovementSchema.parse(parsedResponse)
      return validatedResponse
    } catch (error) {
      logger.error("Failed to parse Twitter improvements response:", error)
      throw new Error(`Failed to parse improvements response: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  protected getQualityEvaluationCriteria(): string {
    return `- Natural, authentic language that sounds human
- Engaging content that would get likes/retweets
- Appropriate length and structure
- Clear, coherent messaging
- Avoids spam, promotion, or artificial-sounding language
- Shows personality and voice
- Uses appropriate tone and style`
  }

  protected getContentSeparator(): string {
    return "\n"
  }
}

// =================================================================
// LinkedIn Training Client
// =================================================================

export class LinkedInTrainingClient extends PlatformTrainingClient {
  protected contentType = "post"
  protected platformName = "LinkedIn"

  protected async generateContent(
    character: InferSelectModel<typeof charactersTable>,
    platformContent: PlatformContentType,
  ): Promise<string[]> {
    const xmlInstructions = zodToXML(ContentGenerationSchema)

    const prompt = `You are tasked with generating LinkedIn posts that demonstrate professional expertise and thought leadership in the style of ${character.name}.

<character_profile>
${JSON.stringify(
  {
    name: character.name,
    bio: character.bio,
    lore: character.lore,
    topics: character.topics,
    adjectives: character.adjectives,
    style: character.style,
    postExamples: character.postExamples,
    knowledge: character.knowledge || [], // Include knowledge for professional expertise
  },
  null,
  2,
)}
</character_profile>

<target_professional>
LinkedIn Profile: ${platformContent.username}
Display Name: ${platformContent.displayName}
Professional Bio: ${platformContent.bio || "Professional"}
</target_professional>

<example_posts>
${platformContent.selectedContent
  .slice(0, 8)
  .map((post, i) => `${i + 1}. ${post}`)
  .join("\n\n---\n\n")}
</example_posts>

Generate 10 LinkedIn posts that demonstrate thought leadership and professional expertise in ${character.name}'s unique voice.

<linkedin_requirements>
**Platform Context**: LinkedIn (professional networking and thought leadership platform)
**Audience**: Industry professionals, colleagues, potential clients, business partners
**Content Purpose**: Build professional authority, share valuable insights, engage professional network
**Tone**: Professional yet approachable, authoritative, value-driven
**Length**: 150-600 words (LinkedIn's engagement sweet spot)
**Format**: Professional structure with clear value proposition
</linkedin_requirements>

<content_types>
Generate a diverse mix of these LinkedIn content types:

1. **Industry Insights** (2-3 posts)
   - Share unique perspectives on industry trends
   - Analyze market shifts and their implications
   - Provide expert commentary on current events

2. **Professional Storytelling** (2-3 posts)
   - Share lessons learned from professional experiences
   - Case studies that demonstrate expertise
   - Behind-the-scenes professional challenges and solutions

3. **Thought Leadership** (2-3 posts)
   - Present original frameworks or methodologies
   - Challenge conventional wisdom with evidence-based arguments
   - Share predictions and strategic insights

4. **Network Engagement** (1-2 posts)
   - Ask thoughtful questions to spark professional discussion
   - Share polls or surveys relevant to the industry
   - Invite network to share their experiences

5. **Educational Content** (1-2 posts)
   - Break down complex concepts into actionable insights
   - Share best practices and methodologies
   - Provide tutorials or how-to guidance
</content_types>

<professional_structure>
Each post should follow this professional structure:

**Hook**: Compelling opening that grabs professional attention
**Context**: Brief background or setup for the insight
**Value**: Main insight, lesson, or actionable takeaway
**Evidence**: Supporting examples, data, or personal experience
**Application**: How readers can apply this professionally
**Engagement**: Question or call-to-action for network discussion

**Formatting Guidelines**:
- Use line breaks and white space for readability
- Include bullet points or numbered lists when appropriate
- Use professional emojis sparingly (→ ✓ 📊 💡)
- Add relevant hashtags (2-5 maximum)
- Maintain professional tone throughout
</professional_structure>

<quality_standards>
Each post must:
- Provide genuine value to professional readers
- Demonstrate deep domain expertise
- Use industry-appropriate language and terminology
- Include specific, actionable insights
- Build professional credibility and authority
- Encourage meaningful professional engagement
- Maintain ${character.name}'s authentic professional voice
- Be LinkedIn-optimized for professional engagement
</quality_standards>

Generate posts that establish ${character.name} as a thought leader in their field while maintaining their unique professional voice and expertise areas.

${xmlInstructions}`

    const response = await callLLM<string>(prompt, {
      provider: "anthropic",
      modelSize: "large",
      maxTokens: 4000, // Increased for more sophisticated content
      temperature: 0.7, // Slightly lower for more professional tone
      apiKey: ANTHROPIC_KEY,
      maxTimeout: 240000, // Longer timeout for complex content
    })

    if (!response) {
      throw new Error("Failed to generate LinkedIn posts")
    }

    try {
      const parsedResponse = XMLTextToJSON(response, ContentGenerationSchema)
      const validatedResponse = ContentGenerationSchema.parse(parsedResponse)
      return validatedResponse.content
    } catch (error) {
      logger.error("Failed to parse LinkedIn content generation response:", error)
      throw new Error(`Failed to parse content generation response: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  protected async classifyContent(
    generatedContent: string[],
    realContent: string[],
    character: InferSelectModel<typeof charactersTable>,
  ): Promise<z.infer<typeof ContentClassificationSchema>> {
    // Mix content randomly
    const mixedContent: { content: string; isReal: boolean; index: number }[] = []

    generatedContent.forEach((content, i) => {
      mixedContent.push({ content, isReal: false, index: i })
    })

    realContent.forEach((content, i) => {
      mixedContent.push({ content, isReal: true, index: i })
    })

    // Shuffle the array
    for (let i = mixedContent.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[mixedContent[i], mixedContent[j]] = [mixedContent[j], mixedContent[i]]
    }

    const xmlInstructions = zodToXML(ContentClassificationSchema)

    const prompt = `You are a LinkedIn content expert and professional authenticity detective. Your task is to identify which LinkedIn posts are REAL (written by the actual professional) vs AI-GENERATED.

<character_context>
Professional: ${character.name}
Industry Focus: ${character.topics?.filter(t => t.toLowerCase().includes('industry') || t.toLowerCase().includes('business') || t.toLowerCase().includes('professional')).join(', ') || 'Professional'}
Expertise Areas: ${character.knowledge?.slice(0, 5)?.join(', ') || 'General professional knowledge'}
Professional Style: ${character.style?.post?.slice(0, 3)?.join(', ') || 'Professional communication'}
</character_context>

<mixed_posts>
${mixedContent.map((item, i) => `${i + 1}. ${item.content}`).join("\n\n---\n\n")}
</mixed_posts>

<linkedin_authenticity_criteria>
**REAL Professional Posts Typically Have:**

**Professional Authenticity Markers:**
- Genuine professional experiences with specific details (company names, timelines, metrics)
- Industry-specific jargon used naturally and correctly in context
- Personal professional stories with concrete outcomes and lessons learned
- Authentic professional vulnerability and genuine insights from real experiences
- Natural engagement patterns (thoughtful questions, industry-relevant polls)
- Specific metrics, timelines, and professional context that can be verified
- Natural LinkedIn formatting developed through actual platform usage
- Professional voice that shows genuine personality within professional boundaries

**Thought Leadership Quality:**
- Original frameworks or methodologies based on real experience
- Unique perspectives that challenge conventional wisdom with evidence
- Deep industry knowledge that goes beyond surface-level insights
- Professional network engagement that builds on established relationships
- Strategic insights that demonstrate real business acumen
- Case studies with specific, measurable outcomes
- Professional storytelling that connects personal experience to broader lessons

**AI-GENERATED Posts Often Have:**

**Artificial Professional Markers:**
- Generic professional advice without specific context or experience
- Buzzword-heavy content that lacks substance and authentic professional insight
- Vague or templated professional language that sounds copied from generic sources
- Over-structured or artificially formatted content that feels forced
- Missing industry-specific nuances and deep professional terminology
- Generic industry insights without personal perspective or unique angle
- Forced professional tone that lacks authentic voice and genuine personality
- Professional clichés without supporting evidence or personal experience

**Thought Leadership Red Flags:**
- Surface-level insights that lack depth or original thinking
- Generic frameworks that could apply to any industry or profession
- Missing specific examples or case studies from real professional experience
- Advice that sounds like it came from a generic business book or blog
- Lack of authentic professional relationships or network engagement
- Professional predictions without supporting data or expert reasoning
- Content that feels like it was assembled from multiple generic sources
</linkedin_authenticity_criteria>

<analysis_instructions>
For each post, analyze these key factors:

1. **Professional Specificity**: Are there specific details, metrics, company names, or experiences that indicate real professional involvement?

2. **Industry Expertise**: Does the content demonstrate deep, authentic knowledge of the industry and professional domain?

3. **Authentic Voice**: Is there a genuine professional personality coming through, or does it sound generic and templated?

4. **Professional Storytelling**: Are there personal professional experiences that feel real and specific rather than generic?

5. **Thought Leadership Quality**: Does the content provide original insights and frameworks based on real experience?

6. **Network Engagement**: Does the post naturally encourage meaningful professional discussion and engagement?

7. **Professional Formatting**: Does the structure and formatting reflect natural LinkedIn usage patterns?

8. **Industry Context**: Is the content appropriately contextualized within specific industry knowledge and current events?

Provide confidence scores as decimal values (0.0-1.0) based on how many authenticity markers are present vs. artificial markers.
</analysis_instructions>

Analyze each post for professional authenticity, thought leadership quality, and genuine industry expertise. The goal is to identify content that demonstrates real professional experience vs. AI-generated professional-sounding content.

IMPORTANT: 
- For isReal field: Use the string "true" if the content is REAL (written by actual professional), or "false" if it's GENERATED (written by AI). These MUST be string values, not boolean values.
- Confidence scores must be decimal values between 0 and 1 (e.g., 0.85 for 85% confidence, 0.92 for 92% confidence)
- Overall accuracy must also be a decimal between 0 and 1 (e.g., 0.75 for 75% accuracy)

${xmlInstructions}`

    let response: z.infer<typeof ContentClassificationSchema> | null = null
    let attempts = 0
    const maxAttempts = 3

    while (attempts < maxAttempts && !response) {
      attempts++
      try {
        const rawResponse = await callLLM<string>(prompt, {
      provider: "anthropic",
      modelSize: "large",
          maxTokens: 4000, // Increased for detailed analysis
          temperature: 0.2, // Lower for more consistent analysis
      apiKey: ANTHROPIC_KEY,
          maxTimeout: 180000, // 3 minutes for detailed analysis
        })

        if (!rawResponse) {
          throw new Error("No response from LLM")
        }

        const parsedResponse = XMLTextToJSON(rawResponse, ContentClassificationSchema)
        response = ContentClassificationSchema.parse(parsedResponse)
      } catch (error) {
        logger.warn(`LinkedIn classification attempt ${attempts} failed:`, error)
        if (attempts === maxAttempts) {
          // Return a fallback response
          response = {
            classifications: mixedContent.map((item, i) => ({
              contentIndex: i + 1,
              isReal: "false", // Default to treating all as generated (string instead of boolean)
              confidence: 0.5,
              reasoning: "Classification failed, defaulting to AI-generated"
            })),
            overallAccuracy: 0.5,
            patterns: {
              realContentPatterns: [],
              generatedContentPatterns: ["Classification failed due to timeout or parsing error"],
              suggestions: ["Retry with simplified content", "Check for content quality issues"]
            }
          }
        }
      }
    }

    if (!response) {
      throw new Error("Failed to classify LinkedIn posts after multiple attempts")
    }

    // Calculate actual accuracy
    let correct = 0
    response.classifications.forEach((classification, i) => {
      if (classification.isReal === String(mixedContent[i].isReal)) {
        correct++
      }
    })

    response.overallAccuracy = correct / mixedContent.length

    return response
  }

  protected async generateCharacterImprovements(
    character: InferSelectModel<typeof charactersTable>,
    classification: z.infer<typeof ContentClassificationSchema>,
    platformContent: PlatformContentType,
  ): Promise<z.infer<typeof CharacterImprovementSchema>> {
    const xmlInstructions = zodToXML(CharacterImprovementSchema)
    
    const prompt = `You need to improve the AI character to better match the real user's LinkedIn posts.

<current_character>
${JSON.stringify(
  {
    name: character.name,
    bio: character.bio,
    lore: character.lore,
    topics: character.topics,
    adjectives: character.adjectives,
    style: character.style,
    postExamples: character.postExamples,
  },
  null,
  2,
)}
</current_character>

<classification_results>
Accuracy: ${classification.overallAccuracy} (The AI wants LOWER accuracy, meaning the detective can't tell the difference)

Real Post Patterns:
${classification.patterns.realContentPatterns.join("\n- ")}

Generated Post Patterns:
${classification.patterns.generatedContentPatterns.join("\n- ")}

Suggestions from Analysis:
${classification.patterns.suggestions.join("\n- ")}
</classification_results>

<real_user_info>
Username: ${platformContent.username}
Display Name: ${platformContent.displayName}
Bio: ${platformContent.bio || "No bio available"}

Sample Real Posts:
${platformContent.selectedContent
  .slice(0, 5)
  .map((post, i) => `${i + 1}. ${post}`)
  .join("\n\n---\n\n")}
</real_user_info>

Generate specific improvements to make the AI-generated LinkedIn posts indistinguishable from real ones.
Focus on:
1. Adding specific professional phrases, expressions, or patterns the real user uses
2. Adjusting topics to match their industry focus and professional interests
3. Capturing their unique professional voice and leadership style
4. Adding style guidelines that reflect their LinkedIn writing patterns
5. Including example posts that showcase their typical professional content
6. Understanding their level of formality, use of storytelling, and engagement approach
7. Identifying industry-specific knowledge and perspectives they bring

Be specific and actionable in your improvements, considering LinkedIn's professional context.

${xmlInstructions}`

    const response = await callLLM<string>(prompt, {
      provider: "anthropic",
      modelSize: "large",
      maxTokens: 2500,
      temperature: 0.5,
      apiKey: ANTHROPIC_KEY,
      maxTimeout: 180000,
    })

    if (!response) {
      throw new Error("Failed to generate LinkedIn improvements")
    }

    try {
      const parsedResponse = XMLTextToJSON(response, CharacterImprovementSchema)
      const validatedResponse = CharacterImprovementSchema.parse(parsedResponse)
      return validatedResponse
    } catch (error) {
      logger.error("Failed to parse LinkedIn improvements response:", error)
      throw new Error(`Failed to parse improvements response: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  protected getQualityEvaluationCriteria(): string {
    return `- Professional, authentic language that sounds genuinely human
- Engaging content that would get likes, comments, and shares
- Appropriate length and professional structure
- Clear, coherent messaging with valuable insights
- Avoids generic advice, spam, or artificial-sounding content
- Shows authentic professional personality and voice
- Uses appropriate professional tone and industry knowledge
- Demonstrates thought leadership or valuable perspective
- Includes relevant professional experiences or insights
- Shows understanding of LinkedIn's professional context`
  }

  protected getContentSeparator(): string {
    return "\n\n---\n\n"
  }
}

// =================================================================
// Factory Pattern
// =================================================================

export function createTrainingClient(platform: "twitter" | "linkedin"): PlatformTrainingClient {
  switch (platform) {
    case "twitter":
      return new TwitterTrainingClient()
    case "linkedin":
      return new LinkedInTrainingClient()
    default:
      throw new Error(`Unsupported platform: ${platform}`)
  }
}

// =================================================================
// Backward Compatibility Exports
// =================================================================

// TwitterTrainingClient is already exported above as a class declaration

// Legacy type exports for backward compatibility
export type RefinedTweet = {
  username: string
  twitterName: string
  bio: string | null
  selectedTweets: string[]
}

export type TrainingLoopInput_Legacy = {
  characterId: string
  userId: string
  realTweets: RefinedTweet
  agentId: string
}

// Legacy wrapper function for backward compatibility
export async function runTwitterTrainingLoop(input: TrainingLoopInput_Legacy): Promise<{
  success: boolean
  finalCharacter?: InferSelectModel<typeof charactersTable>
  iterations: any[]
  memoriesCreated: number
  error?: string
}> {
  const client = new TwitterTrainingClient()

  // Convert legacy input to new format
  const modernInput: TrainingLoopInput = {
    characterId: input.characterId,
    userId: input.userId,
    platformContent: {
      username: input.realTweets.username,
      displayName: input.realTweets.twitterName,
      bio: input.realTweets.bio,
      selectedContent: input.realTweets.selectedTweets,
      platform: "twitter" as const,
    },
    agentId: input.agentId,
  }

  return await client.runTrainingLoop(modernInput)
}
