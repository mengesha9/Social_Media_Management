import {
  Action,
  actionsTable,
  agentMetricsTable,
  and,
  asc,
  db,
  desc,
  eq,
  gte,
  ImageSummary,
  imageUploadsTable,
  inArray,
  InferSelectModel,
  isNotNull,
  KnowledgeCitation,
  KnowledgeGroundingConfig,
  KnowledgeGroundingMode,
  sql,
  TwitterAgentSettings,
  TwitterPostContent,
  TwitterSuccessData,
  VideoSummary,
  videoUploadsTable,
} from "@squib/db"
import callLLM from "@squib/llm"
import logger from "@squib/logger"
import { TwitterOAuthClient } from "@squib/twitter-oauth"
import z from "zod"
import { CONFIG } from "../../config"
import { SigmaRuntime } from "../../core/SigmaRuntime"
import { ANTHROPIC_KEY } from "../../index"
import { KnowledgeBaseAdapter, KnowledgeSnippet } from "../../knowledge/KnowledgeBaseAdapter"
import { MemoryAdapter } from "../../memory/MemoryAdapter"
import { DatabaseScheduler } from "../../scheduling/DatabaseScheduler"
import { actionClassificationService } from "../../services/ActionClassificationService"
import { discoverArticles } from "../../services/article-discovery"
import { NotificationService } from "../../services/notification-service"
import { FullTwitterAgent } from "../../types/agent"
import { getActiveDailyTopics } from "../../utils/dailyTopics"
import { getSupabase } from "../../utils/getSupabase"
import { stripKnowledgeMarkers } from "../../utils/knowledge"
import { buildEnhancedPostGenerationPromptV3 } from "./postGenerationPromptV3"

type UserContentInput = {
  type: "string" | "image" | "url" | "document"
  content: string
  filename?: string // For documents and images
  url?: string // For URLs
  imageIds?: string[] // For image uploads
}

type GroundingContext = "auto" | "manual"

type GroundingOverride = {
  context: GroundingContext
  enabled?: boolean
  mode?: KnowledgeGroundingMode
}

type EffectiveGroundingMode = "off" | KnowledgeGroundingMode

/**
 * Twitter Post Client with OAuth 2.0 Support
 *
 * This client handles Twitter posting operations with AI-driven content generation.
 * It includes sophisticated post generation with memory integration, image handling,
 * and variations generation.
 */
export class TwitterPostClient {
  private postingInterval: NodeJS.Timeout | null = null
  private agentData: FullTwitterAgent
  private agentSettings: TwitterAgentSettings
  private isPosting: boolean = false
  private databaseScheduler?: DatabaseScheduler
  private runtime: SigmaRuntime
  private isAuthenticated: boolean = false
  private memoryAdapter: MemoryAdapter | null = null
  private oauthClient: TwitterOAuthClient
  private notificationService: NotificationService

  // Rate limiting for posts
  private postRateLimit: {
    count: number
    limit: number
    resetAt: Date
  } = {
    count: 0,
    limit: 0,
    resetAt: new Date(),
  }

  constructor(
    agentData: FullTwitterAgent,
    runtime: SigmaRuntime,
    oauthClient: TwitterOAuthClient,
    databaseScheduler?: DatabaseScheduler,
  ) {
    this.agentData = agentData
    this.agentSettings = agentData.settings.settings
    this.runtime = runtime
    this.oauthClient = oauthClient
    this.databaseScheduler = databaseScheduler
    this.notificationService = new NotificationService()
  }

  private static normalizeCitations(value: any): KnowledgeCitation[] {
    if (!value || !Array.isArray(value)) {
      return []
    }

    if (value.length === 0) {
      return []
    }

    if (typeof value[0] === "string") {
      return (value as string[])
        .map((marker) => (typeof marker === "string" ? marker.trim() : ""))
        .filter((marker) => marker.length > 0)
        .map((marker) => ({ marker, sourceName: marker }))
    }

    return (value as KnowledgeCitation[]).map((citation) => ({
      marker: citation.marker,
      sourceName: citation.sourceName || citation.marker,
      documentId: citation.documentId,
      sourceSlug: citation.sourceSlug,
      snippet: citation.snippet,
    }))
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

    // Initialize post rate limits from database
    await this.initializePostRateLimit()
  }

  /**
   * Initialize post rate limits from database
   * Queries existing approved posts this week to track against maxPostsPerWeek
   */
  private async initializePostRateLimit(): Promise<void> {
    const now = new Date()
    const weekStart = new Date(now)
    weekStart.setDate(now.getDate() - now.getDay()) // Start of current week (Sunday)
    weekStart.setHours(0, 0, 0, 0)

    const nextWeek = new Date(weekStart)
    nextWeek.setDate(weekStart.getDate() + 7)

    try {
      // Query database for actual post count this week
      const weeklyPosts = await db
        .select({
          count: sql<number>`count(*)::int`,
        })
        .from(actionsTable)
        .where(
          and(
            eq(actionsTable.agentId, this.agentData.id),
            eq(actionsTable.client, "twitter"),
            eq(actionsTable.type, "post"),
            gte(actionsTable.createdAt, weekStart),
            eq(actionsTable.status, "approved"),
          ),
        )

      const currentCount = weeklyPosts[0]?.count || 0

      // Initialize rate limit with actual count from database
      this.postRateLimit = {
        count: currentCount,
        limit: this.agentSettings.maxPostsPerWeek,
        resetAt: nextWeek,
      }

      logger.info("Twitter post rate limit initialized from database", {
        agentId: this.agentData.id,
        weekStart: weekStart.toISOString(),
        currentCount: `${this.postRateLimit.count}/${this.postRateLimit.limit}`,
      })
    } catch (error) {
      logger.error("Failed to initialize post rate limit:", error)
      // Initialize with zero count on error
      this.postRateLimit = {
        count: 0,
        limit: this.agentSettings.maxPostsPerWeek,
        resetAt: nextWeek,
      }
    }
  }

  /**
   * Check if we can create a post based on weekly limit
   */
  private canCreatePost(): boolean {
    // Reset rate limit if week has rolled over
    const now = new Date()
    if (now >= this.postRateLimit.resetAt) {
      const weekStart = new Date(now)
      weekStart.setDate(now.getDate() - now.getDay()) // Start of current week (Sunday)
      weekStart.setHours(0, 0, 0, 0)

      const nextWeek = new Date(weekStart)
      nextWeek.setDate(weekStart.getDate() + 7) // Next Sunday

      this.postRateLimit.count = 0
      this.postRateLimit.resetAt = nextWeek
      logger.info("Post rate limit reset for new week")
    }

    const remainingPosts = this.postRateLimit.limit - this.postRateLimit.count

    if (remainingPosts <= 0) {
      logger.warn("Weekly post limit reached", {
        agentId: this.agentData.id,
        count: this.postRateLimit.count,
        limit: this.postRateLimit.limit,
        resetAt: this.postRateLimit.resetAt.toISOString(),
      })
      return false
    }

    logger.debug("Post rate limit check passed", {
      remaining: remainingPosts,
      count: this.postRateLimit.count,
      limit: this.postRateLimit.limit,
    })

    return true
  }

  /**
   * Create a new Twitter post
   */
  async createPost(): Promise<TwitterSuccessData | null> {
    this.ensureAuthenticated()

    if (this.agentData.type === "engagement_only") {
      logger.info("Skipping Twitter post - agent is engagement-only", {
        agentId: this.agentData.id,
      })
      return null
    }

    // Check if posting is disabled
    if (this.agentSettings.postBehavior === "disabled") {
      logger.info("Skipping Twitter post - posting is disabled", {
        agentId: this.agentData.id,
      })
      return null
    }

    if (this.isPosting) {
      logger.warn("Skipping Twitter post - already posting")
      return null
    }

    // Check if we can create a post based on weekly limit
    if (!this.canCreatePost()) {
      logger.warn("Cannot create post - weekly limit reached", {
        agentId: this.agentData.id,
        count: this.postRateLimit.count,
        limit: this.postRateLimit.limit,
      })
      return null
    }

    this.isPosting = true

    try {
      logger.info("Creating Twitter post")

      let articleMetadata:
        | { url: string; title: string; publishedAt?: string; domain?: string; summary?: string }
        | undefined
      let articleContext: string | undefined
      let shouldUseArticle = false

      if (
        this.agentSettings.articleDiscoveryEnabled &&
        this.agentSettings.articleDiscoverySearchTerms &&
        this.agentSettings.articleDiscoverySearchTerms.length > 0
      ) {
        const onlyMode = this.agentSettings.articleDiscoveryOnlyMode || false
        const ratio = this.agentSettings.articleDiscoveryRatio ?? 0.2

        if (onlyMode) {
          shouldUseArticle = true
          logger.info("Article discovery in only mode - must find article to create post", {
            agentId: this.agentData.id,
          })
        } else {
          const randomValue = Math.random()
          shouldUseArticle = randomValue < ratio
          logger.info("Article discovery in ratio mode", {
            agentId: this.agentData.id,
            ratio,
            randomValue,
            shouldUseArticle,
          })
        }

        if (shouldUseArticle) {
          try {
            logger.info("Article discovery enabled, searching for recent articles", {
              agentId: this.agentData.id,
              searchTerms: this.agentSettings.articleDiscoverySearchTerms,
              onlyMode,
            })

            const articles = await discoverArticles(
              this.agentSettings.articleDiscoverySearchTerms,
              {
                searchTerms: this.agentSettings.articleDiscoverySearchTerms,
                minHoursAgo: this.agentSettings.articleDiscoveryMinHours || 2,
                maxHoursAgo: this.agentSettings.articleDiscoveryMaxHours || 24,
                limit: 1,
              },
            )

            if (articles.length > 0) {
              const article = articles[0]
              articleMetadata = {
                url: article.url,
                title: article.title,
                publishedAt: article.publishedAt,
                domain: article.domain,
                summary: article.summary,
              }
              articleContext = `Recent article: "${article.title}" from ${article.domain}. Published ${article.publishedAt ? new Date(article.publishedAt).toLocaleDateString() : "recently"}. Summary: ${article.summary}\n\nIMPORTANT: You MUST include the article URL (${article.url}) in your post. Reference the article naturally and include the link so readers can access the full article.`

              logger.info("Found article for post", {
                agentId: this.agentData.id,
                articleTitle: article.title,
                articleUrl: article.url,
              })
            } else {
              if (onlyMode) {
                logger.info("No articles found in only mode - skipping post creation", {
                  agentId: this.agentData.id,
                })
                return null
              } else {
                logger.info(
                  "No articles found within time window, proceeding with normal post generation",
                  {
                    agentId: this.agentData.id,
                  },
                )
                shouldUseArticle = false
              }
            }
          } catch (error) {
            logger.error("Article discovery failed", {
              agentId: this.agentData.id,
              error: error instanceof Error ? error.message : String(error),
            })

            if (onlyMode) {
              logger.info("Article discovery failed in only mode - skipping post creation", {
                agentId: this.agentData.id,
              })
              return null
            }
            shouldUseArticle = false
          }
        }
      }

      const autoGrounding = this.getKnowledgeGroundingDefaults("auto")
      const { post, memoryId, variations, thought, knowledgeCitations, imageData } =
        await this.handleCreatePost(
          articleContext ? { type: "string", content: articleContext } : undefined,
          false,
          false,
          {
            context: "auto",
            enabled: autoGrounding.enabled,
            mode: autoGrounding.mode,
          },
        )

      if (imageData && imageData.length > 0) {
        logger.info("📸 Post includes media:", {
          imageCount: imageData.length,
          imageIds: imageData.map((img) => img.imageId),
        })
      }

      if (this.agentSettings.postBehavior === "auto") {
        const postContent: TwitterPostContent = {
          type: "text",
          text: post,
          knowledgeCitations,
        }

        const posted = await this.sendPostToTwitter(postContent, imageData)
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
              variations: [
                {
                  content: post,
                  thought: thought,
                  style: "original",
                  objectives: ["Primary version following character voice and guidelines"],
                  isOriginal: true,
                  knowledgeCitations,
                },
              ],
              selectedIndex: 0,
              imageData: imageData,
              articleMetadata,
            },
          })
          .returning()

        await actionClassificationService.classifyAndStore({
          actionId: autoActionResult[0].id,
          agentId: autoActionResult[0].agentId,
          client: autoActionResult[0].client,
          type: autoActionResult[0].type,
          data: autoActionResult[0].data,
        })

        await this.updateMetrics(imageData && imageData.length > 0)

        // Increment the post rate limit counter
        this.postRateLimit.count++
        logger.debug("Post rate limit updated", {
          count: this.postRateLimit.count,
          limit: this.postRateLimit.limit,
        })

        // Update memory to mark as executed
        if (memoryId) {
          await this.updatePostMemoryAsExecuted(memoryId, autoActionResult[0].id, true, posted)
        }

        return posted
      } else if (this.agentSettings.postBehavior === "approval") {
        const postContent: TwitterPostContent = {
          type: "text",
          text: post,
          knowledgeCitations,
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
              memoryId,
              content: postContent,
              variations: [
                {
                  content: post,
                  thought: thought,
                  style: "original",
                  objectives: ["Primary version following character voice and guidelines"],
                  isOriginal: true,
                  knowledgeCitations,
                },
              ],
              selectedIndex: 0,
              imageData: imageData,
              articleMetadata,
            },
          })
          .returning()

        await actionClassificationService.classifyAndStore({
          actionId: pendingActionResult[0].id,
          agentId: pendingActionResult[0].agentId,
          client: pendingActionResult[0].client,
          type: pendingActionResult[0].type,
          data: pendingActionResult[0].data,
        })

        // Store memory ID mapping for later use in approval/rejection
        if (memoryId) {
          await this.runtime.setCache(
            `action_memory_${pendingActionResult[0].id}`,
            memoryId,
            new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
          )
        }

        // Send SMS notification if enabled
        if (this.notificationService.isEnabled()) {
          await this.notificationService.notifyActionCreated(
            pendingActionResult[0],
            this.agentData.id,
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
  async handleCreatePost(
    userContent?: UserContentInput,
    generateVariations: boolean = false,
    analyzeImages: boolean = false,
    groundingOverride: GroundingOverride = { context: "auto" },
    providedEphemeralContext?: string,
  ): Promise<{
    post: string
    memoryId: string
    variations: any[]
    thought: string
    knowledgeCitations: KnowledgeCitation[]
    imageData?: Array<{ id: string; url: string; summary: ImageSummary; imageId: string }>
  }> {
    try {
      const character = this.agentData.character
      if (!character) {
        throw new Error("No character data available for agent")
      }

      const groundingContext = groundingOverride.context ?? "auto"
      const defaultGrounding = this.getKnowledgeGroundingDefaults(groundingContext)
      const overrideEnabled = groundingOverride.enabled
      const overrideMode = groundingOverride.mode
      const knowledgeEnabled =
        overrideMode != null ? true : (overrideEnabled ?? defaultGrounding.enabled)
      const effectiveKnowledgeMode: EffectiveGroundingMode = knowledgeEnabled
        ? (overrideMode ?? defaultGrounding.mode)
        : "off"

      logger.info("[TwitterPostClient] Knowledge grounding configuration", {
        agentId: this.agentData.id,
        context: groundingContext,
        enabled: knowledgeEnabled,
        mode: effectiveKnowledgeMode,
        overrideEnabled: overrideEnabled !== undefined,
        overrideMode,
      })

      // Handle image content type by fetching image data and summaries
      let imageContext = ""
      let imageData: Array<{ id: string; url: string; summary: ImageSummary; imageId: string }> = []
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

            if (!image) {
              logger.warn(`Image ${imageId} not found`)
              continue
            }

            // If analyzeImages is false and image has no summary, that's fine
            if (!analyzeImages && !image.ai_summary) {
              logger.info(`Image ${imageId} will be attached without analysis`)
            } else if (analyzeImages && !image.ai_summary) {
              logger.warn(`Image ${imageId} was requested to be analyzed but has no summary`)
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
              id: image.id,
              url: imageUrl,
              summary: image.ai_summary || ({} as ImageSummary), // Empty object if no summary
              imageId: image.id,
            })
            selectedImageIds.push(image.id)
          }

          if (imageData.length > 0 && analyzeImages) {
            // Only build image context if analyzeImages is true
            imageContext = imageData
              .filter((img) => img.summary && Object.keys(img.summary).length > 0) // Only use images with summaries
              .map((img, index) => {
                const summary = img.summary
                return `Image ${index + 1}: ${summary.subjects?.join(", ")} in ${summary.setting?.location} (${summary.setting?.environment}). ${summary.activity}. Mood: ${summary.mood}. Visual style: ${summary.style}, ${summary.quality} quality. Colors: ${summary.colors?.dominant_colors?.join(", ")} with ${summary.colors?.color_mood} mood. ${summary.lighting?.type} lighting that is ${summary.lighting?.quality}.`
              })
              .join("\n")
          }

          logger.info(
            `Loaded ${imageData.length} images for post generation${analyzeImages ? " with context" : " without context analysis"}`,
          )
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
          knowledgeCitations: [],
        }
      }

      // Check for daily topics (these override normal topic selection)
      const dailyTopics = getActiveDailyTopics(character.dailyTopics as any)

      // Extract daily engagement rules from character
      let dailyEngagementRules: Array<{ topic: string; guideline: string }> | null = null
      if (character.dailyEngagementRules && Array.isArray(character.dailyEngagementRules)) {
        dailyEngagementRules = character.dailyEngagementRules as Array<{
          topic: string
          guideline: string
        }>
        logger.info(`✅ POST - Found ${dailyEngagementRules.length} engagement rules`)
        logger.info(
          `📋 POST - Engagement rules topics: ${dailyEngagementRules.map((r) => r.topic).join(", ")}`,
        )
      } else {
        logger.info(`❌ POST - No engagement rules found in character data`)
      }

      // Check for active tone preset to influence initial post generation
      const { TonePresetManager } = await import("../../services/TonePresetManager")
      const tonePresetManager = new TonePresetManager()
      const activePreset = await tonePresetManager.getActivePreset(this.agentData.id)

      // Select topic and adjective for context
      let selectedTopic: string | undefined
      let selectedAdjective: string | undefined

      if (activePreset) {
        // Use tone preset to influence selection
        logger.info(
          `🎨 Using active tone preset for initial post generation: "${activePreset.name}"`,
          {
            primaryTone: activePreset.primaryTone,
            secondaryTone: activePreset.secondaryTone,
          },
        )

        // Select topic normally (or could bias based on tone in future)
        selectedTopic = character.topics?.[Math.floor(Math.random() * character.topics.length)]

        // Use primary tone as the adjective to influence post style
        selectedAdjective = activePreset.primaryTone
      } else {
        // No preset: use current random selection (backward compatible)
        logger.info(`🎲 No active tone preset, using random topic/adjective selection`)
        selectedTopic = character.topics?.[Math.floor(Math.random() * character.topics.length)]
        selectedAdjective =
          character.adjectives?.[Math.floor(Math.random() * character.adjectives.length)]
      }

      // Determine if we should use all topics and adjectives for user content
      let useAllTopicsAndAdjectives = false
      if (userContent?.type === "string" || userContent?.type === "image") {
        // User provided content - use all topics and adjectives
        useAllTopicsAndAdjectives = true
      }

      // Get post length constraints from character, capping at Twitter's 280 character limit
      // Ensure minimum length is at least 40 chars (very short tweets are low quality)
      // and maximum is at most 280 (Twitter's limit)
      const rawMaxLength = character.postLengthConstraints?.max || 280
      const rawMinLength = character.postLengthConstraints?.min || 60

      let maxLength = Math.min(Math.max(rawMaxLength, 100), 280) // At least 100, at most 280
      let minLength = Math.max(Math.min(rawMinLength, 40), 40) // At least 40

      // Defensive check: ensure min <= max (fix bad data from old bug)
      if (minLength > maxLength) {
        logger.warn(
          `Twitter post constraints had min > max (${minLength} > ${maxLength}). Using defaults.`,
        )
        minLength = 60
        maxLength = 280
      }

      logger.debug(
        `[TwitterPostClient] Post length constraints: raw(${rawMinLength}-${rawMaxLength}) → adjusted(${minLength}-${maxLength})`,
      )

      const postSchema = z.object({
        post: z.string(),
        thought: z.string(),
        rulesApplied: z.array(z.string()).optional(),
        avoidedPatterns: z.array(z.string()).optional(),
        knowledgeCitations: z.array(z.string()).optional(),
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
      let knowledgeCitations: KnowledgeCitation[] = []

      // Determine ephemeral context: use provided OR fetch persisted from database
      let ephemeralContext = providedEphemeralContext || undefined

      // If no ephemeral context provided, check for persisted context in database
      if (!ephemeralContext && character.ephemeralContext) {
        const expiresAt = new Date(character.ephemeralContext.expiresAt)
        const now = new Date()

        if (expiresAt > now) {
          ephemeralContext = character.ephemeralContext.text
          logger.info("[TwitterPostClient] Using persisted ephemeral context", {
            characterId: character.id,
            expiresAt: character.ephemeralContext.expiresAt,
          })
        } else {
          logger.info("[TwitterPostClient] Persisted ephemeral context expired", {
            characterId: character.id,
          })
        }
      }

      const documentQuery =
        selectedTopic && selectedAdjective
          ? `${selectedTopic} ${selectedAdjective} insights`
          : selectedTopic
            ? `${selectedTopic} insights`
            : selectedAdjective
              ? `${selectedAdjective} content insights`
              : "general knowledge insights"

      let knowledgeSnippets: KnowledgeSnippet[] = []
      let knowledgeSourceMap: KnowledgeCitation[] = []

      if (effectiveKnowledgeMode !== "off") {
        const retrievalMode: "strict" | "loose" =
          effectiveKnowledgeMode === "strict" ? "strict" : "loose"
        const knowledgeLimit =
          groundingContext === "manual"
            ? effectiveKnowledgeMode === "strict"
              ? 10
              : 8
            : effectiveKnowledgeMode === "strict"
              ? 8
              : 6

        try {
          const knowledgeAdapter = new KnowledgeBaseAdapter(this.memoryAdapter || undefined)
          const knowledgeResult = await knowledgeAdapter.retrieveKnowledge({
            agentId: this.agentData.id,
            query: documentQuery,
            limit: knowledgeLimit,
            mode: retrievalMode,
          })

          knowledgeSnippets = knowledgeResult.snippets
          knowledgeSourceMap = knowledgeSnippets.map((snippet, index) => {
            const rawSnippet = snippet.content?.trim() ?? ""
            const sourceName =
              (snippet.source?.name && snippet.source?.name.trim().length > 0
                ? snippet.source?.name.trim()
                : undefined) ??
              (snippet.source?.slug ? snippet.source.slug.replace(/_/g, " ") : undefined) ??
              `Document ${index + 1}`

            return {
              marker: `KB${index + 1}`,
              sourceName,
              documentId: snippet.source?.id,
              sourceSlug: snippet.source?.slug,
              snippet: rawSnippet,
            }
          })

          logger.info("[TwitterPostClient] Knowledge retrieval summary", {
            agentId: this.agentData.id,
            context: groundingContext,
            mode: retrievalMode,
            snippetCount: knowledgeSnippets.length,
          })

          if (retrievalMode === "strict" && knowledgeSnippets.length === 0) {
            logger.error("[TwitterPostClient] Strict grounding failed: no snippets retrieved", {
              agentId: this.agentData.id,
              context: groundingContext,
              query: documentQuery,
            })
            throw new Error(
              "Knowledge grounding (strict) failed: no approved knowledge matched the request.",
            )
          }
        } catch (error) {
          if (retrievalMode === "strict") {
            throw error instanceof Error ? error : new Error(String(error))
          }

          logger.warn("[TwitterPostClient] Knowledge retrieval failed in loose mode", {
            agentId: this.agentData.id,
            context: groundingContext,
            query: documentQuery,
            error,
          })

          knowledgeSnippets = []
          knowledgeSourceMap = []
        }
      } else {
        logger.debug("[TwitterPostClient] Knowledge grounding disabled for this run", {
          agentId: this.agentData.id,
          context: groundingContext,
        })
      }

      const documentKnowledgeBlock =
        effectiveKnowledgeMode !== "off" && knowledgeSnippets.length > 0
          ? (() => {
              const docKnowledge = knowledgeSnippets
                .map((snippet, index) => {
                  const citation = `KB${index + 1}`
                  const importance = (snippet.importance || "medium").toUpperCase()
                  const sourceName =
                    snippet.source?.name || snippet.source?.slug || "knowledge source"
                  return `[${citation}] [${importance}] ${snippet.content} (Source: ${sourceName})`
                })
                .join("\n")

              const directive =
                effectiveKnowledgeMode === "strict"
                  ? "STRICT MODE: You must only use the approved facts in <document_knowledge>. Every factual statement must include the corresponding [KB#] marker. If none of the snippets apply, do not invent facts—rewrite the tweet so it still cites a snippet."
                  : "Use the approved facts in <document_knowledge> whenever they strengthen the tweet. When you use a fact, include the matching [KB#] marker in the copy."

              return `<document_knowledge_instructions>
${directive}
</document_knowledge_instructions>
<document_knowledge>
${docKnowledge}
</document_knowledge>`
            })()
          : undefined

      logger.info("[TwitterPostClient] Document knowledge block status", {
        agentId: this.agentData.id,
        context: groundingContext,
        effectiveKnowledgeMode,
        snippetCount: knowledgeSnippets.length,
        hasDocumentKnowledgeBlock: !!documentKnowledgeBlock,
      })

      const normalizeKnowledgeCitations = (value: any): KnowledgeCitation[] => {
        const baseCitations = TwitterPostClient.normalizeCitations(value)
        if (baseCitations.length === 0) {
          return baseCitations
        }

        return baseCitations.map((citation) => {
          const match = knowledgeSourceMap.find((entry) => entry.marker === citation.marker)
          if (!match) {
            return {
              ...citation,
              snippet: citation.snippet,
            }
          }

          return {
            marker: citation.marker,
            sourceName: match.sourceName,
            documentId: match.documentId,
            sourceSlug: match.sourceSlug,
            snippet: match.snippet ?? citation.snippet,
          }
        })
      }

      // Fetch recent posts for deduplication (any status - we don't want similar content even if rejected)
      const recentActions = await db.query.actionsTable.findMany({
        where: and(
          eq(actionsTable.agentId, this.agentData.id),
          eq(actionsTable.client, "twitter"),
          eq(actionsTable.type, "post"),
        ),
        orderBy: [desc(actionsTable.createdAt)],
        limit: 10,
      })
      const recentPosts = recentActions
        .map((action) => {
          const data = action.data as { content?: { text?: string } }
          return data?.content?.text
        })
        .filter((text): text is string => !!text)

      logger.info(
        `[TwitterPostClient] Fetched ${recentPosts.length} recent posts for deduplication`,
      )

      // First generate the original post
      while (retryCount < maxRetries && !success) {
        try {
          // Create enhanced prompt with structured memory context using V3 system
          const prompt = await buildEnhancedPostGenerationPromptV3({
            character,
            selectedTopic,
            selectedAdjective,
            useAllTopicsAndAdjectives,
            agentData: this.agentData,
            userContent: userContent?.content,
            ephemeralContext,
            minLength,
            maxLength,
            imageContext,
            dailyTopics,
            dailyEngagementRules,
            knowledgeSnippets,
            knowledgeMode: effectiveKnowledgeMode,
            documentKnowledgeBlock,
            recentPosts,
          })

          // Generate post using LLM
          logger.info("=".repeat(80))
          logger.info("🤖 CALLING LLM FOR POST GENERATION")
          logger.info("=".repeat(80))
          logger.info(`   Provider: Anthropic`)
          logger.info(`   Model: Claude (large)`)
          logger.info(`   Max Tokens: 6000`)
          logger.info(`   Temperature: 0.8`)
          logger.info(`   Attempt: ${retryCount + 1}/${maxRetries}`)
          logger.info("=".repeat(80))

          const llmStartTime = Date.now()
          const response = await callLLM<z.infer<typeof postSchema>>(prompt, {
            apiKey: ANTHROPIC_KEY,
            provider: "anthropic",
            modelSize: "large",
            maxTokens: 6000,
            maxTimeout: 30000,
            temperature: 0.8,
            zodSchema: postSchema,
            tracking: {
              agentId: this.agentData.id,
              userId: this.agentData.userId ?? undefined,
              flowType: "agent-workflow",
              tags: [
                "sigma-engine",
                "channel:twitter",
                "operation:compose",
                `kb:${effectiveKnowledgeMode}`,
              ],
            },
          })
          const llmDuration = Date.now() - llmStartTime

          logger.info("=".repeat(80))
          logger.info("✅ LLM RESPONSE RECEIVED")
          logger.info("=".repeat(80))
          logger.info(`   Duration: ${llmDuration}ms`)
          logger.info(`   Response valid: ${!!(response && response.post && response.thought)}`)
          logger.info("-".repeat(80))

          if (!response || !response.post || !response.thought) {
            logger.warn("Invalid response format from LLM", response)
            throw new Error("Invalid response format from LLM")
          }

          generatedPost = response.post.trim()
          thought = response.thought.trim()
          rulesApplied = response.rulesApplied || []
          avoidedPatterns = response.avoidedPatterns || []
          knowledgeCitations = normalizeKnowledgeCitations(response.knowledgeCitations || [])

          if (effectiveKnowledgeMode !== "off") {
            logger.info("[TwitterPostClient] Knowledge citations returned", {
              agentId: this.agentData.id,
              mode: effectiveKnowledgeMode,
              markers: knowledgeCitations.map((citation) => citation.marker),
              count: knowledgeCitations.length,
            })

            if (effectiveKnowledgeMode === "strict" && knowledgeCitations.length === 0) {
              throw new Error(
                "Strict knowledge grounding requested but the model returned no [KB#] citations.",
              )
            }

            if (effectiveKnowledgeMode === "loose" && knowledgeCitations.length === 0) {
              logger.warn("[TwitterPostClient] Loose grounding returned no citations", {
                agentId: this.agentData.id,
                context: groundingContext,
              })
            }
          }

          logger.info("📝 LLM OUTPUT:")
          logger.info("-".repeat(80))
          logger.info(`GENERATED POST (${generatedPost.length} chars):`)
          logger.info(`"${generatedPost}"`)
          logger.info("-".repeat(80))
          logger.info(`THOUGHT PROCESS:`)
          logger.info(`"${thought}"`)
          logger.info("-".repeat(80))
          logger.info(`RULES APPLIED (${rulesApplied.length}):`)
          rulesApplied.forEach((rule, i) => logger.info(`   ${i + 1}. ${rule}`))
          logger.info("-".repeat(80))
          logger.info(`PATTERNS AVOIDED (${avoidedPatterns.length}):`)
          avoidedPatterns.forEach((pattern, i) => logger.info(`   ${i + 1}. ${pattern}`))
          logger.info("=".repeat(80))

          // Validate post length with tolerance
          // Allow 15% tolerance on length constraints to avoid excessive retries
          const tolerance = 0.15
          const minWithTolerance = minLength * (1 - tolerance)
          const maxWithTolerance = maxLength * (1 + tolerance)

          if (
            generatedPost.length >= minWithTolerance &&
            generatedPost.length <= maxWithTolerance
          ) {
            success = true
            if (generatedPost.length < minLength || generatedPost.length > maxLength) {
              logger.info(
                `Post length (${generatedPost.length} chars) within tolerance of target (${minLength}-${maxLength})`,
              )
            }
            break // Success!
          } else {
            retryCount++
            logger.warn(
              `Post length validation failed (${generatedPost.length} chars). Target: ${minLength}-${maxLength} (tolerance: ${minWithTolerance.toFixed(0)}-${maxWithTolerance.toFixed(0)}). Retry ${retryCount}/${maxRetries}`,
            )

            if (retryCount >= maxRetries) {
              // Instead of throwing, use the post anyway if it's not completely unreasonable
              // This prevents agent crashes from overly strict length validation
              const isReasonableLength = generatedPost.length >= 40 && generatedPost.length <= 320
              if (isReasonableLength) {
                logger.warn(
                  `Max retries reached, but post length (${generatedPost.length}) is reasonable. Using post anyway to prevent agent crash.`,
                )
                success = true
                break
              } else {
                throw new Error(
                  `Failed to generate post within length constraints after ${maxRetries} attempts. Last attempt: ${generatedPost.length} characters (min: ${minLength}, max: ${maxLength})`,
                )
              }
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

      // Only generate variations if explicitly requested
      if (generateVariations) {
        logger.info("⚡️ TONE VARIANT SYSTEM ACTIVE - NEW CODE PATH")
        try {
          const { ToneVariantGenerator } = await import("../../services/ToneVariantGenerator")
          const { ToneAnalyticsTracker } = await import("../../services/ToneAnalyticsTracker")

          const toneGenerator = new ToneVariantGenerator()
          const analyticsTracker = new ToneAnalyticsTracker()

          const toneVariants = await toneGenerator.generateToneVariants({
            agentData: this.agentData,
            character,
            originalContent: generatedPost,
            originalThought: thought,
            platform: "twitter",
            variantCount: 3,
            context: {
              topic: selectedTopic,
              adjective: selectedAdjective,
              userContent: userContent?.content,
            },
          })

          variations = toneVariants.map((variant) => ({
            content: variant.content,
            thought: variant.thought,
            tone: variant.tone,
            objectives: variant.objectives,
            lengthType: variant.lengthType,
            knowledgeCitations: [],
          }))

          logger.info(`✅ TONE VARIANTS GENERATED: ${variations.length} variants`, {
            tones: variations.map((v) => v.tone?.label),
          })

          // Add original post as first variation with tone preset metadata (if used)
          let originalToneMetadata: any

          if (activePreset) {
            // Use the platform-specific override if available, otherwise use base distribution
            const platformOverride = activePreset.platformOverrides?.twitter
            const toneDistribution = platformOverride || activePreset.toneDistribution

            originalToneMetadata = {
              label: "original",
              description: `Generated using the ${activePreset.name} tone profile`,
              presetName: activePreset.name,
              presetId: activePreset.id,
              toneDistribution,
              primaryTone: activePreset.primaryTone,
              secondaryTone: activePreset.secondaryTone,
              vocabularyHints: [],
              syntaxPreference: `${activePreset.primaryTone} tone via preset`,
              emojiPreference: "none" as const,
            }

            logger.info(`📊 Original post metadata includes tone preset: "${activePreset.name}"`, {
              distribution: toneDistribution,
            })
          } else {
            // No preset: use the selected adjective as the tone
            originalToneMetadata = {
              label: "original",
              description: "Original generated version",
              presetName: null,
              presetId: null,
              toneDistribution: null,
              primaryTone: selectedAdjective || "default",
              secondaryTone: null,
              vocabularyHints: [],
              syntaxPreference: "Default character style",
              emojiPreference: "none" as const,
            }

            logger.info(
              `📊 Original post metadata: default tone (${selectedAdjective || "default"})`,
            )
          }

          variations.unshift({
            content: generatedPost,
            thought,
            tone: originalToneMetadata,
            objectives: ["Primary version following character voice"],
            lengthType: "standard" as const,
            knowledgeCitations,
            isOriginal: true,
          })
        } catch (error) {
          logger.error("❌ TONE VARIANT GENERATION FAILED:", error)
          throw error
        }
      } else {
        logger.debug("📝 Skipping variation generation (not requested)")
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
              groundingMode: effectiveKnowledgeMode,
              knowledgeCitations:
                knowledgeCitations.length > 0
                  ? knowledgeCitations.map((citation) => citation.marker)
                  : undefined,
            },
            status: "pending",
            tags: [
              ...(selectedTopic ? [selectedTopic] : []),
              ...(selectedAdjective ? [selectedAdjective] : []),
              ...(imageData.length > 0 ? ["has_image"] : []),
              ...(variations.length > 0 ? ["has_variations"] : []),
              ...(knowledgeCitations.length > 0 ? ["has_knowledge_citations"] : []),
              ...(effectiveKnowledgeMode !== "off"
                ? [`kb_grounding_${effectiveKnowledgeMode}`]
                : []),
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
                id: selectedImage.id,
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
        knowledgeCitations,
        imageData: imageData.length > 0 ? imageData : undefined,
      }
    } catch (error) {
      logger.error("Failed to generate Twitter post:", error)
      throw error
    }
  }

  /**
   * Send a post directly (for approved actions)
   */
  async sendPost(
    content: TwitterPostContent,
    memoryId?: string,
    actionId?: string,
    imageData?: Array<{ url: string; summary?: ImageSummary; imageId?: string; id?: string }>,
  ): Promise<TwitterSuccessData> {
    this.ensureAuthenticated()
    const postData = await this.sendPostToTwitter(content, imageData)

    // Update memory if provided (for approved actions)
    if (memoryId && actionId) {
      await this.updatePostMemoryAsExecuted(memoryId, actionId, true, postData)
    }

    await this.updateMetrics(imageData && imageData.length > 0)

    return postData
  }

  /**
   * Actually send the post to Twitter using OAuth client
   */
  private async sendPostToTwitter(
    content: TwitterPostContent,
    imageData?: Array<{ url: string; summary?: ImageSummary; imageId?: string; id?: string }>,
  ): Promise<TwitterSuccessData> {
    try {
      if (!["text", "image"].includes(content.type)) {
        throw new Error(`Twitter post content type "${content.type}" is not supported yet`)
      }

      let mediaIds: string[] = []

      // Handle image uploads if imageData is provided, regardless of content type
      if (imageData && imageData.length > 0) {
        logger.info("🎨 Starting Twitter media upload process:", {
          imageCount: imageData.length,
          imageIds: imageData.map((img) => img.imageId || img.id),
          urls: imageData.map((img) => img.url.substring(0, 100) + "..."),
        })
        logger.info(`Uploading ${imageData.length} images to Twitter...`)

        // Validate image count (max 2 images per post)
        if (imageData.length > 2) {
          logger.warn(`Too many images (${imageData.length}), using first 2 only`)
          imageData = imageData.slice(0, 2)
        }

        const uploadPromises: Promise<string | null>[] = []

        // Upload each image to Twitter
        for (const image of imageData) {
          const uploadPromise = this.uploadSingleMediaToTwitter(image).catch((error) => {
            const imageId = image.imageId || image.id || "unknown"
            logger.error(`Failed to upload image ${imageId}:`, {
              error: error instanceof Error ? error.message : error,
              imageUrl: image.url ? image.url.substring(0, 100) + "..." : "No URL",
              imageId: imageId,
              hasImageId: !!image.imageId,
              hasId: !!image.id,
              imageSummary: image.summary ? "Present" : "Missing",
            })
            return null // Return null for failed uploads
          })
          uploadPromises.push(uploadPromise)
        }

        // Wait for all uploads (successful or failed)
        const uploadResults = await Promise.all(uploadPromises)

        // Filter out failed uploads
        mediaIds = uploadResults.filter((id): id is string => id !== null)

        logger.info("📊 Media upload results:", {
          attempted: imageData.length,
          successful: mediaIds.length,
          failed: imageData.length - mediaIds.length,
          mediaIds: mediaIds,
        })

        if (mediaIds.length === 0 && imageData.length > 0) {
          // All uploads failed - decide whether to fail or continue with text only
          logger.error("❌ All media uploads failed!")
          logger.error("All media uploads failed")
          throw new Error("Failed to upload any images to Twitter")
        } else if (mediaIds.length < imageData.length) {
          // Partial failure
          logger.warn(`⚠️ Partial upload success: ${mediaIds.length}/${imageData.length} images`)
          logger.warn(`Uploaded ${mediaIds.length}/${imageData.length} images successfully`)
        } else {
          logger.info("✅ All images uploaded successfully!")
          logger.info(`Successfully uploaded ${mediaIds.length} images to Twitter`)
        }
      }

      // Use OAuth client to create the tweet with media IDs
      const sanitizedText = stripKnowledgeMarkers(content.text)

      logger.info("🐦 Creating tweet:", {
        textLength: sanitizedText.length,
        hasMedia: mediaIds.length > 0,
        mediaCount: mediaIds.length,
        removedKnowledgeMarkers: sanitizedText.length !== content.text.length,
      })

      const response = await this.oauthClient.createTweet(sanitizedText, mediaIds)

      // OAuth API v2 response format (properly typed)
      const tweetId = response.data.id

      logger.info("🎉 Tweet created successfully!", {
        tweetId: tweetId,
        url: `https://twitter.com/user/status/${tweetId}`,
        withMedia: mediaIds.length > 0,
        mediaCount: mediaIds.length,
      })

      logger.info(
        `Successfully created Twitter post with ID: ${tweetId}${mediaIds.length > 0 ? ` (with ${mediaIds.length} images)` : ""}`,
      )

      return {
        tweetId: tweetId,
        url: `https://twitter.com/user/status/${tweetId}`,
        postedAt: new Date(),
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error)
      const sanitizedText = stripKnowledgeMarkers(content.text)
      logger.error("Failed to send Twitter post:", {
        error: errorMessage,
        errorStack: error instanceof Error ? error.stack : undefined,
        contentType: content.type,
        textLength: sanitizedText.length,
        hasImageData: !!imageData,
        imageDataCount: imageData?.length || 0,
      })

      // Check if this is an OAuth error that requires re-authentication
      const lowerErrorMessage = errorMessage.toLowerCase()
      // ONLY actual OAuth errors that require re-authentication (conservative approach)
      // Removed broad patterns like "unauthorized", "forbidden", "access denied" that could be temporary
      const oauthFailurePatterns = [
        "invalid_token",
        "token_expired",
        "invalid_grant",
        "invalid_client",
        "token_revoked",
        "authorization_revoked",
        "token expired and no refresh token available",
        "oauth validation failed",
        "oauth re-authentication required",
      ]

      const isOAuthError = oauthFailurePatterns.some((pattern) =>
        lowerErrorMessage.includes(pattern),
      )

      if (isOAuthError) {
        logger.error(
          "🚨 OAuth error detected in sendPostToTwitter - triggering OAuth failure handling",
          {
            errorMessage,
            isOAuthError,
            agentId: this.agentData.id,
            timestamp: new Date().toISOString(),
          },
        )

        // The OAuth failure callback should have already been triggered by the TwitterOAuthClient,
        // but we need to ensure the runtime knows to stop and trigger re-authentication
        if (this.runtime) {
          try {
            // Stop the runtime to prevent further failed requests
            await this.runtime.stop()
            logger.info("🛑 Runtime stopped due to OAuth failure in post client")
          } catch (stopError) {
            logger.error("❌ Failed to stop runtime after OAuth failure:", stopError)
          }
        }
      }
      throw error
    }
  }

  /**
   * Upload a single media item to Twitter
   */
  private async uploadSingleMediaToTwitter(image: {
    url: string
    summary?: ImageSummary
    imageId?: string
    id?: string
  }): Promise<string> {
    const imageId = image.imageId || image.id || "unknown"

    try {
      logger.info(`📤 Uploading image ${imageId}:`, {
        url: image.url.substring(0, 100) + "...",
        hasGif: image.url.toLowerCase().includes(".gif"),
        summary: image.summary
          ? {
              subjects: image.summary.subjects,
              mood: image.summary.mood,
              quality: image.summary.quality,
            }
          : "No summary available",
      })

      // Determine media category based on URL extension
      let mediaCategory: "tweet_image" | "tweet_video" = "tweet_image"

      const urlLower = image.url.toLowerCase()
      if (urlLower.includes(".mp4") || urlLower.includes(".mov") || urlLower.includes(".mpeg")) {
        mediaCategory = "tweet_video"
      }

      // Upload using the OAuth client (will automatically use chunked upload for videos)
      const mediaId = await this.oauthClient.uploadMediaFromUrl(image.url, mediaCategory)

      logger.info(`✅ Image ${imageId} uploaded successfully! Twitter media ID: ${mediaId}`)
      logger.debug(`Uploaded image ${imageId} to Twitter with media ID: ${mediaId}`)
      return mediaId
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error)

      logger.error(`❌ Failed to upload image ${imageId}:`, errorMessage)
      logger.error(`Error uploading image ${imageId} to Twitter:`, {
        error: errorMessage,
        errorStack: error instanceof Error ? error.stack : undefined,
        imageId: imageId,
        imageUrl: image.url ? image.url.substring(0, 100) + "..." : "No URL",
      })

      // Check if this is an OAuth error that requires re-authentication
      const lowerErrorMessage = errorMessage.toLowerCase()

      // ONLY actual OAuth errors that require re-authentication (conservative approach)
      // Removed broad patterns like "unauthorized", "forbidden", "access denied" that could be temporary
      const oauthFailurePatterns = [
        "invalid_token",
        "token_expired",
        "invalid_grant",
        "invalid_client",
        "token_revoked",
        "authorization_revoked",
        "token expired and no refresh token available",
        "oauth validation failed",
        "oauth re-authentication required",
      ]

      const isOAuthError = oauthFailurePatterns.some((pattern) =>
        lowerErrorMessage.includes(pattern),
      )

      if (isOAuthError) {
        logger.error(
          "🚨 OAuth error detected in uploadSingleMediaToTwitter - triggering OAuth failure handling",
          {
            errorMessage,
            isOAuthError,
            agentId: this.agentData.id,
            imageId,
            timestamp: new Date().toISOString(),
          },
        )

        // Stop the runtime to prevent further failed requests
        if (this.runtime) {
          try {
            await this.runtime.stop()
            logger.info("🛑 Runtime stopped due to OAuth failure in media upload")
          } catch (stopError) {
            logger.error("❌ Failed to stop runtime after OAuth failure:", stopError)
          }
        }
      }

      throw error
    }
  }

  async setupPostingInterval(): Promise<void> {
    if (!this.agentSettings) {
      logger.warn("No agent settings found, skipping posting interval setup")
      return
    }

    // Check if posting is disabled via postBehavior setting
    if (this.agentSettings.postBehavior === "disabled") {
      logger.info("Posting disabled (postBehavior = disabled)")
      return
    }

    const maxPostsPerWeek = this.agentSettings.maxPostsPerWeek
    if (maxPostsPerWeek <= 0) {
      logger.info("Posting disabled (maxPostsPerWeek = 0)")
      return
    }

    // Check if agent is engagement-only (cannot post)
    if (this.agentData.type === "engagement_only") {
      logger.info("Agent is engagement-only, skipping posting interval setup")
      return
    }

    // Use DatabaseScheduler if available, otherwise fallback to setInterval
    if (this.databaseScheduler) {
      // Calculate correct weekly interval - user sets posts per week
      const weekInMs = 7 * 24 * 60 * 60 * 1000
      const intervalMs = weekInMs / maxPostsPerWeek

      logger.info(
        `Setting up persistent Twitter posting schedule: ${maxPostsPerWeek} posts/week (every ${Math.round(intervalMs / 1000 / 60)} minutes)`,
      )

      const frequencyConfig = {
        maxPerWeek: maxPostsPerWeek,
        maxPerDay: Math.ceil(maxPostsPerWeek / 7), // Distribute weekly posts across days
        intervalMs: intervalMs,
        randomOffset: true,
        quietHours: {
          start: "22:00",
          end: "08:00",
        },
      }

      this.databaseScheduler
        .createPostingSchedule(this.agentData.id, "twitter", "post", frequencyConfig)
        .catch((error) => {
          logger.error("Failed to create persistent posting schedule:", error)
          // Fallback to setInterval if database scheduling fails
          this.setupLegacyInterval(maxPostsPerWeek)
        })

      if (CONFIG.twitter.createInitialPost) {
        logger.info("Initial post enabled, will post in 5 seconds")
        setTimeout(() => {
          this.createPost()
        }, 5000)
      }
    } else {
      // Legacy setInterval approach
      this.setupLegacyInterval(maxPostsPerWeek)
    }
  }

  /**
   * Legacy setInterval setup for backward compatibility
   */
  private setupLegacyInterval(maxPostsPerWeek: number): void {
    // Calculate correct weekly interval - user sets posts per week
    const weekInMs = 7 * 24 * 60 * 60 * 1000
    const intervalMs = weekInMs / maxPostsPerWeek

    logger.info(
      `Setting up legacy Twitter posting interval: ${maxPostsPerWeek} posts/week (every ${Math.round(intervalMs / 1000 / 60)} minutes)`,
    )

    // Only create initial post if posting is enabled (defensive check for legacy path)
    if (CONFIG.twitter.createInitialPost && this.agentSettings.postBehavior !== "disabled") {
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
  async start(): Promise<void> {
    logger.info("Starting Twitter post client...")
    await this.setupPostingInterval()
    logger.info("Twitter post client started successfully")
  }

  /**
   * Increment the post counter (called after manual approval)
   * Public method so TwitterClient can call it after approving a post
   */
  incrementPostCounter(): void {
    this.postRateLimit.count++
    logger.debug("Post rate limit incremented (manual approval)", {
      agentId: this.agentData.id,
      count: this.postRateLimit.count,
      limit: this.postRateLimit.limit,
    })
  }

  /**
   * Stop the posting client
   */
  async stop(): Promise<void> {
    logger.info("Stopping Twitter post client...")

    // Clear legacy posting interval
    if (this.postingInterval) {
      clearInterval(this.postingInterval)
      this.postingInterval = null
    }

    // Cancel database schedules if using DatabaseScheduler
    if (this.databaseScheduler) {
      try {
        await this.databaseScheduler.cancelAgentSchedules(this.agentData.id)
        logger.info("Cancelled persistent posting schedules")
      } catch (error) {
        logger.error("Failed to cancel persistent posting schedules:", error)
      }
    }

    this.isAuthenticated = false
    this.isPosting = false

    logger.info("Twitter post client stopped")
  }

  async manualCreatePost(
    context: string,
    imageIds: string[],
    generateVariations: boolean = false,
    analyzeImages: boolean = false,
    actionId?: string,
    generateAIImages: boolean = false,
    aiImageCount: number = 1,
    aiImageModel:
      | "dall-e-3"
      | "gpt-image-1"
      | "flux-pro"
      | "flux-dev"
      | "flux-schnell" = "dall-e-3",
    customImagePrompt: string = "",
    knowledgeGroundingEnabled?: boolean,
    knowledgeGroundingMode: KnowledgeGroundingMode = "loose",
    ephemeralContext?: string,
    urlContext?: string,
    videoIds: string[] = [],
  ): Promise<{ actionId: string; variations?: any[]; post: string } | null> {
    this.ensureAuthenticated()

    // Log videoIds immediately to verify they're being received
    logger.info("🎬 [TwitterPostClient] manualCreatePost called with videoIds:", {
      videoIds: videoIds,
      videoCount: videoIds?.length || 0,
      videoIdsType: typeof videoIds,
      isArray: Array.isArray(videoIds),
    })

    try {
      // If context is empty/undefined and actionId is provided (auto-scheduling), pass undefined
      // to trigger auto-generation in handleCreatePost
      const hasContext = context && context.trim().length > 0
      const userContent: UserContentInput | undefined =
        !hasContext && actionId
          ? undefined // Auto-generation mode for auto-scheduling
          : imageIds.length > 0
            ? {
                type: "image",
                content: context || "",
                imageIds: imageIds,
              }
            : {
                type: "string",
                content: context || "",
              }

      logger.info("🎨 Manual post creation:", {
        hasContext: !!context,
        imageCount: imageIds.length,
        imageIds: imageIds,
        videoCount: videoIds.length,
        videoIds: videoIds,
        analyzeImages: analyzeImages,
        generateVariations: generateVariations,
        generateAIImages: generateAIImages,
        aiImageCount: aiImageCount,
        aiImageModel: aiImageModel,
        customImagePrompt: customImagePrompt,
        knowledgeGroundingEnabled,
        knowledgeGroundingMode,
        hasEphemeralContext: !!ephemeralContext,
        hasUrlContext: !!urlContext,
      })

      logger.debug("sending to handleCreatePost with context: ", userContent)
      const manualGroundingOverride: GroundingOverride = {
        context: "manual",
        enabled: knowledgeGroundingEnabled,
        mode: knowledgeGroundingMode,
      }

      // Combine ephemeral context and URL context
      const combinedContext = [ephemeralContext, urlContext].filter(Boolean).join("\n\n")

      const { post, memoryId, variations, thought, knowledgeCitations, imageData } =
        await this.handleCreatePost(
          userContent,
          generateVariations,
          analyzeImages,
          manualGroundingOverride,
          combinedContext || undefined,
        )

      // Fetch videos and get signed URLs, then add them to imageData
      // Twitter treats videos similarly to images in the upload process
      const videoData: Array<{ id: string; url: string; path?: string; mimeType?: string }> = []
      const combinedMediaData = [...(imageData || [])]

      if (videoIds && videoIds.length > 0) {
        logger.info(`📹 Fetching ${videoIds.length} video(s) for Twitter post`)
        for (const videoId of videoIds) {
          try {
            const video = await db.query.videoUploadsTable.findFirst({
              where: eq(videoUploadsTable.id, videoId),
            })

            if (!video) {
              logger.warn(`Video ${videoId} not found`)
              continue
            }

            // Create a fresh signed URL for the video
            let videoUrl = video.path
            try {
              const supabase = getSupabase()
              const { data: signedUrl } = await supabase.storage
                .from("agent-create-files")
                .createSignedUrl(video.path, 3600) // 1 hour expiry

              if (signedUrl?.signedUrl) {
                videoUrl = signedUrl.signedUrl
              }
            } catch (error) {
              logger.warn(`Failed to create signed URL for video ${video.path}, using path:`, error)
              // Fall back to the path if signed URL creation fails
            }

            // Add video to combined media data (Twitter uploadMediaFromUrl handles videos)
            combinedMediaData.push({
              id: video.id,
              url: videoUrl,
              imageId: video.id,
              mimeType: video.mimeType || "video/mp4", // Add mimeType so frontend can detect it as video
            } as any)

            videoData.push({
              id: video.id,
              url: videoUrl,
              path: video.path,
              mimeType: video.mimeType || undefined,
            })

            logger.info(`✅ Video ${videoId} added to post media`)
          } catch (error) {
            logger.error(`Failed to fetch video ${videoId}:`, error)
          }
        }
      }

      if (combinedMediaData.length > 0) {
        logger.info("📸 Manual post generated with media:", {
          imageCount: imageData?.length || 0,
          videoCount: videoData.length,
          totalMediaCount: combinedMediaData.length,
          urls: combinedMediaData.map((img) => img.url.substring(0, 100) + "..."),
        })
        logger.info("🎬 Video data to be saved:", {
          videoCount: videoData.length,
          videos: videoData.map((v) => ({
            id: v.id,
            url: v.url.substring(0, 100) + "...",
            path: v.path,
            mimeType: v.mimeType,
          })),
        })
        logger.info("📦 Combined media data to be saved in imageData:", {
          totalCount: combinedMediaData.length,
          items: combinedMediaData.map((m) => ({
            id: m.id || m.imageId,
            url: m.url.substring(0, 100) + "...",
          })),
        })
      }

      // Create the appropriate content type
      const postContent: TwitterPostContent = {
        type: "text",
        text: post,
        knowledgeCitations,
      }
      logger.info("generateVariations: ", generateVariations, "actionId: ", actionId)

      // Handle single post generation for placeholder actions (actionId without variations)
      if (actionId && !generateVariations) {
        logger.info(`Generating content for placeholder Twitter post action ${actionId}`)

        const existingAction = await db.query.actionsTable.findFirst({
          where: eq(actionsTable.id, actionId),
        })

        if (!existingAction) {
          throw new Error(`Action not found: ${actionId}`)
        }

        // Check action type and client from the action table, not from data
        if (existingAction.client !== "twitter") {
          throw new Error("Action is not a Twitter action")
        }
        if (existingAction.type !== "post") {
          throw new Error("Action is not a post")
        }

        const existingActionData = existingAction.data as Action

        // Update the action with generated content, removing placeholder flag
        // Remove placeholder-specific fields and ensure proper data structure
        const { placeholder, actionType, slotType, note, ...restActionData } =
          existingActionData as any
        const updatedData = {
          client: existingAction.client, // Ensure client is set
          type: existingAction.type, // Add type from action table (not from data)
          content: postContent,
          variations: [
            {
              content: post,
              thought: thought,
              style: "original",
              objectives: ["Auto-generated content for placeholder"],
              isOriginal: true,
              knowledgeCitations,
            },
          ],
          selectedIndex: 0,
          imageData: combinedMediaData.length > 0 ? combinedMediaData : imageData || [],
          videoData: videoData.length > 0 ? videoData : [],
        }

        await db
          .update(actionsTable)
          .set({
            data: updatedData as any,
          })
          .where(eq(actionsTable.id, actionId))

        logger.info(`✅ Successfully generated content for placeholder Twitter post ${actionId}`)

        return {
          actionId: actionId,
          post: post,
        }
      }

      if (actionId && generateVariations) {
        logger.info("Updating existing action with variations and using bypass")
        const existingAction = await db.query.actionsTable.findFirst({
          where: eq(actionsTable.id, actionId),
        })
        if (!existingAction) {
          throw new Error("Action not found")
        }

        // Check action type and client from the action table, not from data
        if (existingAction.client !== "twitter") {
          throw new Error("Action is not a Twitter action")
        }
        if (existingAction.type !== "post") {
          throw new Error("Action is not a post")
        }

        const existingActionData = existingAction.data as Action

        // Generate AI images if requested - for EACH variation
        logger.info(
          `🔍 IMAGE GENERATION CHECK: generateAIImages=${generateAIImages}, aiImageCount=${aiImageCount}`,
        )
        if (generateAIImages && aiImageCount > 0) {
          logger.info(
            `🎨 Starting AI image generation for ${variations.length + 1} variations with ${aiImageCount} image(s) each`,
          )
          try {
            // Generate images for the original post
            const originalImages = await this.generateImagesFromPost(
              post,
              aiImageCount,
              aiImageModel,
              customImagePrompt,
            )
            logger.info(`🎨 Generated ${originalImages.length} images for original post`)

            // Generate images for each variation
            const variationsWithImages = await Promise.all(
              variations.map(async (v: any, index: number) => {
                try {
                  const varContent = v.post || v.content
                  logger.info(
                    `🎨 Generating images for variation ${index + 1}: "${varContent.substring(0, 50)}..."`,
                  )
                  const varImages = await this.generateImagesFromPost(
                    varContent,
                    aiImageCount,
                    aiImageModel,
                    customImagePrompt,
                  )
                  logger.info(`🎨 Generated ${varImages.length} images for variation ${index + 1}`)
                  return {
                    content: varContent,
                    thought: v.thought || "",
                    tone: v.tone,
                    style: v.style,
                    objectives: v.objectives,
                    lengthType: v.lengthType,
                    imageData: varImages,
                    knowledgeCitations: TwitterPostClient.normalizeCitations(v.knowledgeCitations),
                  }
                } catch (error) {
                  logger.error(`❌ Failed to generate images for variation ${index + 1}:`, error)
                  return {
                    content: v.post || v.content,
                    thought: v.thought || "",
                    tone: v.tone,
                    style: v.style,
                    objectives: v.objectives,
                    lengthType: v.lengthType,
                    imageData: [],
                    knowledgeCitations: TwitterPostClient.normalizeCitations(v.knowledgeCitations),
                  }
                }
              }),
            )

            // Variations already include the original at index 0, map them with images
            const allVariationsWithImages = variations.map((v: any, index: number) => ({
              content: v.content,
              thought: v.thought || "",
              tone: v.tone,
              style: v.style,
              objectives: v.objectives,
              lengthType: v.lengthType,
              isOriginal: v.isOriginal,
              imageData:
                index === 0 ? originalImages : variationsWithImages[index - 1]?.imageData || [],
              knowledgeCitations: v.knowledgeCitations || [],
            }))

            // Update action with original images and variations with their own images
            const updateResult = await db
              .update(actionsTable)
              .set({
                data: {
                  ...existingActionData,
                  variations: allVariationsWithImages,
                  imageData: originalImages, // Default to original images
                } as any,
              })
              .where(eq(actionsTable.id, actionId))
              .returning()

            // Track tone analytics for generated variants
            if (allVariationsWithImages.some((v: any) => v.tone?.label)) {
              try {
                const { ToneAnalyticsTracker } = await import("../../services/ToneAnalyticsTracker")
                const tracker = new ToneAnalyticsTracker()
                await tracker.trackVariantGeneration(
                  this.agentData.id,
                  actionId,
                  allVariationsWithImages,
                  "twitter",
                )
              } catch (trackError) {
                logger.warn("Failed to track tone variant generation in bypass", {
                  error: trackError,
                })
              }
            }

            logger.info(
              `✅ Successfully attached images to all ${variationsWithImages.length + 1} variations`,
            )
          } catch (error) {
            logger.error("❌ Failed to generate AI images:", error)
            logger.error("❌ Error stack:", error instanceof Error ? error.stack : "No stack trace")
            // Don't fail the entire post creation if image generation fails
          }
        } else {
          logger.info(
            `⏭️ Skipping AI image generation (generateAIImages=${generateAIImages}, aiImageCount=${aiImageCount})`,
          )

          // Variations already include the original at index 0, just map them
          const allVariations = variations.map((v: any) => ({
            content: v.content,
            thought: v.thought || "",
            tone: v.tone,
            style: v.style,
            objectives: v.objectives,
            lengthType: v.lengthType,
            isOriginal: v.isOriginal,
            knowledgeCitations: v.knowledgeCitations || [],
          }))

          await db
            .update(actionsTable)
            .set({
              data: {
                ...existingActionData,
                variations: allVariations,
              } as any,
            })
            .where(eq(actionsTable.id, actionId))

          // Track tone analytics for generated variants
          if (allVariations.some((v: any) => v.tone?.label)) {
            try {
              const { ToneAnalyticsTracker } = await import("../../services/ToneAnalyticsTracker")
              const tracker = new ToneAnalyticsTracker()
              await tracker.trackVariantGeneration(
                this.agentData.id,
                actionId,
                allVariations,
                "twitter",
              )
              logger.info("Tracked tone analytics in bypass path", {
                actionId,
                variantCount: allVariations.length,
                tones: allVariations.map((v: any) => v.tone?.label).filter(Boolean),
              })
            } catch (trackError) {
              logger.warn("Failed to track tone variant generation in bypass", {
                error: trackError,
              })
            }
          }
        }

        return {
          actionId: actionId,
          variations: variations,
          post: post,
        }
      }

      // check behavior setting
      if (this.agentSettings.postBehavior === "auto") {
        const posted = await this.sendPostToTwitter(
          postContent,
          combinedMediaData.length > 0 ? combinedMediaData : imageData,
        )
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
              variations:
                variations && variations.length > 0
                  ? [
                      {
                        content: post,
                        thought: thought,
                        style: "original",
                        objectives: ["Manual post created by user"],
                        isOriginal: true,
                        knowledgeCitations,
                      },
                      ...variations.map((v: any) => ({
                        content: v.post || v.content,
                        thought: v.thought || "",
                        style: v.style,
                        objectives: v.objectives,
                        lengthType: v.lengthType,
                        knowledgeCitations: TwitterPostClient.normalizeCitations(
                          v.knowledgeCitations,
                        ),
                      })),
                    ]
                  : [
                      {
                        content: post,
                        thought: thought,
                        style: "original",
                        objectives: ["Manual post created by user"],
                        isOriginal: true,
                        knowledgeCitations,
                      },
                    ],
              selectedIndex: 0,
              imageData: combinedMediaData.length > 0 ? combinedMediaData : imageData || [],
              videoData: videoData.length > 0 ? videoData : [],
            },
          })
          .returning()

        await actionClassificationService.classifyAndStore({
          actionId: actionResult[0].id,
          agentId: actionResult[0].agentId,
          client: actionResult[0].client,
          type: actionResult[0].type,
          data: actionResult[0].data,
        })

        await this.updateMetrics(combinedMediaData.length > 0)
        if (memoryId) {
          await this.updatePostMemoryAsExecuted(memoryId, actionResult[0].id, true, posted)
        }
        return {
          actionId: actionResult[0].id,
          variations: variations,
          post: post,
        }
      } else {
        const actionResult = await db
          .insert(actionsTable)
          .values({
            agentId: this.agentData.id,
            client: "twitter",
            type: "post",
            status: "pending",
            data: {
              client: "twitter",
              type: "post",
              memoryId,
              content: postContent,
              variations:
                variations && variations.length > 0
                  ? [
                      {
                        content: post,
                        thought: thought,
                        style: "original",
                        objectives: ["Manual post created by user"],
                        isOriginal: true,
                        knowledgeCitations,
                      },
                      ...variations.map((v: any) => ({
                        content: v.post || v.content,
                        thought: v.thought || "",
                        style: v.style,
                        objectives: v.objectives,
                        lengthType: v.lengthType,
                        knowledgeCitations: TwitterPostClient.normalizeCitations(
                          v.knowledgeCitations,
                        ),
                      })),
                    ]
                  : [
                      {
                        content: post,
                        thought: thought,
                        style: "original",
                        objectives: ["Manual post created by user"],
                        isOriginal: true,
                        knowledgeCitations,
                      },
                    ],
              selectedIndex: 0,
              imageData: combinedMediaData.length > 0 ? combinedMediaData : imageData || [],
              videoData: videoData.length > 0 ? videoData : [],
              // Set flag to indicate images are being generated
              ...(generateAIImages &&
              aiImageCount > 0 &&
              combinedMediaData.length === 0 &&
              (!imageData || imageData.length === 0)
                ? { imageGeneratingCount: aiImageCount }
                : {}),
            },
          })
          .returning()

        await actionClassificationService.classifyAndStore({
          actionId: actionResult[0].id,
          agentId: actionResult[0].agentId,
          client: actionResult[0].client,
          type: actionResult[0].type,
          data: actionResult[0].data,
        })

        // Track tone analytics for generated variants
        if (variations && variations.length > 0 && variations.some((v: any) => v.tone?.label)) {
          try {
            const { ToneAnalyticsTracker } = await import("../../services/ToneAnalyticsTracker")
            const tracker = new ToneAnalyticsTracker()
            await tracker.trackVariantGeneration(
              this.agentData.id,
              actionResult[0].id,
              variations,
              "twitter",
            )
          } catch (trackError) {
            logger.warn("Failed to track tone variant generation", { error: trackError })
          }
        }

        // Generate AI images if requested - for EACH variation if variations exist
        logger.info(
          `🔍 IMAGE GENERATION CHECK (pending): generateAIImages=${generateAIImages}, aiImageCount=${aiImageCount}, customPrompt="${customImagePrompt}", hasVariations=${variations && variations.length > 0}`,
        )
        if (generateAIImages && aiImageCount > 0 && variations && variations.length > 0) {
          logger.info(
            `🎨 Starting AI image generation for ${variations.length + 1} variations with ${aiImageCount} image(s) each`,
          )
          try {
            // Generate images for the original post
            const originalImages = await this.generateImagesFromPost(
              post,
              aiImageCount,
              aiImageModel,
              customImagePrompt,
            )
            logger.info(`🎨 Generated ${originalImages.length} images for original post`)

            // Generate images for each variation
            const variationsWithImages = await Promise.all(
              variations.map(async (v: any, index: number) => {
                try {
                  const varContent = v.post || v.content
                  logger.info(
                    `🎨 Generating images for variation ${index + 1}: "${varContent.substring(0, 50)}..."`,
                  )
                  const varImages = await this.generateImagesFromPost(
                    varContent,
                    aiImageCount,
                    aiImageModel,
                    customImagePrompt,
                  )
                  logger.info(`🎨 Generated ${varImages.length} images for variation ${index + 1}`)
                  return {
                    content: varContent,
                    thought: v.thought || "",
                    style: v.style,
                    objectives: v.objectives,
                    lengthType: v.lengthType,
                    imageData: varImages,
                  }
                } catch (error) {
                  logger.error(`❌ Failed to generate images for variation ${index + 1}:`, error)
                  return {
                    content: v.post || v.content,
                    thought: v.thought || "",
                    style: v.style,
                    objectives: v.objectives,
                    lengthType: v.lengthType,
                    imageData: [],
                  }
                }
              }),
            )

            // Update action with original images and variations with their own images, remove imageGeneratingCount flag
            const existingData = (actionResult[0] as any).data || {}
            const { imageGeneratingCount, ...dataWithoutFlag } = existingData
            const updateResult = await db
              .update(actionsTable)
              .set({
                data: {
                  ...dataWithoutFlag,
                  client: "twitter",
                  type: "post",
                  content: postContent,
                  variations: [
                    {
                      content: post,
                      thought: thought,
                      style: "original",
                      objectives: ["Manual post created by user"],
                      isOriginal: true,
                      imageData: originalImages,
                    },
                    ...variationsWithImages,
                  ],
                  selectedIndex: 0,
                  imageData: originalImages, // Default to original images
                } as any,
              })
              .where(eq(actionsTable.id, actionResult[0].id))
              .returning()

            logger.info(
              `✅ Successfully attached images to all ${variationsWithImages.length + 1} variations`,
            )
          } catch (error) {
            logger.error("❌ Failed to generate AI images:", error)
            logger.error("❌ Error stack:", error instanceof Error ? error.stack : "No stack trace")
            // Remove imageGeneratingCount flag on error
            try {
              const existingData = (actionResult[0] as any).data || {}
              const { imageGeneratingCount, ...dataWithoutFlag } = existingData
              if (imageGeneratingCount) {
                await db
                  .update(actionsTable)
                  .set({
                    data: dataWithoutFlag as any,
                  })
                  .where(eq(actionsTable.id, actionResult[0].id))
              }
            } catch (updateError) {
              logger.error("Failed to remove imageGeneratingCount flag:", updateError)
            }
            // Don't fail the entire post creation if image generation fails
          }
        } else if (generateAIImages && aiImageCount > 0) {
          // No variations, just generate for single post
          logger.info(
            `🎨 Starting AI image generation for ${aiImageCount} image(s) from post: "${post}"`,
          )
          try {
            const generatedImages = await this.generateImagesFromPost(
              post,
              aiImageCount,
              aiImageModel,
              customImagePrompt,
            )
            logger.info(`🎨 Generated images result:`, JSON.stringify(generatedImages, null, 2))

            if (generatedImages && generatedImages.length > 0) {
              logger.info(
                `🎨 Updating pending action ${actionResult[0].id} with ${generatedImages.length} images`,
              )

              // Update the action with generated images and remove imageGeneratingCount flag
              const existingData = (actionResult[0] as any).data || {}
              const { imageGeneratingCount, ...dataWithoutFlag } = existingData
              const updateResult = await db
                .update(actionsTable)
                .set({
                  data: {
                    ...dataWithoutFlag,
                    client: "twitter",
                    type: "post",
                    content: postContent,
                    variations: existingData.variations || [],
                    selectedIndex: 0,
                    imageData: generatedImages,
                  } as any,
                })
                .where(eq(actionsTable.id, actionResult[0].id))
                .returning()

              logger.info(
                `✅ Successfully attached ${generatedImages.length} AI-generated images to pending action ${actionResult[0].id}`,
              )
              logger.info(`✅ Updated action data:`, JSON.stringify(updateResult[0]?.data, null, 2))
            } else {
              logger.warn(`⚠️ No images were generated (empty result)`)
              // Remove imageGeneratingCount flag if no images were generated
              const existingData = (actionResult[0] as any).data || {}
              const { imageGeneratingCount, ...dataWithoutFlag } = existingData
              if (imageGeneratingCount) {
                await db
                  .update(actionsTable)
                  .set({
                    data: dataWithoutFlag as any,
                  })
                  .where(eq(actionsTable.id, actionResult[0].id))
              }
            }
          } catch (error) {
            logger.error("❌ Failed to generate AI images:", error)
            logger.error("❌ Error stack:", error instanceof Error ? error.stack : "No stack trace")
            // Remove imageGeneratingCount flag on error
            try {
              const existingData = (actionResult[0] as any).data || {}
              const { imageGeneratingCount, ...dataWithoutFlag } = existingData
              if (imageGeneratingCount) {
                await db
                  .update(actionsTable)
                  .set({
                    data: dataWithoutFlag as any,
                  })
                  .where(eq(actionsTable.id, actionResult[0].id))
              }
            } catch (updateError) {
              logger.error("Failed to remove imageGeneratingCount flag:", updateError)
            }
            // Don't fail the entire post creation if image generation fails
          }
        } else {
          logger.info(
            `⏭️ Skipping AI image generation for pending action (generateAIImages=${generateAIImages}, aiImageCount=${aiImageCount})`,
          )
        }

        return {
          actionId: actionResult[0].id,
          variations: variations,
          post: post,
        }
      }
    } catch (error) {
      logger.error("Failed to create manual post:", error)
      throw error
    }
  }

  private async updateMetrics(hasMedia: boolean = false): Promise<void> {
    logger.debug(`Updating metrics for Twitter post${hasMedia ? " with media" : ""}`)
    const now = new Date()
    const currentHour = now.getHours()
    const targetHour = Math.floor(currentHour / 6) * 6 // 0, 6, 12, or 18
    const targetTime = new Date(now)
    targetTime.setHours(targetHour, 0, 0, 0)

    let currentPostsSentCount = 0
    let currentPostsWithMediaCount = 0
    // get current metrics, and add 1 to postsSentCount
    const currentMetrics = await db.query.agentMetricsTable.findFirst({
      where: eq(agentMetricsTable.credentialsId, this.agentData.credentialsId!),
      orderBy: [desc(agentMetricsTable.time)],
    })
    if (currentMetrics) {
      currentPostsSentCount = currentMetrics.postsSentCount
      // Note: postsWithMediaCount field would need to be added to the metrics table
      // For now, we'll just track total posts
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
          postsSentCount: sql`excluded.${sql.identifier("posts_sent_count")} + 1`,
        },
      })

    // Log media post metric
    if (hasMedia) {
      logger.info(`Post with media tracked in metrics for agent ${this.agentData.id}`)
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

  private async generateImagesFromPost(
    postContent: string,
    imageCount: number,
    model: "dall-e-3" | "gpt-image-1" | "flux-pro" | "flux-dev" | "flux-schnell" = "dall-e-3",
    customPrompt?: string,
  ): Promise<Array<{ id: string; url: string }>> {
    try {
      logger.info(
        `🎨 [generateImagesFromPost] Starting for post: "${postContent}", count: ${imageCount}`,
      )
      logger.info(`🎨 [generateImagesFromPost] Express API URL: ${process.env.EXPRESS_API_URL}`)
      logger.info(
        `🎨 [generateImagesFromPost] User ID: ${this.agentData.userId}, Agent ID: ${this.agentData.id}`,
      )

      // Use custom prompt if provided, otherwise use LLM to analyze post
      let imagePrompt: string

      if (customPrompt && customPrompt.trim()) {
        logger.info("🎨 [generateImagesFromPost] Using custom prompt provided by user")
        imagePrompt = customPrompt
      } else {
        logger.info("🎨 [generateImagesFromPost] Calling LLM to analyze post...")
        const llmResponse = await callLLM(
          `Analyze this social media post and create a visual concept for an image:

Post: "${postContent}"

Create a specific, descriptive image prompt that:
1. Captures the post's main theme and message
2. Is suitable for DALL-E 3 image generation
3. Is professional and engaging
4. Matches a corporate/professional aesthetic

Return ONLY the image prompt, nothing else.`,
          {
            apiKey: process.env.OPENAI_API_KEY || "",
            maxTokens: 150,
            temperature: 0.7,
            provider: "openai",
          },
        )
        imagePrompt = (typeof llmResponse === "string" ? llmResponse : "") || ""
      }

      logger.info(`🎨 [generateImagesFromPost] Using prompt: "${imagePrompt}"`)

      // Call image generation API via Express API
      const apiUrl = `${process.env.EXPRESS_API_URL}/images/generate`
      logger.info(`🎨 [generateImagesFromPost] Calling Express API: ${apiUrl}`)

      const response = await fetch(apiUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Express-Secret": process.env.EXPRESS_SECRET || "",
        },
        body: JSON.stringify({
          userId: this.agentData.userId,
          agentId: this.agentData.id,
          prompt: imagePrompt,
          postText: postContent,
          variantCount: imageCount,
          styleTemplate: "corporate",
          model: model,
        }),
      })

      logger.info(`🎨 [generateImagesFromPost] Response status: ${response.status}`)

      if (!response.ok) {
        const errorText = await response.text()
        logger.error(
          `❌ [generateImagesFromPost] API returned error ${response.status}: ${errorText}`,
        )
        throw new Error(`Image generation failed: ${response.status} - ${errorText}`)
      }

      const result = await response.json()
      logger.info(`🎨 [generateImagesFromPost] API response:`, JSON.stringify(result, null, 2))

      if (!result.success || !result.images) {
        logger.error(`❌ [generateImagesFromPost] Invalid response structure:`, result)
        throw new Error("Image generation returned no images")
      }

      // Return images with IDs and URLs
      const images = result.images.map((img: any) => ({
        id: img.id,
        url: img.signedUrl,
      }))
      logger.info(
        `✅ [generateImagesFromPost] Successfully generated ${images.length} images:`,
        JSON.stringify(images, null, 2),
      )

      return images
    } catch (error) {
      logger.error("❌ [generateImagesFromPost] FAILED:", error)
      logger.error(
        "❌ [generateImagesFromPost] Error details:",
        error instanceof Error ? error.message : String(error),
      )
      logger.error(
        "❌ [generateImagesFromPost] Stack trace:",
        error instanceof Error ? error.stack : "No stack",
      )
      throw error
    }
  }

  private ensureAuthenticated(): void {
    if (!this.isAuthenticated) {
      logger.error(`Twitter post client is not authenticated, agent:${this.agentData.id}`)
      this.stop()
      throw new Error("Twitter post client is not authenticated")
    }
  }

  private getKnowledgeGroundingDefaults(context: GroundingContext): KnowledgeGroundingConfig {
    const defaults: KnowledgeGroundingConfig = {
      enabled: true,
      mode: "loose",
    }

    const configured = this.agentSettings.knowledgeGrounding?.[context]
    return {
      enabled: configured?.enabled ?? defaults.enabled,
      mode: configured?.mode ?? defaults.mode,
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

  /**
   * Get available videos that can be used (with AI summaries)
   */
  private async getAvailableVideos(): Promise<InferSelectModel<typeof videoUploadsTable>[]> {
    try {
      const videos = await db.query.videoUploadsTable.findMany({
        where: and(
          eq(videoUploadsTable.agentId, this.agentData.id),
          eq(videoUploadsTable.canUse, true),
          isNotNull(videoUploadsTable.ai_summary),
        ),
        orderBy: asc(videoUploadsTable.created_at),
      })
      return videos
    } catch (error) {
      logger.error("Failed to get available videos:", error)
      return []
    }
  }

  /**
   * Select the most relevant video for the generated post content
   */
  private async selectRelevantVideo(
    postContent: string,
    thought: string,
    availableVideos: InferSelectModel<typeof videoUploadsTable>[],
  ): Promise<InferSelectModel<typeof videoUploadsTable> | null> {
    if (availableVideos.length === 0) return null

    if (availableVideos.length === 1) {
      return availableVideos[0]
    }

    try {
      const videoScores = await Promise.all(
        availableVideos.map(async (video) => {
          if (!video.ai_summary) return { video, score: 0 }

          const summary = video.ai_summary as VideoSummary
          let score = 0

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

          // Time of day matching bonus
          if (summary.setting.time_of_day) {
            const currentHour = new Date().getHours()
            const timeMatch =
              (summary.setting.time_of_day === "morning" && currentHour >= 5 && currentHour < 12) ||
              (summary.setting.time_of_day === "afternoon" &&
                currentHour >= 12 &&
                currentHour < 17) ||
              (summary.setting.time_of_day === "evening" &&
                currentHour >= 17 &&
                currentHour < 21) ||
              (summary.setting.time_of_day === "night" && (currentHour >= 21 || currentHour < 5))
            if (timeMatch) score += 1
          }

          // Add some randomness
          score += Math.random() * 2

          return { video, score }
        }),
      )

      videoScores.sort((a, b) => b.score - a.score)

      if (videoScores[0].score > 2) {
        logger.debug(
          `Selected video ${videoScores[0].video.name} with score ${videoScores[0].score}`,
        )
        return videoScores[0].video
      }

      return null
    } catch (error) {
      logger.error("Failed to select relevant video:", error)
      const randomIndex = Math.floor(Math.random() * availableVideos.length)
      return availableVideos[randomIndex]
    }
  }

  /**
   * Get signed URL for a video
   */
  private async getVideoUrl(video: InferSelectModel<typeof videoUploadsTable>): Promise<string> {
    try {
      const supabase = getSupabase()
      const { data: signedUrl } = await supabase.storage
        .from("agent-create-files")
        .createSignedUrl(video.path, 3600)

      if (signedUrl?.signedUrl) {
        return signedUrl.signedUrl
      }
    } catch (error) {
      logger.warn(`Failed to create signed URL for video ${video.path}:`, error)
    }

    return video.path
  }

  /**
   * Mark videos as used in the database
   */
  private async markVideosAsUsed(videoIds: string[]): Promise<void> {
    try {
      await db
        .update(videoUploadsTable)
        .set({ canUse: false, updated_at: new Date() })
        .where(inArray(videoUploadsTable.id, videoIds))

      logger.info(`Marked ${videoIds.length} videos as used`)
    } catch (error) {
      logger.error("Failed to mark videos as used:", error)
    }
  }
}
