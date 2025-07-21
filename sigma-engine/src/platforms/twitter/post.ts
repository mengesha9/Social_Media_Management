import logger from "@squib/logger"
import { FullTwitterAgent } from "../../types/agent"
import {
  actionsTable,
  charactersTable,
  db,
  eq,
  and,
  asc,
  inArray,
  isNotNull,
  imageUploadsTable,
  ImageSummary,
  InferSelectModel,
  TwitterAgentSettings,
  TwitterCredentials,
  TwitterPostContent,
  TwitterSuccessData,
} from "@squib/db"
import fs from "fs"
import { MemoryAdapter } from "../../memory/MemoryAdapter"
import { ContextManager } from "../../memory/context"
import { Memory } from "../../memory/types"
import { BaseMemoryContext, CategorizedMemories } from "../../memory/context-types"
import {
  createTwitterPostMetadata,
  updateMetadataOnExecution,
  extractMemoryContextMetrics,
} from "../../memory/metadata-utils"
import callLLM from "@squib/llm"
import { SigmaRuntime } from "../../core/SigmaRuntime"
import z from "zod"
import { AgentProxyConfig } from "../../utils/getAgentProxy"
import { ANTHROPIC_KEY, agentManager } from "../../index"
import { Headers as UndiciHeaders } from "undici"
import { TwitterClient } from "./client"
import { CONFIG } from "../../config"
import { getSupabase } from "../../utils/getSupabase"

type UserContentInput = {
  type: "string" | "image" | "url" | "document"
  content: string
  filename?: string // For documents and images
  url?: string // For URLs
  imageIds?: string[] // For image uploads
}

/**
 * Twitter Post Client with Proxy Support
 *
 * This client handles Twitter posting operations with full proxy support.
 * It follows the same patterns as TwitterAuthClient for consistency:
 
 * 1. Uses shared createProxiedFetch utility for proxy support
 * 2. Implements own authentication headers management
 * 3. Provides getAuthenticatedFetch() method for external use
 * 4. All Twitter API requests pass through the proxy layer
 *
 * The proxy configuration is passed through the constructor and used
 * by the createProxiedFetch utility to create proxied fetch functions.
 */
export class TwitterPostClient {
  private postingInterval: NodeJS.Timeout | null = null
  private agentData: FullTwitterAgent
  private agentSettings: TwitterAgentSettings
  private credentials: TwitterCredentials
  private isPosting: boolean = false
  private runtime: SigmaRuntime
  private isAuthenticated: boolean = false
  private memoryAdapter: MemoryAdapter | null = null
  private contextManager: ContextManager | null = null
  private proxyConfig: AgentProxyConfig
  private bearerToken: string

  constructor(agentData: FullTwitterAgent, runtime: SigmaRuntime, proxyConfig?: AgentProxyConfig) {
    this.agentData = agentData
    this.agentSettings = agentData.settings.settings
    this.credentials = agentData.credentials.data
    this.proxyConfig = proxyConfig || { enabled: false }
    this.runtime = runtime

    // Validate bearer token from environment
    const token = process.env.TWITTER_BEARER_TOKEN
    if (!token || token.trim() === "") {
      throw new Error("TWITTER_BEARER_TOKEN environment variable is not set or empty")
    }
    this.bearerToken = token
  }

  /**
   * Initialize the post client
   */
  async initialize(): Promise<void> {
    this.isAuthenticated = true

    // Initialize memory system
    try {
      this.memoryAdapter = new MemoryAdapter()
      this.contextManager = new ContextManager()
      logger.info("Memory system initialized for Twitter post client")
    } catch (error) {
      logger.error("Failed to initialize memory system:", error)
      // Continue without memory system as fallback
    }
  }

  /**
   * Install authentication headers into a Headers object
   * This method provides the same authentication as the auth client for posting
   */
  private async installAuthHeaders(headers: UndiciHeaders): Promise<void> {
    // Set basic authentication headers
    headers.set("authorization", `Bearer ${this.bearerToken}`)
    headers.set(
      "User-Agent",
      "Mozilla/5.0 (Linux; Android 11; Nokia G20) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.88 Mobile Safari/537.36",
    )
    headers.set("x-twitter-auth-type", "OAuth2Client")
    headers.set("x-twitter-active-user", "yes")
    headers.set("x-twitter-client-language", "en")

    // Note: For posting, we rely on the authentication state established by the auth client
    // The post client doesn't manage its own cookies, but could be extended to do so if needed
    logger.debug("Authentication headers installed for Twitter post request")
  }

  /**
   * Create a new Twitter post
   */
  async createPost(): Promise<TwitterSuccessData | null> {
    this.ensureAuthenticated()
    if (this.isPosting) {
      logger.warn("Skipping Twitter post - already posting")
      return null
    }
    this.isPosting = true

    try {
      logger.info("Creating Twitter post")

      const { post, memoryId, variations, thought, imageData } = await this.handleCreatePost()

      if (this.agentSettings.postBehavior === "auto") {
        const postContent: TwitterPostContent =
          imageData && imageData.length > 0
            ? {
                type: "image",
                url: imageData.map((img) => img.url),
                text: post,
              }
            : {
                type: "text",
                text: post,
              }

        const posted = await this.sendPostToTwitter(postContent)
        const autoActionResult = await db
          .insert(actionsTable)
          .values({
            agentId: this.agentData.id,
            client: "twitter",
            type: "post",
            status: "approved",
            data: {
              client: "twitter",
              type: "post",
              content: postContent,
              posted: posted,
              variations: variations,
              originalVersion: {
                post: post,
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
        const postContent: TwitterPostContent =
          imageData && imageData.length > 0
            ? {
                type: "image",
                url: imageData.map((img) => img.url),
                text: post,
              }
            : {
                type: "text",
                text: post,
              }

        const pendingActionResult = await db
          .insert(actionsTable)
          .values({
            agentId: this.agentData.id,
            client: "twitter",
            type: "post",
            status: "pending",
            data: {
              client: "twitter",
              type: "post",
              content: postContent,
              variations: variations,
              originalVersion: {
                post: post,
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

        logger.debug(`Post queued for approval with action ID ${pendingActionResult[0].id}`)
        return null
      } else {
        logger.error("Posting is disabled or behavior value is invalid, stopping client")
        this.stop()
        return null
      }
    } catch (error) {
      logger.error("Failed to create Twitter post:", error)
      throw error
    } finally {
      this.isPosting = false
    }
  }

  /**
   * Generate post content using AI
   */
  async handleCreatePost(userContent?: UserContentInput): Promise<{
    post: string
    memoryId: string
    variations: any[]
    thought: string
    imageData?: Array<{ url: string; summary: ImageSummary; imageId: string }>
  }> {
    try {
      const character = this.agentData.character
      if (!character) {
        throw new Error("No character data available for agent")
      }

      // Handle image content type by fetching image data and summaries
      let imageContext = ""
      let imageData: Array<{ url: string; summary: ImageSummary; imageId: string }> = []
      let selectedImageIds: string[] = []

      // Check if we should autonomously include an image
      const shouldConsiderImage = await this.shouldIncludeImage(userContent)

      if (shouldConsiderImage && !userContent) {
        // Autonomous image selection
        const availableImages = await this.getAvailableImages()
        if (availableImages.length > 0) {
          // For now, we'll generate content first then select relevant image
          // This will be refined after initial content generation
          logger.info(
            `Agent ${this.agentData.id} considering ${availableImages.length} available images for autonomous posting`,
          )
        }
      }

      if (userContent && userContent.type === "image" && userContent.imageIds?.length) {
        try {
          for (const imageId of userContent.imageIds) {
            const image = await db.query.imageUploadsTable.findFirst({
              where: eq(imageUploadsTable.id, imageId),
            })

            if (!image || !image.ai_summary) {
              logger.warn(`Image ${imageId} not found or has no summary`)
              continue
            }

            // Create a fresh signed URL for the image
            let imageUrl = image.path
            try {
              const supabase = getSupabase()
              const { data: signedUrl } = await supabase.storage
                .from("agent-create-files")
                .createSignedUrl(image.path, 3600) // 1 hour expiry

              if (signedUrl?.signedUrl) {
                imageUrl = signedUrl.signedUrl
              }
            } catch (error) {
              logger.warn(`Failed to create signed URL for image ${image.path}, using path:`, error)
              // Fall back to the path if signed URL creation fails
            }

            imageData.push({
              url: imageUrl,
              summary: image.ai_summary,
              imageId: image.id,
            })
            selectedImageIds.push(image.id)
          }

          if (imageData.length > 0) {
            // Build image context from AI summaries
            imageContext = imageData
              .map((img, index) => {
                const summary = img.summary
                return `Image ${index + 1}: ${summary.subjects.join(", ")} in ${summary.setting.location} (${summary.setting.environment}). ${summary.activity}. Mood: ${summary.mood}. Visual style: ${summary.style}, ${summary.quality} quality. Colors: ${summary.colors.dominant_colors.join(", ")} with ${summary.colors.color_mood} mood. ${summary.lighting.type} lighting that is ${summary.lighting.quality}.`
              })
              .join("\n")
          }

          logger.info(`Loaded ${imageData.length} images for post generation with context`)
        } catch (error) {
          logger.error("Failed to fetch image data:", error)
          // Continue without image data rather than failing completely
        }
      }

      // Handle unsupported content types
      if (userContent && !["string", "image"].includes(userContent.type)) {
        logger.warn(`Content type "${userContent.type}" is not supported yet`)
        return {
          post: "",
          memoryId: "",
          variations: [],
          thought: "",
        }
      }

      // Get temporal learning service and context-aware memory service
      const temporalService = agentManager.getTemporalLearningService()
      const contextAwareMemoryService = temporalService.getContextAwareMemoryService()

      // Select topic and adjective for context
      const selectedTopic = character.topics?.[Math.floor(Math.random() * character.topics.length)]
      const selectedAdjective =
        character.adjectives?.[Math.floor(Math.random() * character.adjectives.length)]

      // Build memory context for retrieval
      const memoryContext: BaseMemoryContext = {
        platform: "twitter",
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
      if (userContent?.type === "string" || userContent?.type === "image") {
        // User provided content - use all topics and adjectives
        useAllTopicsAndAdjectives = true
      }

      // Get post length constraints (Twitter has 280 character limit)
      const maxLength = 280
      const minLength = 60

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
          const prompt = this.buildEnhancedPostGenerationPromptV2(
            character,
            memoryResponse.categorizedMemories,
            selectedTopic,
            selectedAdjective,
            useAllTopicsAndAdjectives,
            userContent?.content,
            minLength,
            maxLength,
            memoryContext,
            imageContext,
          )

          // Generate post using LLM
          const response = await callLLM<z.infer<typeof postSchema>>(prompt, {
            apiKey: ANTHROPIC_KEY,
            provider: "anthropic",
            modelSize: "large",
            maxTokens: 6000,
            maxTimeout: 30000,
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
          selectedTopic,
          selectedAdjective,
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
          logger.debug(`Generated ${variations.length} variations for Twitter post`)
        }
      } catch (error) {
        logger.warn("Failed to generate variations, continuing with original post only:", error)
      }

      let memoryId = ""

      // Store the generated post in memory for future reference
      if (this.memoryAdapter) {
        try {
          // Extract memory context metrics for metadata
          const memoryMetrics = extractMemoryContextMetrics(memoryResponse.categorizedMemories)

          // Create standardized Twitter post metadata
          const postMetadata = createTwitterPostMetadata({
            agentId: this.agentData.id,
            characterId: this.agentData.characterId ?? undefined,
            status: "queued",
            thought: thought,
            post: generatedPost,
            selectedTopic: selectedTopic || undefined,
            selectedAdjective: selectedAdjective || undefined,
            userProvidedContent: userContent?.content,
            memoryContextSize: memoryMetrics.memoryContextSize,
            rulesApplied: rulesApplied,
            avoidedPatterns: avoidedPatterns,
            appliedRulesCount: memoryMetrics.appliedRulesCount,
            recentActionsCount: memoryMetrics.recentActionsCount,
            constraintsCount: memoryMetrics.constraintsCount,
            topicPreferencesCount: memoryMetrics.topicPreferencesCount,
            styleGuidelinesCount: memoryMetrics.styleGuidelinesCount,
            successfulExamplesCount: memoryMetrics.successfulExamplesCount,
            postBehavior: this.agentSettings.postBehavior,
            retryCount: retryCount,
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
            imageIds: selectedImageIds.length > 0 ? selectedImageIds : undefined,
            imageData:
              imageData.length > 0
                ? imageData.map((img) => ({
                    imageId: img.imageId,
                    summary: img.summary,
                  }))
                : undefined,
          })

          memoryId = await this.memoryAdapter.createMemory({
            agentId: this.agentData.id,
            type: "interaction",
            content: {
              text: `Decided to create post: ${generatedPost}`,
            },
            context: {
              platform: "twitter",
              id: `twitter_user_interaction_post_decision_${Date.now()}`,
              type: "user_interaction",
              metadata: {
                // Hierarchical context information (following memories.md structure)
                contextHierarchy: [
                  "twitter", // Platform level
                  "user_interaction_twitter", // Context type with platform
                  `twitter_user_interaction_post_decision_${Date.now()}`, // Specific context ID
                ],
                // Context relationships
                relatedContexts: {
                  platformContext: "twitter",
                  actionContext: "post_creation",
                  userInteractionContext: `user_${this.agentData.userId || "unknown"}_twitter`,
                },
                actionType: "post",
                postLength: generatedPost.length,
                postBehavior: this.agentSettings.postBehavior,
              },
            },
            platformId: "twitter", // Set to agent's platform
            userId: this.agentData.userId || undefined,
            importance: 1.0, // Posts are generally important actions
            metadata: postMetadata,
          })
        } catch (error) {
          logger.warn("Failed to store post in memory:", error)
        }
      }

      // Autonomous image selection after content generation
      if (shouldConsiderImage && !userContent && imageData.length === 0) {
        const availableImages = await this.getAvailableImages()
        if (availableImages.length > 0) {
          const selectedImage = await this.selectRelevantImage(
            generatedPost,
            thought,
            availableImages,
          )
          if (selectedImage) {
            logger.info(
              `Agent ${this.agentData.id} autonomously selected image ${selectedImage.id} for post`,
            )

            // Fetch full image data
            const imageUrl = await this.getImageUrl(selectedImage)
            if (selectedImage.ai_summary) {
              imageData.push({
                url: imageUrl,
                summary: selectedImage.ai_summary,
                imageId: selectedImage.id,
              })
              selectedImageIds.push(selectedImage.id)
            }
          }
        }
      }

      // Mark images as used
      if (selectedImageIds.length > 0) {
        await this.markImagesAsUsed(selectedImageIds)
      }

      logger.info(`${this.agentData.id} generated Twitter post successfully: ${generatedPost}`)
      logger.debug("Generated Twitter post successfully", {
        length: generatedPost.length,
        topic: selectedTopic,
        adjective: selectedAdjective,
        thought: thought,
        retries: retryCount,
        rulesApplied: rulesApplied.length,
        avoidedPatterns: avoidedPatterns.length,
        hasImages: imageData.length > 0,
        imageIds: selectedImageIds,
      })

      return {
        post: generatedPost,
        memoryId,
        variations,
        thought,
        imageData: imageData.length > 0 ? imageData : undefined,
      }
    } catch (error) {
      logger.error("Failed to generate Twitter post:", error)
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
    const bioText = Array.isArray(character.bio) ? character.bio.join(" ") : character.bio
    const characterName = character.name

    return `You are ${characterName}. You've just created this Twitter post:

<original_post>
${originalPost}
</original_post>

<original_thought>
${originalThought}
</original_thought>

Now create 4 variations of this post that maintain the same core message but offer different approaches:

1. A shorter, more concise version (${Math.floor(minLength * 0.8)}-${Math.floor(maxLength * 0.8)} chars)
2. A standard variation with slightly different wording and perspective
3. A longer, more detailed version (up to ${maxLength} chars)
4. An alternative angle or framing of the same topic

<requirements>
- Each variation must stay true to ${characterName}'s voice and character
- Maintain the core message and intent of the original post
- Ensure each variation feels natural and not forced
- Each must be within Twitter's character limits
- Provide distinct value - not just minor word changes
- Include metadata about the style and objectives of each variation
</requirements>

Create variations that give the user meaningful options to choose from.`
  }

  /**
   * Build enhanced prompt with multi-modal memories and structured context
   */
  private buildEnhancedPostGenerationPromptV2(
    character: InferSelectModel<typeof charactersTable>,
    categorizedMemories: CategorizedMemories,
    selectedTopic: string | null,
    selectedAdjective: string | null,
    useAllTopicsAndAdjectives: boolean,
    userContent?: string,
    minLength?: number,
    maxLength?: number,
    context?: {
      platform: string
      actionType: string
      topic?: string
      adjective?: string
      userContent?: string
    },
    imageContext?: string,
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

      if (imageContext) {
        focusInstruction = userContent
          ? `Create a post about the images I'm sharing along with this context: "${userContent}". Use your expertise and perspective to provide valuable insights about the images.`
          : "Create a post about the images I'm sharing. Use your expertise and perspective to provide valuable insights about what you see."
      } else {
        focusInstruction = userContent
          ? `Create a post about: "${userContent}". Use your expertise and perspective to provide valuable insights on this topic.`
          : "Create a post on any topic that interests you."
      }
    } else {
      topicsText = selectedTopic || ""
      adjectivesText = selectedAdjective || ""
      focusInstruction = `Create a post about "${selectedTopic}" with a ${selectedAdjective} tone/perspective.`
    }

    const postExamples = character.postExamples?.slice(0, 3).join("\n- ") || ""

    // Get style guidelines
    const styleAll = character.style?.all?.join(", ") || ""
    const stylePost = character.style?.post?.join(", ") || ""

    // Build enhanced structured context using the new categorized memories
    const { sections, summary } = this.buildEnhancedStructuredContext(
      categorizedMemories,
      categorizedMemories.applicableRules,
      context || {
        platform: "twitter",
        actionType: "post",
        topic: selectedTopic || undefined,
        adjective: selectedAdjective || undefined,
        userContent: userContent,
      },
    )

    logger.debug("Enhanced structured context built", {
      sectionsCount: sections.length,
      hasConstraints: summary.hasConstraints,
      hasTopicPreferences: summary.hasTopicPreferences,
      hasRecentPosts: summary.hasRecentPosts,
      hasStyleGuidelines: summary.hasStyleGuidelines,
      hasApplicableRules: summary.hasApplicableRules,
      hasSuccessfulExamples: summary.hasSuccessfulExamples,
    })

    return `You are ${character.name}, creating a Twitter post that reflects your unique voice and perspective.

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

${sections.join("\n\n")}
${imageContext ? `\n<images>\n${imageContext}\n</images>` : ""}

<task>
${focusInstruction}
</task>

<requirements>
- Write a Twitter post in ${character.name}'s voice and style
- The post should be engaging and authentic to the character
- CRITICAL: Follow all constraints and avoid patterns mentioned in the constraints section
- CRITICAL: Pay attention to topic preferences and style guidelines from user feedback
- Use insights from your bio, lore, and areas of expertise
- Keep it concise and impactful for a social media audience
- Length: ${minLength}-${maxLength} characters (Twitter has strict limits)
- DO NOT copy or closely paraphrase the recent posts listed above
- First think about what you want to communicate, then write the post
- Make every character count - Twitter posts should be punchy and memorable
- Apply the rules listed above and avoid the patterns mentioned
- Track which rules you applied and which patterns you avoided
</requirements>

Respond with your post, thought process, and metadata about rules applied and patterns avoided. When responding about rules applied and patterns avoided, respond with a single dimensional list.`
  }

  /**
   * Send a post directly (for approved actions)
   */
  async sendPost(
    content: TwitterPostContent,
    memoryId?: string,
    actionId?: string,
  ): Promise<TwitterSuccessData> {
    this.ensureAuthenticated()
    const postData = await this.sendPostToTwitter(content)

    // Update memory if provided (for approved actions)
    if (memoryId && actionId) {
      await this.updatePostMemoryAsExecuted(memoryId, actionId, true, postData)
    }

    return postData
  }

  /**
   * Upload media to Twitter using manual multipart form data
   */
  private async uploadMedia(imageUrl: string): Promise<string> {
    try {
      logger.info(`Starting media upload for image: ${imageUrl}`)

      // Get the image data from storage (this will be the signed URL from Supabase)
      const response = await fetch(imageUrl)
      if (!response.ok) {
        throw new Error(`Failed to fetch image: ${response.status}`)
      }

      const imageBuffer = await response.arrayBuffer()
      const mediaData = Buffer.from(imageBuffer)
      const contentType = response.headers.get("content-type") || "image/jpeg"

      logger.info(`Downloaded image: ${mediaData.length} bytes, type: ${contentType}`)

      const uploadUrl = "https://upload.twitter.com/1.1/media/upload.json"

      // Get the Twitter client for authentication
      const client = (await this.runtime.getPlatformClient()) as TwitterClient
      if (!client) {
        throw new Error("No client found")
      }

      // Create multipart boundary
      const boundary = "----formdata-sigma-" + Math.random().toString(36).substring(2)

      // Manually construct multipart data since FormData might not work correctly with undici
      const multipartData = [
        `--${boundary}`,
        'Content-Disposition: form-data; name="media"',
        `Content-Type: ${contentType}`,
        "",
        "", // This empty line is important for proper multipart formatting
      ].join("\r\n")

      const multipartEnd = `\r\n--${boundary}--\r\n`

      // Combine all parts
      const multipartPrefix = Buffer.from(multipartData, "utf8")
      const multipartSuffix = Buffer.from(multipartEnd, "utf8")

      const fullBody = Buffer.concat([multipartPrefix, mediaData, multipartSuffix])

      logger.info(
        `Created multipart body: ${fullBody.length} bytes total (data: ${mediaData.length}, overhead: ${multipartPrefix.length + multipartSuffix.length})`,
      )

      // Get authentication capabilities
      const authCapabilities = await client.getAuthCapabilities()

      // Get authenticated headers manually since we need to control Content-Type
      const headers = new UndiciHeaders()
      await authCapabilities.installAuthHeaders(headers)

      // Set the proper Content-Type with boundary for multipart data
      headers.set("Content-Type", `multipart/form-data; boundary=${boundary}`)

      logger.info("Attempting media upload to Twitter with manual multipart construction...")
      logger.debug(`Upload URL: ${uploadUrl}`)
      logger.debug(`Content-Type: multipart/form-data; boundary=${boundary}`)

      // Use the proxied fetch directly with our constructed body
      const proxiedFetch = authCapabilities.createProxiedFetch()
      const uploadResponse = await proxiedFetch(uploadUrl, {
        method: "POST",
        headers: headers as any,
        body: fullBody,
      })

      logger.info(`Media upload response status: ${uploadResponse.status}`)

      if (!uploadResponse.ok) {
        const errorText = await uploadResponse.text()
        logger.error(`Media upload failed with status ${uploadResponse.status}:`, errorText)

        // Log the request details for debugging (without sensitive data)
        logger.debug(`Request debugging info:`, {
          url: uploadUrl,
          method: "POST",
          bodySize: fullBody.length,
          contentType: headers.get("Content-Type"),
          hasAuth: headers.get("Authorization") ? "YES" : "NO",
          hasCsrf: headers.get("X-CSRF-Token") ? "YES" : "NO",
          hasCookies: headers.get("Cookie") ? "YES" : "NO",
        })

        throw new Error(`Twitter media upload error: ${uploadResponse.status} - ${errorText}`)
      }

      const uploadData = (await uploadResponse.json()) as any
      logger.info(`Media upload successful, media_id: ${uploadData.media_id_string}`)

      if (!uploadData.media_id_string) {
        logger.error("Upload response missing media_id_string:", uploadData)
        throw new Error("Twitter upload response missing media_id_string")
      }

      return uploadData.media_id_string
    } catch (error) {
      logger.error("Failed to upload media to Twitter:", error)
      throw error
    }
  }

  /**
   * Actually send the post to Twitter using GraphQL API
   */
  private async sendPostToTwitter(content: TwitterPostContent): Promise<TwitterSuccessData> {
    try {
      if (!["text", "image"].includes(content.type)) {
        throw new Error(`Twitter post content type "${content.type}" is not supported yet`)
      }

      // Prepare headers for authentication
      const headers = new UndiciHeaders({
        "content-type": "application/json",
      })

      // Install authentication headers
      await this.installAuthHeaders(headers)

      // Handle media uploads if content includes images
      let mediaIds: string[] = []
      if (content.type === "image" && content.url && content.url.length > 0) {
        try {
          // Upload each image and collect media IDs
          mediaIds = await Promise.all(
            content.url.map(async (imageUrl) => {
              return await this.uploadMedia(imageUrl)
            }),
          )
          logger.info(`Successfully uploaded ${mediaIds.length} media files to Twitter`)
        } catch (error) {
          logger.error("Failed to upload media to Twitter:", error)
          throw new Error("Failed to upload images to Twitter")
        }
      }

      // Prepare the GraphQL request variables
      const variables = {
        tweet_text: content.text,
        dark_request: false,
        media: {
          media_entities: mediaIds.map((id) => ({
            media_id: id,
            tagged_users: [],
          })),
          possibly_sensitive: false,
        },
        semantic_annotation_ids: [],
      }

      // Twitter GraphQL features object
      const features = {
        interactive_text_enabled: true,
        longform_notetweets_inline_media_enabled: false,
        responsive_web_text_conversations_enabled: false,
        tweet_with_visibility_results_prefer_gql_limited_actions_policy_enabled: false,
        vibe_api_enabled: false,
        rweb_lists_timeline_redesign_enabled: true,
        responsive_web_graphql_exclude_directive_enabled: true,
        verified_phone_label_enabled: false,
        creator_subscriptions_tweet_preview_api_enabled: true,
        responsive_web_graphql_timeline_navigation_enabled: true,
        responsive_web_graphql_skip_user_profile_image_extensions_enabled: false,
        tweetypie_unmention_optimization_enabled: true,
        responsive_web_edit_tweet_api_enabled: true,
        graphql_is_translatable_rweb_tweet_is_translatable_enabled: true,
        view_counts_everywhere_api_enabled: true,
        longform_notetweets_consumption_enabled: true,
        tweet_awards_web_tipping_enabled: false,
        freedom_of_speech_not_reach_fetch_enabled: true,
        standardized_nudges_misinfo: true,
        longform_notetweets_rich_text_read_enabled: true,
        responsive_web_enhance_cards_enabled: false,
        subscriptions_verification_info_enabled: true,
        subscriptions_verification_info_reason_enabled: true,
        subscriptions_verification_info_verified_since_enabled: true,
        super_follow_badge_privacy_enabled: false,
        super_follow_exclusive_tweet_notifications_enabled: false,
        super_follow_tweet_api_enabled: false,
        super_follow_user_api_enabled: false,
        android_graphql_skip_api_media_color_palette: false,
        creator_subscriptions_subscription_count_enabled: false,
        blue_business_profile_image_shape_enabled: false,
        unified_cards_ad_metadata_container_dynamic_card_content_query_enabled: false,
        rweb_video_timestamps_enabled: false,
        c9s_tweet_anatomy_moderator_badge_enabled: false,
        responsive_web_twitter_article_tweet_consumption_enabled: false,
      }

      const client = (await this.runtime.getPlatformClient()) as TwitterClient
      if (!client) {
        throw new Error("No client found")
      }
      const authenticatedFetch = await client.getAuthenticatedFetch()

      // Make the GraphQL request to create the tweet
      const response = await authenticatedFetch(
        "https://twitter.com/i/api/graphql/a1p9RWpkYKBjWv_I3WzS-A/CreateTweet",
        {
          method: "POST",
          headers: headers as any,
          body: JSON.stringify({
            variables,
            features,
            fieldToggles: {},
          }),
        },
      )

      if (!response.ok) {
        const errorText = await response.text()
        if (process.env.NODE_ENV === "development") {
          fs.writeFileSync(
            `post_failed_${new Date().toISOString()}_${this.agentData.id}.json`,
            JSON.stringify(errorText, null, 2),
          )
        }
        throw new Error(`Twitter API error: ${response.status} - ${errorText}`)
      }

      const responseData = (await response.json()) as any

      if (responseData.errors && responseData.errors.length > 0) {
        for (const error of responseData.errors) {
          logger.error(`Twitter API error: (${error.code}) - ${error.message}`)
          if (error.code === 344) {
            // TODO: handle this case
            logger.error("We are getting rate limited")
          }
          if (error.code === 226) {
            logger.error("YIKES, were getting hit with bot protection")
            // TODO: logging to use and fixing why tf we are getting hit w this
          }
        }
        throw new Error(
          `Twitter API errors: ${responseData.errors.map((e: any) => e.message).join(", ")}`,
        )
      }

      const tweetData = responseData?.data?.create_tweet?.tweet_results?.result?.legacy
      const tweetId = tweetData?.id_str || `twitter_${Date.now()}`

      logger.info(`Successfully created Twitter post with ID: ${tweetId}`)

      const post = {
        tweetId: tweetId,
        url: `https://twitter.com/${this.credentials.username}/status/${tweetId}`,
        postedAt: new Date(),
      }

      return post as TwitterSuccessData
    } catch (error) {
      logger.error("Failed to send Twitter post:", error)
      throw error
    }
  }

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
      `Setting up Twitter posting interval: ${maxPostsPerWeek} posts/week (every ${Math.round(intervalMs / 1000 / 60)} minutes)`,
    )

    if (CONFIG.twitter.createInitialPost) {
      logger.info("Initial post enabled, will post in 5 seconds")
      setTimeout(() => {
        this.createPost()
      }, 5000)
    }

    this.postingInterval = setInterval(async () => {
      if (this.isPosting) {
        logger.debug("Skipping Twitter post - already posting")
        return
      }

      try {
        await this.createPost()
        logger.info("Interval twitter post created successfully")
      } catch (error) {
        logger.error("Failed to create scheduled Twitter post:", error)
      }
    }, intervalMs)
  }

  /**
   * Start the posting client
   */
  start(): void {
    logger.info("Starting Twitter post client...")
    this.setupPostingInterval()
    logger.info("Twitter post client started successfully")
  }

  /**
   * Stop the posting client
   */
  stop(): void {
    logger.info("Stopping Twitter post client...")

    // Clear posting interval
    if (this.postingInterval) {
      clearInterval(this.postingInterval)
      this.postingInterval = null
    }

    this.isAuthenticated = false
    this.isPosting = false

    logger.info("Twitter post client stopped")
  }

  async manualCreatePost(context: string, imageIds: string[]): Promise<void> {
    this.ensureAuthenticated()

    try {
      const userContent: UserContentInput =
        imageIds.length > 0
          ? {
              type: "image",
              content: context,
              imageIds: imageIds,
            }
          : {
              type: "string",
              content: context,
            }

      logger.debug("sending to handleCreatePost with context: ", userContent)
      const { post, memoryId, variations, thought, imageData } =
        await this.handleCreatePost(userContent)

      // Create the appropriate content type
      const postContent: TwitterPostContent =
        imageData && imageData.length > 0
          ? {
              type: "image",
              url: imageData.map((img) => img.url),
              text: post,
            }
          : {
              type: "text",
              text: post,
            }

      // check behavior setting
      if (this.agentSettings.postBehavior === "auto") {
        const posted = await this.sendPostToTwitter(postContent)
        const actionResult = await db
          .insert(actionsTable)
          .values({
            agentId: this.agentData.id,
            client: "twitter",
            type: "post",
            status: "approved",
            data: {
              client: "twitter",
              type: "post",
              content: postContent,
              posted: posted,
              variations: variations,
              originalVersion: {
                post: post,
                thought: thought,
                style: "original",
                objectives: ["Manual post created by user"],
              },
            },
          })
          .returning({ id: actionsTable.id })
        if (memoryId) {
          await this.updatePostMemoryAsExecuted(memoryId, actionResult[0].id, true, posted)
        }
        return
      } else {
        await db
          .insert(actionsTable)
          .values({
            agentId: this.agentData.id,
            client: "twitter",
            type: "post",
            status: "pending",
            data: {
              client: "twitter",
              type: "post",
              content: postContent,
              variations: variations,
              originalVersion: {
                post: post,
                thought: thought,
                style: "original",
                objectives: ["Manual post created by user"],
              },
            },
          })
          .returning({ id: actionsTable.id })
        return
      }
    } catch (error) {
      logger.error("Failed to create manual post:", error)
      throw error
    }
  }

  /**
   * Update post memory when post is executed
   */
  private async updatePostMemoryAsExecuted(
    memoryId: string,
    actionId: string,
    executed: boolean,
    postData?: TwitterSuccessData,
  ): Promise<void> {
    if (!this.memoryAdapter) return

    try {
      // Get existing memory to update metadata properly
      const existingMemory = await this.memoryAdapter.getMemory(memoryId, this.agentData.id)
      if (!existingMemory) {
        logger.warn(`Memory ${memoryId} not found for metadata update`)
        return
      }

      // Update metadata using standardized approach
      const updatedMetadata = updateMetadataOnExecution(existingMemory.metadata as any, {
        postId: postData?.tweetId,
        postUrl: postData?.url,
        executedAt: executed ? new Date().toISOString() : undefined,
      })

      await this.memoryAdapter.updateMemory(memoryId, this.agentData.id, {
        metadata: {
          ...updatedMetadata,
          actionId: actionId,
          tweetId: postData?.tweetId,
          tweetUrl: postData?.url,
          postedAt: postData?.postedAt?.toISOString(),
        },
      })

      logger.debug(`Updated post memory ${memoryId} - executed: ${executed}, actionId: ${actionId}`)
      if (postData) {
        logger.debug(`Post published: ${postData.url}`)
      }
    } catch (error) {
      logger.error(`Failed to update post memory ${memoryId}:`, error)
    }
  }

  private ensureAuthenticated(): void {
    if (!this.isAuthenticated) {
      throw new Error("Twitter post client is not authenticated")
    }
  }

  /**
   * Determine if the agent should consider including an image in this post
   */
  private async shouldIncludeImage(userContent?: UserContentInput): Promise<boolean> {
    // If user provided content with images, always use them
    if (userContent?.type === "image") {
      return true
    }

    // Check if image posting is enabled
    if (!this.agentSettings.canPostImages) {
      return false
    }

    // Check if there are any available images
    const availableCount = await this.getAvailableImageCount()
    if (availableCount === 0) {
      return false
    }

    // Get recent posts to check image usage patterns
    const recentImageUsage = await this.getRecentImageUsageRate()

    // Base probability of including an image (15%)
    let probability = 0.15

    // Adjust based on recent usage
    if (recentImageUsage > 0.3) {
      // Too many images recently, reduce probability
      probability = 0.05
    } else if (recentImageUsage < 0.1) {
      // Not enough images recently, increase probability
      probability = 0.25
    }

    // Random decision based on adjusted probability
    const random = Math.random()
    const shouldInclude = random < probability

    logger.debug(
      `Image inclusion decision: ${shouldInclude} (probability: ${probability}, roll: ${random}, recent usage: ${recentImageUsage})`,
    )

    return shouldInclude
  }

  /**
   * Get count of available images that can be used
   */
  private async getAvailableImageCount(): Promise<number> {
    try {
      const images = await db.query.imageUploadsTable.findMany({
        where: and(
          eq(imageUploadsTable.agentId, this.agentData.id),
          eq(imageUploadsTable.canUse, true),
          isNotNull(imageUploadsTable.ai_summary),
        ),
      })
      return images.length
    } catch (error) {
      logger.error("Failed to get available image count:", error)
      return 0
    }
  }

  /**
   * Get recent image usage rate from memories
   */
  private async getRecentImageUsageRate(): Promise<number> {
    if (!this.memoryAdapter) return 0.15 // Default rate if no memory system

    try {
      // Get recent post memories (last 20 posts)
      const searchResult = await this.memoryAdapter.searchMemories({
        agentId: this.agentData.id,
        type: "interaction",
        contextType: "user_interaction",
        limit: 20,
        orderBy: "recency",
      })

      const recentMemories = searchResult.memories || []

      if (recentMemories.length === 0) return 0

      // Count how many had images
      const withImages = recentMemories.filter(
        (memory) => memory.metadata?.imageIds && (memory.metadata.imageIds as string[]).length > 0,
      ).length

      return withImages / recentMemories.length
    } catch (error) {
      logger.error("Failed to get recent image usage rate:", error)
      return 0.15
    }
  }

  /**
   * Get available images that can be used
   */
  private async getAvailableImages(): Promise<InferSelectModel<typeof imageUploadsTable>[]> {
    try {
      const images = await db.query.imageUploadsTable.findMany({
        where: and(
          eq(imageUploadsTable.agentId, this.agentData.id),
          eq(imageUploadsTable.canUse, true),
          isNotNull(imageUploadsTable.ai_summary),
        ),
        orderBy: asc(imageUploadsTable.created_at), // Prefer older images to ensure variety
      })
      return images
    } catch (error) {
      logger.error("Failed to get available images:", error)
      return []
    }
  }

  /**
   * Select the most relevant image for the generated post content
   */
  private async selectRelevantImage(
    postContent: string,
    thought: string,
    availableImages: InferSelectModel<typeof imageUploadsTable>[],
  ): Promise<InferSelectModel<typeof imageUploadsTable> | null> {
    if (availableImages.length === 0) return null

    // For single image, just return it
    if (availableImages.length === 1) {
      return availableImages[0]
    }

    try {
      // Score each image based on relevance to post content
      const imageScores = await Promise.all(
        availableImages.map(async (image) => {
          if (!image.ai_summary) return { image, score: 0 }

          const summary = image.ai_summary as ImageSummary
          let score = 0

          // Convert to lowercase for comparison
          const postLower = postContent.toLowerCase()
          const thoughtLower = thought.toLowerCase()

          // Check for subject matches
          summary.subjects.forEach((subject) => {
            if (
              postLower.includes(subject.toLowerCase()) ||
              thoughtLower.includes(subject.toLowerCase())
            ) {
              score += 3
            }
          })

          // Check mood alignment
          if (
            summary.mood &&
            (postLower.includes(summary.mood.toLowerCase()) ||
              thoughtLower.includes(summary.mood.toLowerCase()))
          ) {
            score += 2
          }

          // Check activity relevance
          if (
            summary.activity &&
            (postLower.includes(summary.activity.toLowerCase()) ||
              thoughtLower.includes(summary.activity.toLowerCase()))
          ) {
            score += 2
          }

          // Check for location/setting matches
          if (
            postLower.includes(summary.setting.location.toLowerCase()) ||
            postLower.includes(summary.setting.environment.toLowerCase())
          ) {
            score += 1
          }

          // Bonus for interesting details that might relate
          if (summary.interesting_details) {
            summary.interesting_details.forEach((detail) => {
              if (postLower.includes(detail.toLowerCase())) {
                score += 1
              }
            })
          }

          // Add some randomness to prevent always selecting the same image
          score += Math.random() * 2

          return { image, score }
        }),
      )

      // Sort by score and select the highest
      imageScores.sort((a, b) => b.score - a.score)

      // Only select if score is above threshold (indicates some relevance)
      if (imageScores[0].score > 2) {
        logger.debug(
          `Selected image ${imageScores[0].image.name} with score ${imageScores[0].score}`,
        )
        return imageScores[0].image
      }

      return null
    } catch (error) {
      logger.error("Failed to select relevant image:", error)
      // Fallback to random selection
      const randomIndex = Math.floor(Math.random() * availableImages.length)
      return availableImages[randomIndex]
    }
  }

  /**
   * Get signed URL for an image
   */
  private async getImageUrl(image: InferSelectModel<typeof imageUploadsTable>): Promise<string> {
    try {
      const supabase = getSupabase()
      const { data: signedUrl } = await supabase.storage
        .from("agent-create-files")
        .createSignedUrl(image.path, 3600) // 1 hour expiry

      if (signedUrl?.signedUrl) {
        return signedUrl.signedUrl
      }
    } catch (error) {
      logger.warn(`Failed to create signed URL for image ${image.path}, using path:`, error)
    }

    // Fallback to path
    return image.path
  }

  /**
   * Mark images as used in the database
   */
  private async markImagesAsUsed(imageIds: string[]): Promise<void> {
    try {
      await db
        .update(imageUploadsTable)
        .set({ canUse: false, updated_at: new Date() })
        .where(inArray(imageUploadsTable.id, imageIds))

      logger.info(`Marked ${imageIds.length} images as used`)
    } catch (error) {
      logger.error("Failed to mark images as used:", error)
      // Continue anyway - don't fail the post
    }
  }

  /**
   * Build enhanced structured context from categorized memories
   * Creates well-organized sections for different types of guidance
   */
  private buildEnhancedStructuredContext(
    categorizedMemories: CategorizedMemories,
    applicableRules: any[],
    context: {
      platform: string
      actionType: string
      topic?: string
      adjective?: string
      userContent?: string
    },
  ): {
    sections: string[]
    summary: {
      hasSuccessfulExamples: boolean
      hasConstraints: boolean
      hasTopicPreferences: boolean
      hasStyleGuidelines: boolean
      hasApplicableRules: boolean
      hasRecentPosts: boolean
    }
  } {
    const sections: string[] = []
    const summary = {
      hasSuccessfulExamples: categorizedMemories.successfulExamples.length > 0,
      hasConstraints: categorizedMemories.constraints.length > 0,
      hasTopicPreferences: categorizedMemories.topicPreferences.length > 0,
      hasStyleGuidelines: categorizedMemories.styleGuidelines.length > 0,
      hasApplicableRules: applicableRules.length > 0,
      hasRecentPosts: categorizedMemories.recentActions.length > 0,
    }

    // Build successful examples section
    if (summary.hasSuccessfulExamples) {
      const examples = categorizedMemories.successfulExamples
        .slice(0, 5) // Limit to avoid overwhelming the prompt
        .map((memory) => {
          const content = memory.content.text || memory.metadata?.postContent || "No content"
          const feedback = memory.feedback?.reason ? ` (${memory.feedback.reason})` : ""
          return `- ${content}${feedback}`
        })
        .join("\n")

      sections.push(`<successful_examples>
Recent successful ${context.platform} ${context.actionType}s:
${examples}
</successful_examples>`)
    }

    if (summary.hasRecentPosts) {
      const recentPosts = categorizedMemories.recentActions
        .slice(0, 5)
        .map((memory) => memory.content.text || memory.metadata?.postContent)
        .join("\n")

      sections.push(`<recent_actions>
Recent ${context.platform} ${context.actionType}s that are pending (Do not repeat content):
${recentPosts}
</recent_actions>`)
    }

    // Build constraints section
    if (summary.hasConstraints) {
      const constraints = categorizedMemories.constraints
        .slice(0, 10) // Constraints are crucial, allow more
        .map((memory) => {
          const feedback = memory.feedback?.reason || "Avoid this pattern"
          const content = memory.content.text || memory.metadata?.postContent
          return content ? `- ${feedback} (Example: "${content}")` : `- ${feedback}`
        })
        .join("\n")

      sections.push(`<constraints>
Important things to avoid in ${context.platform} ${context.actionType}s:
${constraints}
</constraints>`)
    }

    // Build topic preferences section
    if (summary.hasTopicPreferences) {
      const topics = categorizedMemories.topicPreferences
        .slice(0, 8)
        .map((memory) => {
          const feedback = memory.feedback?.reason || "Preferred topic"
          const content = memory.content.text || memory.metadata?.postContent
          return content ? `- ${feedback} (Example: "${content}")` : `- ${feedback}`
        })
        .join("\n")

      sections.push(`<topic_preferences>
Preferred topics and themes for ${context.platform} ${context.actionType}s:
${topics}
</topic_preferences>`)
    }

    // Build style guidelines section
    if (summary.hasStyleGuidelines) {
      const guidelines = categorizedMemories.styleGuidelines
        .slice(0, 8)
        .map((memory) => {
          const feedback = memory.feedback?.reason || "Style preference"
          const content = memory.content.text || memory.metadata?.postContent
          return content ? `- ${feedback} (Example: "${content}")` : `- ${feedback}`
        })
        .join("\n")

      sections.push(`<style_guidelines>
Style and formatting preferences for ${context.platform} ${context.actionType}s:
${guidelines}
</style_guidelines>`)
    }

    // Build applicable rules section
    if (summary.hasApplicableRules) {
      const rules = applicableRules
        .slice(0, 5)
        .map((rule) => `- ${rule.condition}: ${rule.action} (priority: ${rule.priority})`)
        .join("\n")

      sections.push(`<applicable_rules>
Learned rules for ${context.platform} ${context.actionType}s:
${rules}
</applicable_rules>`)
    }

    logger.debug(`Built enhanced structured context with ${sections.length} sections`, {
      platform: context.platform,
      actionType: context.actionType,
    })

    return { sections, summary }
  }
}
