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
  agentMetricsTable,
  desc,
  sql,
} from "@squib/db"
import fs from "fs"
import { MemoryAdapter } from "../../memory/MemoryAdapter"
import callLLM from "@squib/llm"
import { SigmaRuntime } from "../../core/SigmaRuntime"
import z from "zod"
import { ANTHROPIC_KEY } from "../../index"
import { Headers as UndiciHeaders } from "undici"
import { TwitterClient } from "./client"
import { CONFIG } from "../../config"
import { getSupabase } from "../../utils/getSupabase"
import getFeatures from "./utils/getFeatures"
import {
  AuthenticationContext,
  installAuthHeaders,
  validateBearerToken,
} from "./utils/getAuthenticatedFetch"
import { TWITTER_URLS } from "./utils/common"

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
  private bearerToken: string

  constructor(agentData: FullTwitterAgent, runtime: SigmaRuntime) {
    this.agentData = agentData
    this.agentSettings = agentData.settings.settings
    this.credentials = agentData.credentials.data
    this.runtime = runtime
    this.bearerToken = validateBearerToken()
  }

  /**
   * Initialize the post client
   */
  async initialize(): Promise<void> {
    this.isAuthenticated = true

    // Initialize memory system
    try {
      this.memoryAdapter = new MemoryAdapter()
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
    const authContext: AuthenticationContext = {
      bearerToken: this.bearerToken,
      // Note: For posting, we rely on the authentication state established by the auth client
      // The post client doesn't manage its own cookies, but could be extended to do so if needed
    }
    await installAuthHeaders(headers, authContext)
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

        await this.updateMetrics()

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

  private async updateMetrics(): Promise<void> {
    logger.debug("Updating metrics for Twitter post")
    const now = new Date()
    const currentHour = now.getHours()
    const targetHour = Math.floor(currentHour / 6) * 6 // 0, 6, 12, or 18
    const targetTime = new Date(now)
    targetTime.setHours(targetHour, 0, 0, 0)

    let currentPostsSentCount = 0
    // get current metrics, and add 1 to postsSentCount
    const currentMetrics = await db.query.agentMetricsTable.findFirst({
      where: eq(agentMetricsTable.credentialsId, this.agentData.credentialsId!),
      orderBy: [desc(agentMetricsTable.time)],
    })
    if (currentMetrics) {
      currentPostsSentCount = currentMetrics.postsSentCount
    }

    await db
      .insert(agentMetricsTable)
      .values({
        credentialsId: this.agentData.credentialsId!,
        time: targetTime,
        postsSentCount: currentPostsSentCount + 1,
      })
      .onConflictDoUpdate({
        target: [agentMetricsTable.time, agentMetricsTable.credentialsId],
        set: {
          postsSentCount: sql`excluded.posts_sent_count + 1`,
        },
      })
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

      // Select topic and adjective for context
      const selectedTopic = character.topics?.[Math.floor(Math.random() * character.topics.length)]
      const selectedAdjective =
        character.adjectives?.[Math.floor(Math.random() * character.adjectives.length)]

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
          const prompt = await this.buildEnhancedPostGenerationPromptV2(
            character,
            selectedTopic,
            selectedAdjective,
            useAllTopicsAndAdjectives,
            userContent?.content,
            minLength,
            maxLength,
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

      // Store the generated post in memory with rich semantic context
      if (this.memoryAdapter) {
        try {
          memoryId = await this.memoryAdapter.createMemory({
            agentId: this.agentData.id,
            action: "post",
            content: generatedPost,
            platform: "twitter",
            context: {
              topic: selectedTopic || undefined,
              adjective: selectedAdjective || undefined,
              thought: thought,
              userContent: userContent?.content,
              characterName: character.name,
            },
            status: "pending",
            tags: [
              ...(selectedTopic ? [selectedTopic] : []),
              ...(selectedAdjective ? [selectedAdjective] : []),
              ...(imageData.length > 0 ? ["has_image"] : []),
              ...(variations.length > 0 ? ["has_variations"] : []),
            ],
            generateEmbedding: true,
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
  private async buildEnhancedPostGenerationPromptV2(
    character: InferSelectModel<typeof charactersTable>,
    selectedTopic: string | null,
    selectedAdjective: string | null,
    useAllTopicsAndAdjectives: boolean,
    userContent?: string,
    minLength?: number,
    maxLength?: number,

    imageContext?: string,
  ): Promise<string> {
    const bioText = Array.isArray(character.bio) ? character.bio.join(" ") : character.bio
    const loreText = character.lore?.join(" ") || ""

    let memorySections: string[] = []
    if (this.memoryAdapter) {
      const fiveRecentPosts = await this.memoryAdapter.searchMemories({
        agentId: this.agentData.id,
        action: "post",
        limit: 5,
        orderBy: "recency",
      })
      const fiveRejectedPosts = await this.memoryAdapter.searchMemories({
        agentId: this.agentData.id,
        action: "post",
        limit: 10,
        orderBy: "recency",
        status: "rejected",
      })
      const fiveRelevantPosts = await this.memoryAdapter.searchMemories({
        agentId: this.agentData.id,
        action: "post",
        limit: 5,
        orderBy: "relevance",
        query: `Post about ${selectedTopic} with a ${selectedAdjective} tone/perspective`,
      })
      logger.info(
        "recent feedback: " +
          fiveRejectedPosts.memories.map((memory) => memory.feedback?.reason).join("\n"),
      )
      if (fiveRecentPosts.memories.length > 0) {
        memorySections.push(`Do not repeat content from the recent posts
        <recent_posts>
        ${fiveRecentPosts.memories.map((memory) => `<post>${memory.content}</post>`).join("\n")}
        </recent_posts>`)
      }
      if (fiveRejectedPosts.memories.length > 0) {
        memorySections.push(`These posts were rejected by the user, if the user provided a reason, it is given, use it to avoid more rejections.
        <rejected_posts>
        ${fiveRejectedPosts.memories.map((memory) => `<post>${memory.content}${memory.feedback?.reason ? ` Feedback: "${memory.feedback.reason}"` : ""}</post>`).join("\n")}
        </rejected_posts>`)
      }
      if (fiveRelevantPosts.memories.length > 0) {
        memorySections.push(`These posts are relevant to the topic and tone/perspective, use them to understand the user's preferences. Your post should be unique from these posts.
        <relevant_posts>
        ${fiveRelevantPosts.memories.map((memory) => `<post>${memory.content}</post>`).join("\n")}
        </relevant_posts>`)
      }

      logger.debug(
        `Adjective: ${selectedAdjective} Topic: ${selectedTopic} We got memory text: ` +
          memorySections.join("\n"),
      )
    }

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

    return `You are ${character.name}, creating a Twitter post that reflects your unique voice and perspective. Your post must be less than 280 characters.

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

${memorySections.length > 0 ? `<memories>\n${memorySections.join("\n")}\n</memories>` : ""}

${imageContext ? `\n<images>\n${imageContext}\n</images>` : ""}

<task>
${focusInstruction}
</task>

<requirements>
- YOUR POST CONTENT MUST BE LESS THAN 280 CHARACTERS !! IMPORTANT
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
- YOUR POST CONTENT MUST BE LESS THAN 280 CHARACTERS !! IMPORTANT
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

    await this.updateMetrics()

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

      const uploadUrl = TWITTER_URLS.UPLOAD_MEDIA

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
      const features = getFeatures("post")
      const client = (await this.runtime.getPlatformClient()) as TwitterClient
      if (!client) {
        throw new Error("No client found")
      }
      const authenticatedFetch = await client.getAuthenticatedFetch()

      // Make the GraphQL request to create the tweet
      const response = await authenticatedFetch(TWITTER_URLS.CREATE_TWEET, {
        method: "POST",
        headers: headers as any,
        body: JSON.stringify({
          variables,
          features,
          fieldToggles: {},
        }),
      })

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

        await this.updateMetrics()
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
      await this.memoryAdapter.updateMemory(memoryId, this.agentData.id, {
        status: executed ? "executed" : "rejected",
        executedAt: executed ? new Date() : undefined,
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
        action: "post",
        platform: "twitter",
        limit: 20,
        orderBy: "recency",
      })

      const recentMemories = searchResult.memories || []

      if (recentMemories.length === 0) return 0

      // Count how many had images
      const withImages = recentMemories.filter((memory) =>
        memory.tags?.includes("has_image"),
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
}
