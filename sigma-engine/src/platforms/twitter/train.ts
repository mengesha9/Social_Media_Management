import logger from "@squib/logger"
import { SigmaRuntime } from "../../core/SigmaRuntime"
import { agentsTable, charactersTable, db, eq, InferSelectModel, memoriesTable } from "@squib/db"
import callLLM from "@squib/llm"
import { z } from "zod"
import { MemoryAdapter } from "../../memory/MemoryAdapter"
import { TemporalLearningService } from "../../memory/TemporalLearningService"
import { ContextManager } from "../../memory/context"
import { ANTHROPIC_KEY } from "../../index"
import { startGettingLinkedinProfile, startGettingLinkedinPosts } from "../linkedin/utils"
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

// Input validation schemas
const PlatformContentSchema = z.object({
  username: z.string().min(1, "Username cannot be empty"),
  displayName: z.string().min(1, "Display name cannot be empty"),
  bio: z.string().nullable(),
  selectedContent: z.array(z.string()).min(1, "Selected content cannot be empty"),
  platform: z.enum(["twitter", "linkedin"]),
})

type PlatformContentType = z.infer<typeof PlatformContentSchema>

// Schema for training loop input
const TrainingLoopInputSchema = z.object({
  characterId: z.string().uuid("Invalid character ID format"),
  userId: z.string().uuid("Invalid user ID format"),
  platformContent: PlatformContentSchema,
  agentId: z.string().uuid("Invalid agent ID format"),
  linkedinProfileUrl: z.string().url("Invalid LinkedIn profile URL").optional(),
})

export type TrainingLoopInput = z.infer<typeof TrainingLoopInputSchema>

// LLM response schemas following character.md structure
const ContentGenerationSchema = z.object({
  content: z.array(z.string()).length(10),
  reasoning: z.string(),
})

const ContentClassificationSchema = z.object({
  classifications: z.array(
    z.object({
      contentIndex: z.number(),
      isReal: z.boolean(),
      confidence: z.number().min(0).max(1),
      reasoning: z.string(),
    }),
  ),
  overallAccuracy: z.number().min(0).max(1),
  patterns: z.object({
    realContentPatterns: z.array(z.string()),
    generatedContentPatterns: z.array(z.string()),
    suggestions: z.array(z.string()),
  }),
})

// Character improvement schema aligned with character.md structure
const CharacterImprovementSchema = z.object({
  reasoning: z.string(),
  improvements: z.object({
    bio: z.array(z.string()).optional(),
    lore: z.array(z.string()).optional(),
    adjectives: z.array(z.string()).optional(),
    postExamples: z.array(z.string()).optional(),
    topics: z.array(z.string()).optional(),
    style: z.object({
      all: z.array(z.string()).optional(),
      chat: z.array(z.string()).optional(),
      post: z.array(z.string()).optional(),
    }).optional(),
  }),
  priority: z.number().min(1).max(10).optional(),
  improvementType: z.enum(["style", "topics", "personality", "voice", "examples"]).optional(),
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
    
    if (!profileSuccess && !postsSuccess) {
      logger.error(`Failed to start both LinkedIn scraping jobs for ${profileUrl}:`, {
        profileResult: profileResult.status === 'rejected' ? profileResult.reason : profileResult.value,
        postsResult: postsResult.status === 'rejected' ? postsResult.reason : postsResult.value,
      })
      throw new Error("Failed to start LinkedIn scraping jobs")
    }
    
    if (!profileSuccess) {
      logger.warn(`Failed to start LinkedIn profile scraping for ${profileUrl}, but posts job started successfully`)
    }
    
    if (!postsSuccess) {
      logger.warn(`Failed to start LinkedIn posts scraping for ${profileUrl}, but profile job started successfully`)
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

      // For LinkedIn, check if we have enough content for training
      if (validatedInput.platformContent.platform === "linkedin") {
        if (
          !validatedInput.platformContent.selectedContent ||
          validatedInput.platformContent.selectedContent.length < 5
        ) {
          logger.warn(
            `Insufficient LinkedIn content for training. Need at least 5 posts, got ${validatedInput.platformContent.selectedContent?.length || 0}`,
          )
          return {
            success: false,
            iterations: [],
            memoriesCreated: 0,
            error: `Insufficient LinkedIn content for training. Need at least 5 posts, got ${validatedInput.platformContent.selectedContent?.length || 0}.`,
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

        // Sample 10 real tweets
        const sampledRealContent = validatedInput.platformContent.selectedContent.slice(0, 10)

        // Mix and classify tweets
        logger.info(`Iteration ${i + 1}: Mixing and classifying 20 tweets (10 real + 10 generated)`)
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
          improvements: improvements || { 
            reasoning: "No improvements needed", 
            improvements: {} 
          },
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
    
    const characterData = JSON.stringify(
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
    )

    const exampleTweets = platformContent.selectedContent
      .slice(0, 10)
      .map((tweet, i) => (i + 1) + ". " + tweet)
      .join("\n")

    const prompt = "You are tasked with generating tweets that match the style and voice of " + character.name + ".\n\n" +
      "<character>\n" +
      characterData + "\n" +
      "</character>\n\n" +
      "<target_user>\n" +
      "Username: " + platformContent.username + "\n" +
      "Display Name: " + platformContent.displayName + "\n" +
      "Bio: " + (platformContent.bio || "No bio available") + "\n" +
      "</target_user>\n\n" +
      "<example_tweets>\n" +
      exampleTweets + "\n" +
      "</example_tweets>\n\n" +
      "Generate 10 tweets that could have been written by this user. The tweets should:\n" +
      "1. Match their writing style, tone, and voice\n" +
      "2. Cover similar topics to what they normally tweet about\n" +
      "3. Use similar language patterns and expressions\n" +
      "4. Be the appropriate length for their typical tweets\n" +
      "5. Feel authentic and natural, not forced or artificial\n\n" +
      "Think carefully about what makes their tweets unique and replicate those patterns."

    const response = await callLLM<z.infer<typeof ContentGenerationSchema>>(prompt, {
      provider: "anthropic",
      modelSize: "large",
      maxTokens: 5000,
      temperature: 0.8,
      apiKey: ANTHROPIC_KEY,
      zodSchema: ContentGenerationSchema,
      maxTimeout: 180000,
    })

    return response?.content || []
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

    const mixedTweets = mixedContent.map((item, i) => (i + 1) + ". " + item.content).join("\n")
    
    const prompt = "You are a detective trying to identify which tweets are real and which are AI-generated.\n\n" +
      "<character_info>\n" +
      "The AI is trying to imitate tweets from a user named " + character.name + ".\n" +
      "</character_info>\n\n" +
      "<mixed_tweets>\n" +
      mixedTweets + "\n" +
      "</mixed_tweets>\n\n" +
      "For each tweet, determine if it's REAL (written by the actual user) or GENERATED (written by AI).\n" +
      "Analyze patterns like:\n" +
      "- Writing style and voice consistency\n" +
      "- Topic authenticity\n" +
      "- Natural vs artificial language\n" +
      "- Typical tweet structure and length\n" +
      "- Unique expressions or patterns\n\n" +
      "Be thorough in your analysis and provide confidence scores for each classification.\n\n" +
      "IMPORTANT:\n" +
      "- For isReal field: Use the boolean value true if the content is REAL, or false if it's GENERATED. These MUST be boolean values, not string values.\n" +
      "- Confidence scores must be decimal values between 0 and 1 (e.g., 0.85 for 85% confidence, 0.92 for 92% confidence)\n" +
      "- Overall accuracy must also be a decimal between 0 and 1 (e.g., 0.75 for 75% accuracy)\n\n" +
      xmlInstructions

    const response = await callLLM<z.infer<typeof ContentClassificationSchema>>(prompt, {
      provider: "anthropic",
      modelSize: "large",
      maxTokens: 3000,
      temperature: 0.3,
      apiKey: ANTHROPIC_KEY,
      zodSchema: ContentClassificationSchema,
      maxTimeout: 240000,
    })

    if (!response) {
      throw new Error("Failed to classify tweets")
    }

    // Calculate actual accuracy
    let correct = 0
    response.classifications.forEach((classification: any, i: number) => {
      if (classification.isReal === mixedContent[i].isReal) {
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
    
    const characterData = JSON.stringify(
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
    )
    
    const realPatterns = classification.patterns.realContentPatterns.join("\n- ")
    const generatedPatterns = classification.patterns.generatedContentPatterns.join("\n- ")
    const suggestions = classification.patterns.suggestions.join("\n- ")
    
    const sampleTweets = platformContent.selectedContent
      .slice(0, 5)
      .map((tweet, i) => (i + 1) + ". " + tweet)
      .join("\n")
    
    const prompt = "You need to improve the AI character to better match the real user's tweets.\n\n" +
      "<current_character>\n" +
      characterData + "\n" +
      "</current_character>\n\n" +
      "<classification_results>\n" +
      "Accuracy: " + classification.overallAccuracy + " (The AI wants LOWER accuracy, meaning the detective can't tell the difference)\n\n" +
      "Real Tweet Patterns:\n" +
      realPatterns + "\n\n" +
      "Generated Tweet Patterns:\n" +
      generatedPatterns + "\n\n" +
      "Suggestions from Analysis:\n" +
      suggestions + "\n" +
      "</classification_results>\n\n" +
      "<real_user_info>\n" +
      "Username: " + platformContent.username + "\n" +
      "Display Name: " + platformContent.displayName + "\n" +
      "Bio: " + (platformContent.bio || "No bio available") + "\n\n" +
      "Sample Real Tweets:\n" +
      sampleTweets + "\n" +
      "</real_user_info>\n\n" +
      "Generate specific improvements to make the AI-generated tweets indistinguishable from real ones.\n" +
      "Focus on:\n" +
      "1. Adding specific phrases, expressions, or patterns the real user uses\n" +
      "2. Adjusting topics to match what they actually tweet about\n" +
      "3. Capturing their unique voice and personality\n" +
      "4. Adding style guidelines that reflect their Twitter writing patterns\n" +
      "5. Including example tweets that showcase their typical content\n" +
      "6. Understanding their level of formality, use of humor, and engagement approach\n" +
      "7. Identifying specific interests, opinions, and perspectives they bring\n\n" +
      "Be specific and actionable in your improvements, considering Twitter's casual and conversational context."

    const response = await callLLM<z.infer<typeof CharacterImprovementSchema>>(prompt, {
      provider: "anthropic",
      modelSize: "large",
      maxTokens: 2500,
      temperature: 0.5,
      apiKey: ANTHROPIC_KEY,
      zodSchema: CharacterImprovementSchema,
      maxTimeout: 120000,
    })

    if (!response) {
      throw new Error("Failed to generate Twitter improvements")
    }

    return response
  }

  protected getQualityEvaluationCriteria(): string {
    return "- Natural, authentic language that sounds human\n" +
      "- Engaging content that would get likes/retweets\n" +
      "- Appropriate length and structure\n" +
      "- Clear, coherent messaging\n" +
      "- Avoids spam, promotion, or artificial-sounding language\n" +
      "- Shows personality and voice\n" +
      "- Uses appropriate tone and style"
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
    const characterData = JSON.stringify(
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
    )

    // Don't use hardcoded content - generate posts based on character
    const prompt = `You are tasked with generating LinkedIn posts that match the style and voice of ${character.name}.

<character>
${characterData}
</character>

Generate 10 LinkedIn posts that could have been written by this character. The posts should:
1. Match their professional writing style, tone, and voice from their bio and lore
2. Cover topics from their topics array: ${character.topics?.join(", ") || "general professional topics"}
3. Use the adjectives to guide tone: ${character.adjectives?.join(", ") || "professional, thoughtful"}
4. Follow the style guidelines: ${JSON.stringify(character.style?.post || [])}
5. Be appropriate length for LinkedIn (typically 150-300 words)
6. Include professional insights, storytelling, or thought leadership elements
7. Feel authentic and natural, maintaining their unique professional voice
8. Use appropriate LinkedIn formatting (line breaks, emojis if appropriate, hashtags if relevant)

Focus on creating authentic professional content that reflects their expertise and personality.`

    const response = await callLLM<z.infer<typeof ContentGenerationSchema>>(prompt, {
      provider: "anthropic",
      modelSize: "large",
      maxTokens: 3000,
      temperature: 0.8,
      apiKey: ANTHROPIC_KEY,
      zodSchema: ContentGenerationSchema,
      maxTimeout: 180000,
    })

    return response?.content || []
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

    const mixedPosts = mixedContent.map((item, i) => `${i + 1}. ${item.content}`).join("\n\n---\n\n")
    
    const prompt = `You are a detective trying to identify which LinkedIn posts are real and which are AI-generated.

<character_info>
The AI is trying to imitate LinkedIn posts from a professional named ${character.name}.
</character_info>

<mixed_posts>
${mixedPosts}
</mixed_posts>

For each post, determine if it's REAL (written by the actual user) or GENERATED (written by AI).
Analyze patterns like:
- Professional writing style and voice consistency
- Topic authenticity and industry knowledge
- Natural vs artificial language and expression
- Typical LinkedIn post structure and formatting
- Unique professional perspectives and experiences
- Authentic personal insights vs generic content
- Use of specific professional terminology and current industry trends
- Engagement patterns (questions, calls to action, storytelling, etc.)

Be thorough in your analysis and provide confidence scores for each classification.

IMPORTANT:
- For isReal field: Use the boolean value true if the content is REAL, or false if it's GENERATED. These MUST be boolean values, not string values.
- Confidence scores must be decimal values between 0 and 1 (e.g., 0.85 for 85% confidence, 0.92 for 92% confidence)
- Overall accuracy must also be a decimal between 0 and 1 (e.g., 0.75 for 75% accuracy)`

    const response = await callLLM<z.infer<typeof ContentClassificationSchema>>(prompt, {
      provider: "anthropic",
      modelSize: "large",
      maxTokens: 4000,
      temperature: 0.3,
      apiKey: ANTHROPIC_KEY,
      zodSchema: ContentClassificationSchema,
      maxTimeout: 300000,
    })

    if (!response) {
      throw new Error("Failed to classify LinkedIn posts")
    }

    // Calculate actual accuracy
    let correct = 0
    response.classifications.forEach((classification: any, i: number) => {
      if (classification.isReal === mixedContent[i].isReal) {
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
    const characterData = JSON.stringify(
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
    )
    
    const realPatterns = classification.patterns.realContentPatterns.join("\n- ")
    const generatedPatterns = classification.patterns.generatedContentPatterns.join("\n- ")
    const suggestions = classification.patterns.suggestions.join("\n- ")
    
    const samplePosts = platformContent.selectedContent
      .slice(0, 5)
      .map((post, i) => `${i + 1}. ${post}`)
      .join("\n\n---\n\n")
    
    const prompt = `You need to improve the AI character to better match the real user's LinkedIn posts.

<current_character>
${characterData}
</current_character>

<classification_results>
Accuracy: ${classification.overallAccuracy} (The AI wants LOWER accuracy, meaning the detective can't tell the difference)

Real Post Patterns:
${realPatterns}

Generated Post Patterns:
${generatedPatterns}

Suggestions from Analysis:
${suggestions}
</classification_results>

<real_user_info>
Username: ${platformContent.username}
Display Name: ${platformContent.displayName}
Bio: ${platformContent.bio || "No bio available"}

Sample Real Posts:
${samplePosts}
</real_user_info>

Generate specific improvements to make the AI-generated LinkedIn posts indistinguishable from real ones.
Focus on:
1. Adding specific phrases, expressions, or patterns the real user uses
2. Adjusting topics to match their professional interests and expertise areas
3. Capturing their unique professional voice and personality
4. Adding style guidelines that reflect their LinkedIn writing patterns
5. Including example posts that showcase their typical content
6. Understanding their level of formality, industry knowledge, and engagement approach
7. Identifying specific professional interests, opinions, and perspectives they bring
8. Capturing their storytelling approach and how they share experiences
9. Understanding their thought leadership style and expertise areas
10. Matching their use of professional terminology and industry insights

Be specific and actionable in your improvements, considering LinkedIn's professional context.`

    const response = await callLLM<z.infer<typeof CharacterImprovementSchema>>(prompt, {
      provider: "anthropic",
      modelSize: "large",
      maxTokens: 2500,
      temperature: 0.5,
      apiKey: ANTHROPIC_KEY,
      zodSchema: CharacterImprovementSchema,
      maxTimeout: 120000,
    })

    if (!response) {
      throw new Error("Failed to generate LinkedIn improvements")
    }

    return response
  }

  protected getQualityEvaluationCriteria(): string {
    return "- Professional, authentic language that sounds genuinely human\n" +
      "- Engaging content that would get likes, comments, and shares\n" +
      "- Appropriate length and professional structure\n" +
      "- Clear, coherent messaging with valuable insights\n" +
      "- Avoids generic advice, spam, or artificial-sounding content\n" +
      "- Shows authentic professional personality and voice\n" +
      "- Uses appropriate professional tone and industry knowledge\n" +
      "- Demonstrates thought leadership or valuable perspective\n" +
      "- Includes relevant professional experiences or insights\n" +
      "- Shows understanding of LinkedIn's professional context"
  }

  protected getContentSeparator(): string {
    return "\n\n---\n\n"
  }

  /**
   * Main training loop entry point with comprehensive validation
   * Overrides parent to implement proper LinkedIn refinement flow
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

      logger.info(`Starting LinkedIn training refinement loop for character ${validatedInput.characterId}:`, {
        characterId: validatedInput.characterId,
        userId: validatedInput.userId,
        agentId: validatedInput.agentId,
        platform: validatedInput.platformContent.platform,
        contentCount: validatedInput.platformContent.selectedContent.length
      })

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

      // Fetch the character
      const character = await db.query.charactersTable.findFirst({
        where: eq(charactersTable.id, validatedInput.characterId),
      })

      if (!character) {
        throw new Error(`Character ${validatedInput.characterId} not found`)
      }

      // Initialize character if empty - create initial character file
      if (!character.bio || character.bio.length === 0) {
        logger.info(`Initializing character ${validatedInput.characterId} with LinkedIn-specific content`)
        
        // Create initial character based on user's LinkedIn data
        const initialCharacter = await this.createInitialCharacterFile(character, validatedInput.platformContent)
        
        // Update character in database
        await db
          .update(charactersTable)
          .set({
            bio: initialCharacter.bio,
            lore: initialCharacter.lore,
            topics: initialCharacter.topics,
            adjectives: initialCharacter.adjectives,
            style: initialCharacter.style,
            postExamples: initialCharacter.postExamples,
          })
          .where(eq(charactersTable.id, validatedInput.characterId))
          
        logger.info(`Character ${validatedInput.characterId} initialized successfully`)
      }

      // Refetch updated character
      const updatedCharacter = await db.query.charactersTable.findFirst({
        where: eq(charactersTable.id, validatedInput.characterId),
      })

      if (!updatedCharacter) {
        throw new Error(`Character ${validatedInput.characterId} not found after initialization`)
      }

      let currentCharacter = { ...updatedCharacter }
      let memoriesCreated = 0

      const agentId = validatedInput.agentId
      if (!agentId) {
        throw new Error("Agent ID is required for training")
      }

      logger.info(`Starting LinkedIn refinement loop for character ${validatedInput.characterId}`)

      // Run up to 5 iterations or until accuracy is low enough
      const MAX_ITERATIONS = 5
      const TARGET_ACCURACY = 0.6 // We want the LLM to be only 60% accurate

      // Prepare real content sampling strategy
      const allRealPosts = validatedInput.platformContent.selectedContent
      const totalRealPosts = allRealPosts.length
      
      logger.info(`Available real posts for training: ${totalRealPosts}`)
      
      // If we have fewer than 10 posts total, we'll need to use what we have
      const postsPerIteration = Math.min(10, totalRealPosts)
      
      // Create rotation strategy - shuffle posts and divide into batches
      const shuffledPosts = [...allRealPosts].sort(() => Math.random() - 0.5)
      const postBatches: string[][] = []
      
      // Create enough batches for all iterations, rotating if necessary
      for (let i = 0; i < MAX_ITERATIONS; i++) {
        const startIndex = (i * postsPerIteration) % totalRealPosts
        const batch: string[] = []
        
        // Fill batch with posts, wrapping around if necessary
        for (let j = 0; j < postsPerIteration; j++) {
          const postIndex = (startIndex + j) % totalRealPosts
          batch.push(shuffledPosts[postIndex])
        }
        
        postBatches.push(batch)
        logger.info(`Iteration ${i + 1} will use ${batch.length} real posts (indices ${startIndex} to ${(startIndex + postsPerIteration - 1) % totalRealPosts})`)
      }

      for (let i = 0; i < MAX_ITERATIONS; i++) {
        logger.info(`Running LinkedIn refinement iteration ${i + 1}/${MAX_ITERATIONS}`)

        // Generate posts using current character (not hardcoded content)
        logger.info(`Iteration ${i + 1}: Generating 10 LinkedIn posts using character file`)
        const generatedContent = await this.generateContent(
          currentCharacter,
          validatedInput.platformContent, // This is only used for user info, not content generation
        )

        // Use rotated real posts for this iteration
        const sampledRealContent = postBatches[i]
        logger.info(`Iteration ${i + 1}: Using ${sampledRealContent.length} real posts for comparison`)

        // Mix and classify posts
        logger.info(`Iteration ${i + 1}: Mixing and classifying ${generatedContent.length + sampledRealContent.length} posts (${sampledRealContent.length} real + ${generatedContent.length} generated)`)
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
          improvements: improvements || { 
            reasoning: "No improvements needed", 
            improvements: {} 
          },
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
        `LinkedIn training loop completed after ${this.iterations.length} iterations. Created ${memoriesCreated} memories.`,
      )

      return {
        success: true,
        finalCharacter: currentCharacter,
        iterations: this.iterations,
        memoriesCreated,
      }
    } catch (error) {
      logger.error(`LinkedIn training loop failed:`, error)
      return {
        success: false,
        iterations: this.iterations,
        memoriesCreated: 0,
        error: error instanceof Error ? error.message : "Unknown error",
      }
    }
  }

  /**
   * Create initial character file based on user's LinkedIn data
   */
  private async createInitialCharacterFile(
    character: InferSelectModel<typeof charactersTable>,
    platformContent: PlatformContentType,
  ): Promise<InferSelectModel<typeof charactersTable>> {
    logger.info(`Creating initial character file for LinkedIn user: ${platformContent.displayName}`)

    const samplePosts = platformContent.selectedContent
      .slice(0, 10)
      .map((post, i) => `${i + 1}. ${post}`)
      .join("\n\n")

    const InitialCharacterSchema = z.object({
      bio: z.array(z.string()).min(1),
      lore: z.array(z.string()).min(1),
      topics: z.array(z.string()).min(3),
      adjectives: z.array(z.string()).min(3),
      style: z.object({
        all: z.array(z.string()).min(1),
        chat: z.array(z.string()).min(1),
        post: z.array(z.string()).min(1),
      }),
      postExamples: z.array(z.string()).min(3),
    })

    const prompt = `Create an initial character file for a LinkedIn professional based on their posts.

<user_info>
Username: ${platformContent.username}
Display Name: ${platformContent.displayName}
Bio: ${platformContent.bio || "No bio available"}
</user_info>

<sample_posts>
${samplePosts}
</sample_posts>

Analyze their posts and create a character file with:

1. **Bio**: 2-3 sentences describing who they are professionally
2. **Lore**: 3-5 background facts about their professional journey, expertise, and experiences
3. **Topics**: 5-8 professional topics they care about and post about
4. **Adjectives**: 5-7 adjectives that describe their professional personality and tone
5. **Style**: Writing style guidelines for all content, chat responses, and posts
6. **PostExamples**: 5-7 example posts that capture their typical content style

Focus on:
- Professional expertise and industry knowledge
- Communication style and tone
- Topics of interest and thought leadership areas
- Level of formality and engagement approach
- Storytelling patterns and content types
- Professional values and perspectives`

    const response = await callLLM<z.infer<typeof InitialCharacterSchema>>(prompt, {
      provider: "anthropic",
      modelSize: "large",
      maxTokens: 2500,
      temperature: 0.7,
      apiKey: ANTHROPIC_KEY,
      zodSchema: InitialCharacterSchema,
      maxTimeout: 180000,
    })

    if (!response) {
      throw new Error("Failed to create initial character file")
    }

    return {
      ...character,
      bio: response.bio,
      lore: response.lore,
      topics: response.topics,
      adjectives: response.adjectives,
      style: response.style,
      postExamples: response.postExamples,
    }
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
      throw new Error("Unsupported platform: " + platform)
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
