import { PlatformPost } from "../PlatformClient"
import logger from "@squib/logger"
import { decryptToken } from "@squib/encryption"
import { FullLinkedinAgent } from "../../types/agent"
import {
  actionsTable,
  charactersTable,
  db,
  InferSelectModel,
  LinkedinAgentSettings,
  LinkedInCredentials,
} from "@squib/db"
import { draftLinkedInPost, sendLinkedInTextPost } from "./utils"
import { MemoryAdapter } from "../../memory/MemoryAdapter"
import { ContextManager } from "../../memory/context"
import { Memory } from "../../memory/types"
import { BaseMemoryContext } from "../../memory/context-types"
import {
  createLinkedInPostMetadata,
  updateMetadataOnExecution,
  extractMemoryContextMetrics,
} from "../../memory/metadata-utils"
import callLLM from "@squib/llm"
import z from "zod"
import { ANTHROPIC_KEY, agentManager } from "../../index"
import { CONFIG } from "sigma-engine/src/config"
import { SigmaRuntime } from "../../core/SigmaRuntime"

type UserContentInput = {
  type: "string" | "image" | "url" | "document"
  content: string
  filename?: string // For documents
  url?: string // For URLs
}

export class LinkedInPostClient {
  private postingInterval: NodeJS.Timeout | null = null
  private agentData: FullLinkedinAgent
  private agentSettings: LinkedinAgentSettings
  private credentials: LinkedInCredentials
  private isPosting: boolean = false
  private personSub: string = ""
  private isAuthenticated: boolean = false
  private memoryAdapter: MemoryAdapter | null = null
  private contextManager: ContextManager | null = null
  private runtime: SigmaRuntime

  constructor(agentData: FullLinkedinAgent, runtime: SigmaRuntime) {
    this.agentData = agentData
    this.agentSettings = agentData.settings.settings
    this.credentials = agentData.credentials.data
    this.runtime = runtime
  }

  /**
   * Initialize the post client with user information
   */
  async initialize(personSub: string): Promise<void> {
    this.personSub = personSub
    this.isAuthenticated = true

    // Initialize memory system
    try {
      this.memoryAdapter = new MemoryAdapter()
      this.contextManager = new ContextManager()
      logger.info("Memory system initialized for LinkedIn post client")
    } catch (error) {
      logger.error("Failed to initialize memory system:", error)
      // Continue without memory system as fallback
    }
  }

  /**
   * Come up with a new linkedin post
   */
  async createPost(): Promise<PlatformPost | null> {
    this.ensureAuthenticated()
    if (this.isPosting) {
      logger.warn("Skipping LinkedIn post - already posting")
      return null
    }
    this.isPosting = true

    try {
      logger.info("Creating LinkedIn post")

      const { post: content, variations, thought } = await this.handleCreatePost()

      // Store post decision as memory for learning purposes
      const memoryId = await this.storePostDecisionMemory(content)

      if (this.agentSettings.postBehavior === "auto") {
        if (!this.credentials.accessToken || this.credentials.accessToken.trim() === "") {
          throw new Error("LinkedIn access token is not configured")
        }

        const decryptedToken = decryptToken(this.credentials.accessToken)

        if (!decryptedToken || decryptedToken.trim() === "") {
          throw new Error("Failed to decrypt LinkedIn access token or token is empty")
        }

        const posted = await sendLinkedInTextPost(content, this.personSub, decryptedToken)
        const autoActionResult = await db
          .insert(actionsTable)
          .values({
            agentId: this.agentData.id,
            client: "linkedin",
            type: "post",
            status: "approved",
            data: {
              client: "linkedin",
              type: "post",
              content: content,
              url: posted.url,
              variations: variations,
              originalVersion: {
                post: content,
                thought: thought,
                style: "original",
                objectives: ["Primary version following character voice and guidelines"],
              },
            },
          })
          .returning({ id: actionsTable.id })

        // Update memory to mark as executed
        if (memoryId) {
          await this.updatePostMemoryAsExecuted(memoryId, autoActionResult[0].id, true, posted)
        }

        return posted
      } else if (this.agentSettings.postBehavior === "approval") {
        const pendingActionResult = await db
          .insert(actionsTable)
          .values({
            agentId: this.agentData.id,
            client: "linkedin",
            type: "post",
            status: "pending",
            data: {
              client: "linkedin",
              type: "post",
              content: content,
              variations: variations,
              originalVersion: {
                post: content,
                thought: thought,
                style: "original",
                objectives: ["Primary version following character voice and guidelines"],
              },
            },
          })
          .returning({ id: actionsTable.id })

        // Store memory ID mapping for later use in approval/rejection
        if (memoryId) {
          await this.runtime.setCache(
            `action_memory_${pendingActionResult[0].id}`,
            memoryId,
            new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
          )
        }

        logger.debug(
          `LinkedIn post queued for approval with action ID ${pendingActionResult[0].id}`,
        )
        return null
      } else {
        logger.error("Posting is disabled or behavior value is invalid, stopping client")
        this.stop()
        return null
      }
    } catch (error) {
      logger.error("Failed to create LinkedIn post:", error)
      throw error
    } finally {
      this.isPosting = false
    }
  }

  /**
   * Generate post content using AI
   */
  async handleCreatePost(
    userContent?: UserContentInput,
  ): Promise<{ post: string; variations: any[]; thought: string }> {
    try {
      const character = this.agentData.character
      if (!character) {
        throw new Error("No character data available for agent")
      }

      // Handle non-string content types (not implemented yet)
      if (userContent && userContent.type !== "string") {
        logger.warn(`Content type "${userContent.type}" is not supported yet`)
        return { post: "", variations: [], thought: "" }
      }

      // Get temporal learning service and context-aware memory service
      const temporalService = agentManager.getTemporalLearningService()
      const contextAwareMemoryService = temporalService.getContextAwareMemoryService()

      // Select topic and adjective for context
      const selectedTopic =
        character.topics?.[Math.floor(Math.random() * character.topics.length)] || undefined
      const selectedAdjective =
        character.adjectives?.[Math.floor(Math.random() * character.adjectives.length)] || undefined

      // Build memory context for retrieval
      const memoryContext: BaseMemoryContext = {
        platform: "linkedin",
        actionType: "post",
        agentId: this.agentData.id,
        characterId: this.agentData.characterId ?? undefined,
        topic: selectedTopic,
        adjective: selectedAdjective,
        userContent: userContent?.content,
      }

      // Get categorized memories using the new service
      const memoryResponse = await contextAwareMemoryService.getDefaultMemoryContext(memoryContext)

      // Determine if we should use all topics and adjectives for user content
      let useAllTopicsAndAdjectives = false
      if (userContent?.type === "string") {
        // User provided content - use all topics and adjectives
        useAllTopicsAndAdjectives = true
      }

      // LinkedIn posts can be longer than Twitter
      const maxLength = 3000
      const minLength = 150

      const postSchema = z.object({
        post: z.string(),
        thought: z.string(),
        rulesApplied: z.array(z.string()).optional(),
        avoidedPatterns: z.array(z.string()).optional(),
      })

      const variationsSchema = z.object({
        original: z.object({
          post: z.string(),
          thought: z.string(),
          rulesApplied: z.array(z.string()).optional(),
          avoidedPatterns: z.array(z.string()).optional(),
          style: z.string().optional(),
          objectives: z.array(z.string()).optional(),
        }),
        variations: z.array(
          z.object({
            post: z.string(),
            thought: z.string(),
            style: z.string().optional(),
            objectives: z.array(z.string()).optional(),
            lengthType: z.enum(["shorter", "standard", "longer"]).optional(),
          }),
        ),
      })

      let generatedPost: string = ""
      let thought: string = ""
      let rulesApplied: string[] = []
      let avoidedPatterns: string[] = []
      let variations: any[] = []
      let retryCount = 0
      const maxRetries = 5
      let success = false

      // First generate the original post
      while (retryCount < maxRetries && !success) {
        try {
          // Create enhanced prompt with structured memory context
          const prompt = this.buildEnhancedPostGenerationPrompt(
            character,
            memoryResponse.categorizedMemories,
            selectedTopic ?? null,
            selectedAdjective ?? null,
            useAllTopicsAndAdjectives,
            userContent?.content,
            minLength,
            maxLength,
          )

          // Generate post using LLM
          const response = await callLLM<z.infer<typeof postSchema>>(prompt, {
            apiKey: ANTHROPIC_KEY,
            provider: "anthropic",
            modelSize: "large",
            maxTokens: 6000,
            temperature: 0.8,
            zodSchema: postSchema,
          })

          if (!response || !response.post || !response.thought) {
            logger.warn("Invalid response format from LLM", response)
            throw new Error("Invalid response format from LLM")
          }

          generatedPost = response.post.trim()
          thought = response.thought.trim()
          rulesApplied = response.rulesApplied || []
          avoidedPatterns = response.avoidedPatterns || []

          // Validate post length
          if (generatedPost.length >= minLength && generatedPost.length <= maxLength) {
            success = true
            break // Success!
          } else {
            retryCount++
            logger.warn(
              `Post length validation failed (${generatedPost.length} chars). Retry ${retryCount}/${maxRetries}`,
            )
            if (retryCount >= maxRetries) {
              throw new Error(
                `Failed to generate post within length constraints after ${maxRetries} attempts. Last attempt: ${generatedPost.length} characters (min: ${minLength}, max: ${maxLength})`,
              )
            }
          }
        } catch (error) {
          retryCount++
          logger.warn(`Post generation attempt ${retryCount} failed:`, error)
          // wait a few seconds before retrying
          await new Promise((resolve) =>
            setTimeout(resolve, Math.floor(Math.random() * 3000) + 2000),
          )
          if (retryCount >= maxRetries) {
            throw new Error(`Failed to generate post after ${maxRetries} attempts: ${error}`)
          }
        }
      }

      // Check if we successfully generated a valid post
      if (!success) {
        throw new Error("Failed to generate a valid post within retry limits")
      }

      // Now generate variations
      try {
        const variationsPrompt = this.buildVariationsPrompt(
          character,
          generatedPost,
          thought,
          selectedTopic ?? null,
          selectedAdjective ?? null,
          minLength,
          maxLength,
        )

        const variationsResponse = await callLLM<z.infer<typeof variationsSchema>>(
          variationsPrompt,
          {
            apiKey: ANTHROPIC_KEY,
            provider: "anthropic",
            modelSize: "large",
            maxTokens: 8000,
            maxTimeout: 30000,
            temperature: 0.9,
            zodSchema: variationsSchema,
          },
        )

        if (variationsResponse && variationsResponse.variations) {
          variations = variationsResponse.variations
          logger.debug(`Generated ${variations.length} variations for LinkedIn post`)
        }
      } catch (error) {
        logger.warn("Failed to generate variations, continuing with original post only:", error)
      }

      // Store the generated post in memory for future reference
      if (this.memoryAdapter) {
        try {
          await this.memoryAdapter.createMemory({
            agentId: this.agentData.id,
            type: "interaction",
            content: {
              text: generatedPost,
            },
            context: {
              platform: "linkedin",
              id: `linkedin_posts_${this.agentData.id}`,
              type: "user_interaction",
              metadata: {
                postType: "original",
                characterName: character.name,
              },
            },
            metadata: {
              platform: "linkedin",
              postType: "original",
              characterName: character.name,
              generatedAt: new Date().toISOString(),
              selectedTopic: selectedTopic,
              selectedAdjective: selectedAdjective,
              userProvidedContent: userContent?.content || null,
              thought: thought,
              retryCount: retryCount,
              finalLength: generatedPost.length,
              // NEW: Store clustering insights
              rulesApplied: rulesApplied,
              avoidedPatterns: avoidedPatterns,
              appliedRulesCount: memoryResponse.contextMetrics.categoriesPopulated,
              memoryContextSize: memoryResponse.contextMetrics.totalMemoriesRetrieved,
              weightingInsights: memoryResponse.contextMetrics.retrievalTimeMs,
              // Store variations
              variations: variations.map((v) => ({
                post: v.post,
                thought: v.thought,
                style: v.style,
                objectives: v.objectives,
                lengthType: v.lengthType,
              })),
              originalVersion: {
                post: generatedPost,
                thought: thought,
                style: "original",
                objectives: ["Primary version following character voice and guidelines"],
              },
            },
          })
        } catch (error) {
          logger.warn("Failed to store post in memory:", error)
        }
      }

      logger.info(`${this.agentData.id} generated LinkedIn post successfully: ${generatedPost}`)
      logger.debug("Generated LinkedIn post successfully", {
        length: generatedPost.length,
        topic: selectedTopic,
        adjective: selectedAdjective,
        thought: thought,
        retries: retryCount,
        rulesApplied: rulesApplied.length,
        avoidedPatterns: avoidedPatterns.length,
      })

      return { post: generatedPost, variations, thought }
    } catch (error) {
      logger.error("Failed to generate LinkedIn post:", error)
      throw error
    }
  }

  /**
   * Build prompt for generating variations of the original post
   */
  private buildVariationsPrompt(
    character: InferSelectModel<typeof charactersTable>,
    originalPost: string,
    originalThought: string,
    selectedTopic: string | null,
    selectedAdjective: string | null,
    minLength: number,
    maxLength: number,
  ): string {
    const characterName = character.name

    return `You are ${characterName}. You've just created this LinkedIn post:

<original_post>
${originalPost}
</original_post>

<original_thought>
${originalThought}
</original_thought>

Now create 4 variations of this post that maintain the same core message but offer different approaches:

1. A shorter, more concise version (${Math.floor(minLength * 0.8)}-${Math.floor(maxLength * 0.5)} chars)
2. A standard variation with slightly different wording and perspective
3. A longer, more detailed version (up to ${maxLength} chars)
4. An alternative angle or framing of the same topic

<requirements>
- Each variation must stay true to ${characterName}'s voice and character
- Maintain the core message and intent of the original post
- LinkedIn posts can be longer and more professional than Twitter
- Ensure each variation feels natural and not forced
- Include proper formatting (line breaks, paragraphs) for readability
- Provide distinct value - not just minor word changes
- Include metadata about the style and objectives of each variation
</requirements>

Create variations that give the user meaningful options to choose from.`
  }

  /**
   * Build enhanced prompt with structured memory context
   */
  private buildEnhancedPostGenerationPrompt(
    character: InferSelectModel<typeof charactersTable>,
    categorizedMemories: any,
    selectedTopic: string | null,
    selectedAdjective: string | null,
    useAllTopicsAndAdjectives: boolean,
    userContent?: string,
    minLength?: number,
    maxLength?: number,
  ): string {
    const bioText = Array.isArray(character.bio) ? character.bio.join(" ") : character.bio
    const loreText = character.lore?.join(" ") || ""

    // Handle topics and adjectives based on mode
    let topicsText: string
    let adjectivesText: string
    let focusInstruction: string

    if (useAllTopicsAndAdjectives) {
      topicsText = character.topics?.join(", ") || ""
      adjectivesText = character.adjectives?.join(", ") || ""
      focusInstruction = userContent
        ? `Create a post about: "${userContent}". Use your expertise and perspective to provide valuable insights on this topic.`
        : "Create a post on any topic that interests you."
    } else {
      topicsText = selectedTopic || ""
      adjectivesText = selectedAdjective || ""
      focusInstruction = `Create a post about "${selectedTopic}" with a ${selectedAdjective} tone/perspective.`
    }

    const postExamples = character.postExamples?.slice(0, 3).join("\n- ") || ""

    // Get style guidelines
    const styleAll = character.style?.all?.join(", ") || ""
    const stylePost = character.style?.post?.join(", ") || ""

    // Build context sections from structured context
    const structuredContext = categorizedMemories.structuredContext
    const contextSections = []

    if (structuredContext?.recentSuccesses?.length > 0) {
      contextSections.push(`<recent_successes>
${structuredContext.recentSuccesses.join("\n")}
</recent_successes>`)
    }

    if (structuredContext?.avoidancePatterns?.length > 0) {
      contextSections.push(`<avoidance_patterns>
${structuredContext.avoidancePatterns.join("\n")}
</avoidance_patterns>`)
    }

    if (structuredContext?.userPreferences?.length > 0) {
      contextSections.push(`<user_preferences>
${structuredContext.userPreferences.join("\n")}
</user_preferences>`)
    }

    if (structuredContext?.topicInsights?.length > 0) {
      contextSections.push(`<topic_insights>
${structuredContext.topicInsights.join("\n")}
</topic_insights>`)
    }

    // Build applicable rules section
    const applicableRulesText =
      categorizedMemories.applicableRules.length > 0
        ? categorizedMemories.applicableRules
            .slice(0, 5)
            .map((rule: any) => `- ${rule.condition}: ${rule.action} (priority: ${rule.priority})`)
            .join("\n")
        : "No specific rules apply to this context"

    return `You are ${character.name}, creating a LinkedIn post that reflects your unique voice and perspective.

<character>
<name>${character.name}</name>
<bio>${bioText}</bio>
<lore>${loreText}</lore>
<topics>${topicsText}</topics>
<adjectives>${adjectivesText}</adjectives>
<style_guidelines>${styleAll} ${stylePost}</style_guidelines>
</character>

<post_examples>
${postExamples}
</post_examples>

${contextSections.join("\n\n")}

<applicable_rules>
${applicableRulesText}
</applicable_rules>

<task>
${focusInstruction}
</task>

<requirements>
- Write a LinkedIn post in ${character.name}'s voice and style
- The post should be engaging, professional, and authentic to the character
- Follow the applicable rules and avoid patterns mentioned in avoidance_patterns
- Use insights from your bio, lore, and areas of expertise
- Length: ${minLength}-${maxLength} characters (LinkedIn allows longer posts)
- Focus on providing value, insights, or thought-provoking content
- Consider using line breaks and formatting for readability
- Apply the rules listed above and avoid the patterns mentioned
- Track which rules you applied and which patterns you avoided
</requirements>

Respond with your post, thought process, and metadata about rules applied and patterns avoided.`
  }

  /**
   * Send a post directly (for approved actions)
   */
  async sendPost(content: string, memoryId?: string, actionId?: string): Promise<PlatformPost> {
    this.ensureAuthenticated()
    // Validate token before decryption
    if (!this.credentials.accessToken || this.credentials.accessToken.trim() === "") {
      throw new Error("LinkedIn access token is not configured")
    }

    const decryptedToken = decryptToken(this.credentials.accessToken)
    if (!decryptedToken || decryptedToken.trim() === "") {
      throw new Error("Failed to decrypt LinkedIn access token or token is empty")
    }

    const postData = await sendLinkedInTextPost(content, this.personSub, decryptedToken)

    // Update memory if provided (for approved actions)
    if (memoryId && actionId) {
      await this.updatePostMemoryAsExecuted(memoryId, actionId, true, postData)
    }

    return postData
  }

  /**
   * Move a LinkedIn post to draft state (effectively "deleting" it)
   */
  async draftPost(postId: string): Promise<boolean> {
    this.ensureAuthenticated()

    try {
      logger.info("Moving LinkedIn post to draft state:", postId)

      // Validate token before decryption
      if (!this.credentials.accessToken || this.credentials.accessToken.trim() === "") {
        throw new Error("LinkedIn access token is not configured")
      }

      const decryptedToken = decryptToken(this.credentials.accessToken)

      if (!decryptedToken || decryptedToken.trim() === "") {
        throw new Error("Failed to decrypt LinkedIn access token or token is empty")
      }

      return draftLinkedInPost(postId, decryptedToken)
    } catch (error) {
      logger.error("Failed to move LinkedIn post to draft state:", error)
      return false
    }
  }

  /**
   * Set up automated posting interval based on agent settings
   */
  setupPostingInterval(): void {
    if (!this.agentSettings) {
      logger.warn("No agent settings found, skipping posting interval setup")
      return
    }

    const maxPostsPerWeek = this.agentSettings.maxPostsPerWeek
    if (maxPostsPerWeek <= 0) {
      logger.info("Posting disabled (maxPostsPerWeek = 0)")
      return
    }

    // Calculate interval in milliseconds
    // 1 week = 7 * 24 * 60 * 60 * 1000 milliseconds
    const weekInMs = 7 * 24 * 60 * 60 * 1000
    const intervalMs = weekInMs / maxPostsPerWeek

    logger.info(
      `Setting up LinkedIn posting interval: ${maxPostsPerWeek} posts/week (every ${Math.round(intervalMs / 1000 / 60)} minutes)`,
    )
    if (CONFIG.linkedin.createInitialPost) {
      logger.info("Initial post enabled, will post in 5 seconds")
      setTimeout(() => {
        this.createPost()
      }, 5000)
    }

    this.postingInterval = setInterval(async () => {
      try {
        await this.createPost()
        logger.info("Scheduled LinkedIn post created successfully")
      } catch (error) {
        logger.error("Failed to create scheduled LinkedIn post:", error)
      } finally {
        this.isPosting = false
      }
    }, intervalMs)
  }

  /**
   * Start the posting client
   */
  start(): void {
    logger.info("Starting LinkedIn post client...")
    this.setupPostingInterval()
    logger.info("LinkedIn post client started successfully")
  }

  /**
   * Stop the posting client
   */
  stop(): void {
    logger.info("Stopping LinkedIn post client...")

    // Clear posting interval
    if (this.postingInterval) {
      clearInterval(this.postingInterval)
      this.postingInterval = null
    }

    this.isAuthenticated = false
    this.isPosting = false

    logger.info("LinkedIn post client stopped")
  }

  /**
   * Check if the client is currently posting
   */
  isCurrentlyPosting(): boolean {
    return this.isPosting
  }

  /**
   * Get the current posting interval
   */
  getPostingInterval(): NodeJS.Timeout | null {
    return this.postingInterval
  }

  /**
   * Store post decision as memory for learning purposes
   */
  private async storePostDecisionMemory(content: string): Promise<string | null> {
    if (!this.memoryAdapter) return null

    try {
      const character = this.agentData.character
      const memoryId = await this.memoryAdapter.createMemory({
        agentId: this.agentData.id,
        type: "interaction",
        content: {
          text: `Decided to create LinkedIn post: "${content}"`,
        },
        context: {
          platform: "linkedin",
          id: `post_decision_${Date.now()}_${this.agentData.id}`,
          type: "user_interaction",
          metadata: {
            actionType: "post",
            postLength: content.length,
            postBehavior: this.agentSettings.postBehavior,
          },
        },
        platformId: `linkedin_post_${Date.now()}`,
        userId: this.agentData.userId || undefined,
        importance: 1.0, // Posts are generally important actions
        metadata: {
          platform: "linkedin",
          actionType: "post",
          postContent: content,
          characterName: character?.name,
          postBehavior: this.agentSettings.postBehavior,
          decisionMade: true,
          executed: false, // Will be updated when post is executed
          postLength: content.length,
          queuedAt: new Date().toISOString(),
          status: "queued",
        },
      })

      logger.debug(
        `Stored LinkedIn post decision memory ${memoryId} for post content: ${content.slice(0, 50)}...`,
      )
      return memoryId
    } catch (error) {
      logger.error(`Failed to store LinkedIn post decision memory:`, error)
      return null
    }
  }

  /**
   * Update post memory when post is executed
   */
  private async updatePostMemoryAsExecuted(
    memoryId: string,
    actionId: string,
    executed: boolean,
    postData?: PlatformPost,
  ): Promise<void> {
    if (!this.memoryAdapter) return

    try {
      await this.memoryAdapter.updateMemory(memoryId, this.agentData.id, {
        metadata: {
          executed: executed,
          executedAt: executed ? new Date().toISOString() : undefined,
          actionId: actionId,
          status: executed ? "executed" : "pending",
          postId: postData?.id,
          postUrl: postData?.url,
          postedAt: postData?.createdAt?.toISOString(),
        },
      })

      logger.debug(
        `Updated LinkedIn post memory ${memoryId} - executed: ${executed}, actionId: ${actionId}`,
      )
      if (postData) {
        logger.debug(`LinkedIn post published: ${postData.url}`)
      }
    } catch (error) {
      logger.error(`Failed to update LinkedIn post memory ${memoryId}:`, error)
    }
  }

  private ensureAuthenticated(): void {
    if (!this.isAuthenticated) {
      throw new Error("LinkedIn post client is not authenticated")
    }
  }
}
