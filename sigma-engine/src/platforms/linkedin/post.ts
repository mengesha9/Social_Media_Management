import {
  Action,
  actionsTable,
  agentMetricsTable,
  agentUserLogsTable,
  and,
  asc,
  charactersTable,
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
  LinkedinAgentSettings,
  LinkedInCredentials,
  LinkedInPostContent,
  LinkedInPostData,
  sql,
  VideoSummary,
  videoUploadsTable,
} from "@squib/db"
import { decryptToken } from "@squib/encryption"
import callLLM from "@squib/llm"
import logger from "@squib/logger"
import { CONFIG } from "sigma-engine/src/config"
import z from "zod"
import { SigmaRuntime } from "../../core/SigmaRuntime"
import { ANTHROPIC_KEY } from "../../index"
import { KnowledgeBaseAdapter, KnowledgeSnippet } from "../../knowledge/KnowledgeBaseAdapter"
import { MemoryAdapter } from "../../memory/MemoryAdapter"
import { ContextManager } from "../../memory/context"
import { actionClassificationService } from "../../services/ActionClassificationService"
import { discoverArticles } from "../../services/article-discovery"
import { NotificationService } from "../../services/notification-service"
import { FullLinkedinAgent } from "../../types/agent"
import { getActiveDailyTopics } from "../../utils/dailyTopics"
import { getSupabase } from "../../utils/getSupabase"
import { PlatformPost } from "../PlatformClient"
import { buildEnhancedPostGenerationPromptV3 } from "./postGenerationPromptV3"
import {
  draftLinkedInPost,
  sendLinkedInPostWithImages,
  sendLinkedInPostWithVideos,
  sendLinkedInTextPost,
} from "./utils"

type UserContentInput = {
  type: "string" | "image" | "url" | "document"
  content: string
  filename?: string // For documents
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

export class LinkedInPostClient {
  private postingInterval: NodeJS.Timeout | null = null
  private agentData: FullLinkedinAgent
  private agentSettings: LinkedinAgentSettings
  private credentials: LinkedInCredentials
  private isPosting: boolean = false
  private isStopping: boolean = false
  private personSub: string = ""
  private isAuthenticated: boolean = false
  private memoryAdapter: MemoryAdapter | null = null
  private contextManager: ContextManager | null = null
  private runtime: SigmaRuntime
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

    return (value as Array<{ marker?: string; sourceName?: string; snippet?: string }>)
      .map((entry) => ({
        marker: typeof entry.marker === "string" ? entry.marker.trim() : "",
        sourceName:
          typeof entry.sourceName === "string" && entry.sourceName.trim().length > 0
            ? entry.sourceName.trim()
            : typeof entry.marker === "string"
              ? entry.marker.trim()
              : "",
        snippet:
          typeof entry.snippet === "string" && entry.snippet.trim().length > 0
            ? entry.snippet.trim()
            : undefined,
      }))
      .filter((entry) => entry.marker.length > 0)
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

  constructor(agentData: FullLinkedinAgent, runtime: SigmaRuntime) {
    this.agentData = agentData
    this.agentSettings = agentData.settings.settings
    this.credentials = agentData.credentials.data
    this.runtime = runtime
    this.notificationService = new NotificationService()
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
            eq(actionsTable.client, "linkedin"),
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

      logger.info("LinkedIn post rate limit initialized from database", {
        agentId: this.agentData.id,
        weekStart: weekStart.toISOString(),
        currentCount: `${this.postRateLimit.count}/${this.postRateLimit.limit}`,
      })
    } catch (error) {
      logger.error("Failed to initialize LinkedIn post rate limit:", error)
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
      logger.info("LinkedIn post rate limit reset for new week")
    }

    const remainingPosts = this.postRateLimit.limit - this.postRateLimit.count

    if (remainingPosts <= 0) {
      logger.warn("Weekly LinkedIn post limit reached", {
        agentId: this.agentData.id,
        count: this.postRateLimit.count,
        limit: this.postRateLimit.limit,
        resetAt: this.postRateLimit.resetAt.toISOString(),
      })
      return false
    }

    logger.debug("LinkedIn post rate limit check passed", {
      remaining: remainingPosts,
      count: this.postRateLimit.count,
      limit: this.postRateLimit.limit,
    })

    return true
  }

  /**
   * Come up with a new linkedin post
   */
  async createPost(): Promise<PlatformPost | null> {
    // Early exit if agent is stopping
    if (this.isStopping) {
      logger.info("Skipping LinkedIn post - agent is stopping")
      return null
    }

    this.ensureAuthenticated()

    // Check if posting is disabled
    if (this.agentSettings.postBehavior === "disabled") {
      logger.info("Skipping LinkedIn post - posting is disabled", {
        agentId: this.agentData.id,
      })
      return null
    }

    if (this.isPosting) {
      logger.warn("Skipping LinkedIn post - already posting")
      return null
    }

    // Check if we can create a post based on weekly limit
    if (!this.canCreatePost()) {
      logger.warn("Cannot create LinkedIn post - weekly limit reached", {
        agentId: this.agentData.id,
        count: this.postRateLimit.count,
        limit: this.postRateLimit.limit,
      })
      return null
    }

    this.isPosting = true

    try {
      logger.info("Creating LinkedIn post")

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
                articleMetadata,
              })

              if (!articleMetadata || !articleMetadata.url) {
                logger.error("articleMetadata is invalid after assignment", {
                  agentId: this.agentData.id,
                  articleMetadata,
                })
              }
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

      const {
        post: content,
        memoryId,
        variations,
        thought,
        knowledgeCitations,
        imageData,
      } = await this.handleCreatePost(
        articleContext ? { type: "string", content: articleContext } : undefined,
        false,
        false,
        {
          context: "auto",
        },
      )

      if (this.agentSettings.postBehavior === "auto") {
        if (!this.credentials.accessToken || this.credentials.accessToken.trim() === "") {
          throw new Error("LinkedIn access token is not configured")
        }

        const decryptedToken = decryptToken(this.credentials.accessToken)

        if (!decryptedToken || decryptedToken.trim() === "") {
          throw new Error("Failed to decrypt LinkedIn access token or token is empty")
        }

        const linkedinContent: LinkedInPostContent =
          imageData && imageData.length > 0
            ? {
                type: "image",
                url: imageData.map((img) => img.url),
                text: content,
                knowledgeCitations: knowledgeCitations.length > 0 ? knowledgeCitations : undefined,
              }
            : {
                type: "text",
                text: content,
                knowledgeCitations: knowledgeCitations.length > 0 ? knowledgeCitations : undefined,
              }

        let posted: PlatformPost
        try {
          posted =
            linkedinContent.type === "image"
              ? await sendLinkedInPostWithImages(
                  linkedinContent.text,
                  this.personSub,
                  decryptedToken,
                  linkedinContent.url as string[],
                )
              : await sendLinkedInTextPost(linkedinContent.text, this.personSub, decryptedToken)
        } catch (error: any) {
          // Check for rate limit error
          const isRateLimitError =
            error?.message?.includes("429") ||
            error?.message?.includes("rate limit") ||
            error?.message?.includes("Too Many Requests")

          if (isRateLimitError) {
            logger.error("LinkedIn rate limit error during post creation", error)
            try {
              await db.insert(agentUserLogsTable).values({
                agentId: this.agentData.id,
                level: "warn",
                data: {
                  message:
                    "Your agent has been taking too many actions and will chill out for a bit. Post creation is temporarily paused to avoid rate limits.",
                  code: 429,
                  hasAction: false,
                  data: {
                    type: "rate_limit",
                    platform: "linkedin",
                    operation: "post",
                    timestamp: new Date().toISOString(),
                  },
                },
              })
            } catch (logError) {
              logger.error("Failed to log rate limit error to agentUserLogsTable:", logError)
            }
          }

          if (error?.message?.includes("Failed to upload media to LinkedIn")) {
            logger.error("Media upload failed, not posting to LinkedIn", error)
            // Check if it's a video-specific error
            if (error?.message?.includes("video") || error?.message?.includes("Video")) {
              throw new Error(
                "Failed to upload video to LinkedIn. Videos must be between 3 seconds and 30 minutes, under 5GB, and in MP4 format. Please check your video and try again.",
              )
            }
            throw new Error(
              "Failed to upload media to LinkedIn. Our team has been automatically notified and are investigating the issue",
            )
          }
          throw error
        }
        if (articleMetadata) {
          logger.info("Storing articleMetadata in action", {
            agentId: this.agentData.id,
            articleMetadata,
          })
        }

        const actionData: LinkedInPostData = {
          type: "post",
          content: linkedinContent,
          url: posted.url,
          variations: [
            {
              content: content,
              thought: thought,
              style: "original",
              objectives: ["Primary version following character voice and guidelines"],
              isOriginal: true,
              knowledgeCitations: knowledgeCitations.length > 0 ? knowledgeCitations : undefined,
            },
            ...(variations || []).map((v: any) => ({
              content: v.post || v.content,
              thought: v.thought || "",
              style: v.style,
              objectives: v.objectives,
              lengthType: v.lengthType,
              knowledgeCitations: LinkedInPostClient.normalizeCitations(v.knowledgeCitations),
            })),
          ],
          selectedIndex: 0,
          imageData: imageData && imageData.length > 0 ? imageData : [],
        }

        if (articleMetadata) {
          actionData.articleMetadata = articleMetadata
        }

        // Abort if agent is stopping to prevent FK violations
        if (this.isStopping) {
          logger.info("Agent is stopping, aborting post storage")
          return posted
        }

        const autoActionResult = await db
          .insert(actionsTable)
          .values({
            agentId: this.agentData.id,
            client: "linkedin",
            type: "post",
            status: "approved",
            data: actionData as Action,
          })
          .returning()

        await actionClassificationService.classifyAndStore({
          actionId: autoActionResult[0].id,
          agentId: autoActionResult[0].agentId,
          client: autoActionResult[0].client,
          type: autoActionResult[0].type,
          data: autoActionResult[0].data,
        })
        await this.updateMetrics()

        // Increment the post rate limit counter
        this.postRateLimit.count++
        logger.debug("LinkedIn post rate limit updated", {
          count: this.postRateLimit.count,
          limit: this.postRateLimit.limit,
        })

        // Update memory to mark as executed
        if (memoryId) {
          await this.updatePostMemoryAsExecuted(memoryId, autoActionResult[0].id, true, posted)
        }

        return posted
      } else if (this.agentSettings.postBehavior === "approval") {
        const linkedinContent: LinkedInPostContent =
          imageData && imageData.length > 0
            ? {
                type: "image",
                url: imageData.map((img) => img.url),
                text: content,
                knowledgeCitations: knowledgeCitations.length > 0 ? knowledgeCitations : undefined,
              }
            : {
                type: "text",
                text: content,
                knowledgeCitations: knowledgeCitations.length > 0 ? knowledgeCitations : undefined,
              }

        if (articleMetadata) {
          logger.info("Storing articleMetadata in pending action", {
            agentId: this.agentData.id,
            articleMetadata,
          })
        }

        const pendingActionData: LinkedInPostData = {
          type: "post",
          memoryId,
          content: linkedinContent,
          variations: [
            {
              content: content,
              thought: thought,
              style: "original",
              objectives: ["Primary version following character voice and guidelines"],
              isOriginal: true,
              knowledgeCitations: knowledgeCitations.length > 0 ? knowledgeCitations : undefined,
            },
            ...(variations || []).map((v: any) => ({
              content: v.post || v.content,
              thought: v.thought || "",
              style: v.style,
              objectives: v.objectives,
              lengthType: v.lengthType,
              knowledgeCitations: LinkedInPostClient.normalizeCitations(v.knowledgeCitations),
            })),
          ],
          selectedIndex: 0,
          imageData: imageData && imageData.length > 0 ? imageData : [],
        }

        if (articleMetadata) {
          pendingActionData.articleMetadata = articleMetadata
        }

        // Abort if agent is stopping to prevent FK violations
        if (this.isStopping) {
          logger.info("Agent is stopping, aborting pending post storage")
          return null
        }

        const pendingActionResult = await db
          .insert(actionsTable)
          .values({
            agentId: this.agentData.id,
            client: "linkedin",
            type: "post",
            status: "pending",
            data: pendingActionData as Action,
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

        if (this.notificationService.isEnabled()) {
          await this.notificationService.notifyActionCreated(
            pendingActionResult[0],
            this.agentData.id,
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

  private async updateMetrics(): Promise<void> {
    logger.debug("Updating metrics for LinkedIn post")
    const now = new Date()
    const currentHour = now.getHours()
    const targetHour = Math.floor(currentHour / 6) * 6 // 0, 6, 12, or 18
    const targetTime = new Date(now)
    targetTime.setHours(targetHour, 0, 0, 0)

    let currentCount = 0
    // get current metrics, and add 1 to postsSentCount
    const currentMetrics = await db.query.agentMetricsTable.findFirst({
      where: eq(agentMetricsTable.credentialsId, this.agentData.credentialsId!),
      orderBy: [desc(agentMetricsTable.time)],
    })
    if (currentMetrics) {
      currentCount = currentMetrics.postsSentCount
    }

    await db
      .insert(agentMetricsTable)
      .values({
        credentialsId: this.agentData.credentialsId!,
        time: targetTime,
        postsSentCount: currentCount + 1,
      })
      .onConflictDoUpdate({
        target: [agentMetricsTable.time, agentMetricsTable.credentialsId],
        set: {
          postsSentCount: sql`excluded.posts_sent_count + 1`,
        },
      })
  }

  async manualCreatePost(
    context: string,
    imageIds: string[],
    analyzeImages: boolean = false,
    generateVariations: boolean = true,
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
    knowledgeGroundingMode: "loose" | "strict" = "loose",
    ephemeralContext?: string,
    urlContext?: string,
    videoIds: string[] = [],
  ): Promise<any> {
    this.ensureAuthenticated()

    try {
      // If actionId is provided, this is a regeneration request - update existing action
      if (actionId && generateVariations) {
        logger.info(`Regenerating variations for LinkedIn post action ${actionId}`)

        const existingAction = await db.query.actionsTable.findFirst({
          where: eq(actionsTable.id, actionId),
        })

        if (!existingAction) {
          throw new Error(`Action not found: ${actionId}`)
        }

        if (existingAction.type !== "post") {
          throw new Error(`Action ${actionId} is not a post`)
        }

        const actionData = existingAction.data as any
        const existingContent = actionData.content?.text || context

        // Generate new variations using the existing content
        const userContent: UserContentInput = {
          type: "string",
          content: existingContent,
        }

        logger.debug("Regenerating post variations with context: ", userContent)
        const { variations, thought } = await this.handleCreatePost(
          userContent,
          false, // Don't re-analyze images for regeneration
          true, // Always generate variations for regeneration
          {
            context: "manual",
            enabled: knowledgeGroundingEnabled,
            mode: knowledgeGroundingMode,
          },
        )

        // Variations already include the original at index 0 from handleCreatePost
        const newVariations = (variations || []).map((v: any) => ({
          content: v.content,
          thought: v.thought || "",
          tone: v.tone,
          style: v.style,
          objectives: v.objectives,
          lengthType: v.lengthType,
          isOriginal: v.isOriginal,
          knowledgeCitations: v.knowledgeCitations || [],
        }))

        // Generate AI images if requested - for EACH variation INCLUDING original
        logger.info(
          `🔍 IMAGE GENERATION CHECK (variations regeneration): generateAIImages=${generateAIImages}, aiImageCount=${aiImageCount}, variationCount=${newVariations.length}`,
        )
        if (generateAIImages && aiImageCount > 0) {
          logger.info(
            `🎨 Starting AI image generation for ${newVariations.length} variations (including original) with ${aiImageCount} image(s) each`,
          )
          try {
            // Generate images for EACH variation (including the original at index 0)
            const variationsWithImages = await Promise.all(
              newVariations.map(async (v: any, index: number) => {
                try {
                  const varContent = v.content
                  const varLabel = v.isOriginal ? "original" : `variation ${index}`
                  logger.info(
                    `🎨 Generating images for ${varLabel}: "${varContent.substring(0, 50)}..."`,
                  )
                  const varImages = await this.generateImagesFromPost(
                    varContent,
                    aiImageCount,
                    aiImageModel,
                    customImagePrompt,
                  )
                  logger.info(`🎨 Generated ${varImages.length} images for ${varLabel}`)
                  return {
                    content: v.content,
                    thought: v.thought,
                    tone: v.tone,
                    style: v.style,
                    objectives: v.objectives,
                    lengthType: v.lengthType,
                    isOriginal: v.isOriginal,
                    imageData: varImages,
                    knowledgeCitations: v.knowledgeCitations || [],
                  }
                } catch (error) {
                  logger.error(`❌ Failed to generate images for variation ${index}:`, error)
                  return {
                    content: v.content,
                    thought: v.thought,
                    tone: v.tone,
                    style: v.style,
                    objectives: v.objectives,
                    lengthType: v.lengthType,
                    isOriginal: v.isOriginal,
                    imageData: [],
                    knowledgeCitations: v.knowledgeCitations || [],
                  }
                }
              }),
            )

            // Update the existing action with variations and their images
            // The first variation (index 0) is the original with its own unique images
            await db
              .update(actionsTable)
              .set({
                data: {
                  ...actionData,
                  variations: variationsWithImages,
                  selectedIndex: 0, // Reset to original
                  imageData: variationsWithImages[0]?.imageData || [], // Original's images
                },
              })
              .where(eq(actionsTable.id, actionId))

            // Track tone analytics for generated variants
            if (variationsWithImages.some((v: any) => v.tone?.label)) {
              try {
                const { ToneAnalyticsTracker } = await import("../../services/ToneAnalyticsTracker")
                const tracker = new ToneAnalyticsTracker()
                await tracker.trackVariantGeneration(
                  this.agentData.id,
                  actionId,
                  variationsWithImages,
                  "linkedin",
                )
                logger.info("Tracked LinkedIn tone analytics (with images)", {
                  actionId,
                  variantCount: variationsWithImages.length,
                  tones: variationsWithImages.map((v: any) => v.tone?.label).filter(Boolean),
                })
              } catch (trackError) {
                logger.warn("Failed to track LinkedIn tone variant generation", {
                  error: trackError,
                })
              }
            }

            logger.info(
              `✅ Successfully attached unique images to all ${variationsWithImages.length} variations (including original)`,
            )
          } catch (error) {
            logger.error("❌ Failed to generate AI images:", error)
            logger.error("❌ Error stack:", error instanceof Error ? error.stack : "No stack trace")
            // Don't fail the entire regeneration if image generation fails - just save variations without images
            await db
              .update(actionsTable)
              .set({
                data: {
                  ...actionData,
                  variations: newVariations,
                  selectedIndex: 0, // Reset to original
                },
              })
              .where(eq(actionsTable.id, actionId))
          }
        } else {
          logger.info(
            `⏭️ Skipping AI image generation (generateAIImages=${generateAIImages}, aiImageCount=${aiImageCount})`,
          )
          // Update the existing action with new variations (no images)
          await db
            .update(actionsTable)
            .set({
              data: {
                ...actionData,
                variations: newVariations,
                selectedIndex: 0, // Reset to original
              },
            })
            .where(eq(actionsTable.id, actionId))

          // Track tone analytics for generated variants
          if (newVariations.some((v: any) => v.tone?.label)) {
            try {
              const { ToneAnalyticsTracker } = await import("../../services/ToneAnalyticsTracker")
              const tracker = new ToneAnalyticsTracker()
              await tracker.trackVariantGeneration(
                this.agentData.id,
                actionId,
                newVariations,
                "linkedin",
              )
              logger.info("Tracked LinkedIn tone analytics in bypass path", {
                actionId,
                variantCount: newVariations.length,
                tones: newVariations.map((v: any) => v.tone?.label).filter(Boolean),
              })
            } catch (trackError) {
              logger.warn("Failed to track LinkedIn tone variant generation in bypass", {
                error: trackError,
              })
            }
          }
        }

        logger.info(
          `✅ Successfully regenerated ${newVariations.length} variations for LinkedIn post ${actionId}`,
        )

        return {
          actionId: actionId,
          post: existingContent,
          variations: newVariations,
        }
      }

      // Handle single post regeneration (regenerate button without variations)
      if (actionId && !generateVariations) {
        logger.info(`Regenerating content for LinkedIn post action ${actionId}`)

        const existingAction = await db.query.actionsTable.findFirst({
          where: eq(actionsTable.id, actionId),
        })

        if (!existingAction) {
          throw new Error(`Action not found: ${actionId}`)
        }

        if (existingAction.type !== "post") {
          throw new Error(`Action ${actionId} is not a post`)
        }

        const actionData = existingAction.data as any

        // Generate new post content (empty context triggers AI generation)
        const userContent: UserContentInput = {
          type: "string",
          content: "",
        }

        logger.debug("Regenerating post content without variations")
        const { post, thought, imageData } = await this.handleCreatePost(
          userContent,
          false, // Don't analyze images for regeneration
          false, // No variations
        )

        // Update the action's content with the new post
        const postContent: LinkedInPostContent =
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

        await db
          .update(actionsTable)
          .set({
            data: {
              ...actionData,
              content: postContent,
            },
          })
          .where(eq(actionsTable.id, actionId))

        logger.info(`✅ Successfully regenerated content for LinkedIn post ${actionId}`)

        return {
          post: post,
          content: post,
        }
      }

      // Normal post creation flow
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

      logger.debug("Sending to handleCreatePost with context: ", userContent)

      // Combine ephemeral context and URL context
      const combinedContext = [ephemeralContext, urlContext].filter(Boolean).join("\n\n")

      const { post, memoryId, variations, thought, knowledgeCitations, imageData } =
        await this.handleCreatePost(
          userContent,
          analyzeImages,
          generateVariations,
          {
            context: "manual",
            enabled: knowledgeGroundingEnabled,
            mode: knowledgeGroundingMode,
          },
          combinedContext || undefined,
        )

      // Fetch videos and get signed URLs
      const videoUrls: string[] = []
      const videoData: Array<{ id: string; url: string; path?: string; mimeType?: string }> = []
      if (videoIds && videoIds.length > 0) {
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

            videoUrls.push(videoUrl)
            videoData.push({
              id: video.id,
              url: videoUrl,
              path: video.path,
              mimeType: video.mimeType || undefined,
            })
          } catch (error) {
            logger.error(`Failed to fetch video ${videoId}:`, error)
          }
        }
      }

      // Create the appropriate content type
      // Videos take priority over images for LinkedIn posts
      // Note: LinkedInPostContent doesn't have a "video" type, so we use "text" with videoData
      const postContent: LinkedInPostContent =
        videoUrls.length > 0
          ? {
              type: "text",
              text: post,
              videoData: videoData,
              knowledgeCitations: knowledgeCitations.length > 0 ? knowledgeCitations : undefined,
            }
          : imageData && imageData.length > 0
            ? {
                type: "image",
                url: imageData.map((img) => img.url),
                text: post,
                knowledgeCitations: knowledgeCitations.length > 0 ? knowledgeCitations : undefined,
              }
            : {
                type: "text",
                text: post,
                knowledgeCitations: knowledgeCitations.length > 0 ? knowledgeCitations : undefined,
              }

      // Check behavior setting
      if (this.agentSettings.postBehavior === "auto") {
        if (!this.credentials.accessToken || this.credentials.accessToken.trim() === "") {
          throw new Error("LinkedIn access token is not configured")
        }

        const decryptedToken = decryptToken(this.credentials.accessToken)

        if (!decryptedToken || decryptedToken.trim() === "") {
          throw new Error("Failed to decrypt LinkedIn access token or token is empty")
        }

        // Use the appropriate LinkedIn posting function based on media type
        let posted: PlatformPost
        try {
          if (videoUrls.length > 0) {
            // If we have videos, use video posting function
            // LinkedIn only supports one video per post, so use the first one
            logger.info(`Creating LinkedIn post with ${videoUrls.length} video(s)`, {
              agentId: this.agentData.id,
              videoCount: videoUrls.length,
              videoIds: videoIds,
            })
            posted = await sendLinkedInPostWithVideos(
              postContent.text,
              this.personSub,
              decryptedToken,
              videoUrls,
            )
            logger.info(`Successfully created LinkedIn post with video: ${posted.id}`)
          } else if (postContent.type === "image") {
            posted = await sendLinkedInPostWithImages(
              postContent.text,
              this.personSub,
              decryptedToken,
              postContent.url as string[],
            )
          } else {
            posted = await sendLinkedInTextPost(postContent.text, this.personSub, decryptedToken)
          }
        } catch (error: any) {
          if (error?.message?.includes("Failed to upload media to LinkedIn")) {
            logger.error("Media upload failed, not posting to LinkedIn", error)
            // Check if it's a video-specific error
            if (error?.message?.includes("video") || error?.message?.includes("Video")) {
              throw new Error(
                "Failed to upload video to LinkedIn. Videos must be between 3 seconds and 30 minutes, under 5GB, and in MP4 format. Please check your video and try again.",
              )
            }
            throw new Error(
              "Failed to upload media to LinkedIn. Our team has been automatically notified and are investigating the issue",
            )
          }
          throw error
        }

        const manualActionData: LinkedInPostData = {
          type: "post",
          memoryId,
          content: postContent,
          variations: [
            {
              content: post,
              thought: thought,
              style: "original",
              objectives: ["Manual post created by user"],
              isOriginal: true,
              knowledgeCitations: knowledgeCitations.length > 0 ? knowledgeCitations : undefined,
            },
            ...(variations || []).map((v: any) => ({
              content: v.post || v.content,
              thought: v.thought || "",
              style: v.style,
              objectives: v.objectives,
              lengthType: v.lengthType,
              knowledgeCitations: LinkedInPostClient.normalizeCitations(v.knowledgeCitations),
            })),
          ],
          selectedIndex: 0,
          imageData: imageData && imageData.length > 0 ? imageData : [],
        }

        const actionResult = await db
          .insert(actionsTable)
          .values({
            agentId: this.agentData.id,
            client: "linkedin",
            type: "post",
            status: "approved",
            data: {
              client: "linkedin",
              type: "post",
              memoryId,
              content: postContent,
              variations: [
                {
                  content: post,
                  thought: thought,
                  style: "original",
                  objectives: ["Manual post created by user"],
                  isOriginal: true,
                  knowledgeCitations:
                    knowledgeCitations.length > 0 ? knowledgeCitations : undefined,
                },
                ...(variations || []).map((v: any) => ({
                  content: v.post || v.content,
                  thought: v.thought || "",
                  style: v.style,
                  objectives: v.objectives,
                  lengthType: v.lengthType,
                  knowledgeCitations: LinkedInPostClient.normalizeCitations(v.knowledgeCitations),
                })),
              ],
              selectedIndex: 0,
              imageData: imageData && imageData.length > 0 ? imageData : [],
              videoData: videoData && videoData.length > 0 ? videoData : [],
            },
          })
          .returning({ id: actionsTable.id })

        await this.updateMetrics()

        // Update memory to mark as executed
        if (memoryId) {
          await this.updatePostMemoryAsExecuted(memoryId, actionResult[0].id, true, posted)
        }

        logger.info(`LinkedIn post created successfully: ${posted.id}`)
        return
      } else {
        const manualPendingActionData: LinkedInPostData = {
          type: "post",
          memoryId,
          content: postContent,
          variations: [
            {
              content: post,
              thought: thought,
              style: "original",
              objectives: ["Manual post created by user"],
              isOriginal: true,
            },
            ...(variations || []).map((v: any) => ({
              content: v.post || v.content,
              thought: v.thought || "",
              style: v.style,
              objectives: v.objectives,
              lengthType: v.lengthType,
            })),
          ],
          selectedIndex: 0,
          imageData: imageData && imageData.length > 0 ? imageData : [],
        }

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
              memoryId,
              content: postContent,
              variations: [
                {
                  content: post,
                  thought: thought,
                  style: "original",
                  objectives: ["Manual post created by user"],
                  isOriginal: true,
                },
                ...(variations || []).map((v: any) => ({
                  content: v.post || v.content,
                  thought: v.thought || "",
                  style: v.style,
                  objectives: v.objectives,
                  lengthType: v.lengthType,
                })),
              ],
              selectedIndex: 0,
              imageData: imageData && imageData.length > 0 ? imageData : [],
              videoData: videoData && videoData.length > 0 ? videoData : [],
              // Set flag to indicate images are being generated
              ...(generateAIImages && aiImageCount > 0 && (!imageData || imageData.length === 0)
                ? { imageGeneratingCount: aiImageCount }
                : {}),
            },
          })
          .returning({ id: actionsTable.id })

        // Track tone analytics for generated variants
        if (variations && variations.length > 0 && variations.some((v: any) => v.tone?.label)) {
          try {
            const { ToneAnalyticsTracker } = await import("../../services/ToneAnalyticsTracker")
            const tracker = new ToneAnalyticsTracker()
            await tracker.trackVariantGeneration(
              this.agentData.id,
              pendingActionResult[0].id,
              variations,
              "linkedin",
            )
          } catch (trackError) {
            logger.warn("Failed to track tone variant generation", { error: trackError })
          }
        }

        // Store memory ID mapping for later use in approval/rejection
        if (memoryId) {
          await this.runtime.setCache(
            `action_memory_${pendingActionResult[0].id}`,
            memoryId,
            new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
          )
        }

        if (this.notificationService.isEnabled()) {
          const fullAction = await db.query.actionsTable.findFirst({
            where: eq(actionsTable.id, pendingActionResult[0].id),
          })
          if (fullAction) {
            await this.notificationService.notifyActionCreated(fullAction, this.agentData.id)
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
            const existingData = (pendingActionResult[0] as any).data || {}
            const { imageGeneratingCount, ...dataWithoutFlag } = existingData
            const updateResult = await db
              .update(actionsTable)
              .set({
                data: {
                  ...dataWithoutFlag,
                  client: "linkedin",
                  type: "post",
                  memoryId,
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
              .where(eq(actionsTable.id, pendingActionResult[0].id))
              .returning()

            logger.info(
              `✅ Successfully attached images to all ${variationsWithImages.length + 1} variations`,
            )
          } catch (error) {
            logger.error("❌ Failed to generate AI images:", error)
            logger.error("❌ Error stack:", error instanceof Error ? error.stack : "No stack trace")
            // Remove imageGeneratingCount flag on error
            try {
              const existingData = (pendingActionResult[0] as any).data || {}
              const { imageGeneratingCount, ...dataWithoutFlag } = existingData
              if (imageGeneratingCount) {
                await db
                  .update(actionsTable)
                  .set({
                    data: dataWithoutFlag as any,
                  })
                  .where(eq(actionsTable.id, pendingActionResult[0].id))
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
                `🎨 Updating pending action ${pendingActionResult[0].id} with ${generatedImages.length} images`,
              )

              // Update the action with generated images and remove imageGeneratingCount flag
              const existingData = (pendingActionResult[0] as any).data || {}
              const { imageGeneratingCount, ...dataWithoutFlag } = existingData
              const updateResult = await db
                .update(actionsTable)
                .set({
                  data: {
                    ...dataWithoutFlag,
                    client: "linkedin",
                    type: "post",
                    memoryId,
                    content: postContent,
                    variations: existingData.variations || [],
                    selectedIndex: 0,
                    imageData: generatedImages,
                  } as any,
                })
                .where(eq(actionsTable.id, pendingActionResult[0].id))
                .returning()

              logger.info(
                `✅ Successfully attached ${generatedImages.length} AI-generated images to pending action ${pendingActionResult[0].id}`,
              )
              logger.info(`✅ Updated action data:`, JSON.stringify(updateResult[0]?.data, null, 2))
            } else {
              logger.warn(`⚠️ No images were generated (empty result)`)
              // Remove imageGeneratingCount flag if no images were generated
              const existingData = (pendingActionResult[0] as any).data || {}
              const { imageGeneratingCount, ...dataWithoutFlag } = existingData
              if (imageGeneratingCount) {
                await db
                  .update(actionsTable)
                  .set({
                    data: dataWithoutFlag as any,
                  })
                  .where(eq(actionsTable.id, pendingActionResult[0].id))
              }
            }
          } catch (error) {
            logger.error("❌ Failed to generate AI images:", error)
            logger.error("❌ Error stack:", error instanceof Error ? error.stack : "No stack trace")
            // Remove imageGeneratingCount flag on error
            try {
              const existingData = (pendingActionResult[0] as any).data || {}
              const { imageGeneratingCount, ...dataWithoutFlag } = existingData
              if (imageGeneratingCount) {
                await db
                  .update(actionsTable)
                  .set({
                    data: dataWithoutFlag as any,
                  })
                  .where(eq(actionsTable.id, pendingActionResult[0].id))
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

        logger.debug(`Post queued for approval with action ID ${pendingActionResult[0].id}`)
        return
      }
    } catch (error) {
      logger.error("Failed to create manual LinkedIn post:", error)
      throw error
    }
  }

  /**
   * Generate post content using AI
   */
  async handleCreatePost(
    userContent?: UserContentInput,
    analyzeImages: boolean = false,
    generateVariations: boolean = false,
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

      logger.info("[LinkedInPostClient] Knowledge grounding configuration", {
        agentId: this.agentData.id,
        context: groundingContext,
        enabled: knowledgeEnabled,
        mode: effectiveKnowledgeMode,
        overrideEnabled: overrideEnabled !== undefined,
        overrideMode,
      })

      let knowledgeSnippets: KnowledgeSnippet[] = []
      let knowledgeSourceMap: KnowledgeCitation[] = []
      let knowledgeCitations: KnowledgeCitation[] = []
      let documentKnowledgeBlock: string | undefined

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
            `Loaded ${imageData.length} images for LinkedIn post generation${analyzeImages ? " with context" : " without context analysis"}`,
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
        logger.info(`✅ LINKEDIN POST - Found ${dailyEngagementRules.length} engagement rules`)
        logger.info(
          `📋 LINKEDIN POST - Engagement rules topics: ${dailyEngagementRules.map((r) => r.topic).join(", ")}`,
        )
      } else {
        logger.info(`❌ LINKEDIN POST - No engagement rules found in character data`)
      }

      // Check for active tone preset to influence initial post generation
      const { TonePresetManager } = await import("../../services/TonePresetManager")
      const tonePresetManager = new TonePresetManager()
      const activePreset = await tonePresetManager.getActivePreset(this.agentData.id)

      // Select topic and adjective for context (V3 will handle daily topics internally)
      let selectedTopic: string | undefined
      let selectedAdjective: string | undefined

      // Determine tone distribution for prompt
      let toneDistributionForPrompt: any = null

      if (activePreset) {
        // Use tone preset to influence selection
        const platformOverride = activePreset.platformOverrides?.linkedin
        toneDistributionForPrompt = platformOverride || activePreset.toneDistribution

        logger.info(
          `🎨 Using active tone preset for LinkedIn post generation: "${activePreset.name}"`,
          {
            presetId: activePreset.id,
            primaryTone: activePreset.primaryTone,
            secondaryTone: activePreset.secondaryTone,
            platform: platformOverride ? "linkedin-override" : "base",
          },
        )

        logger.info(`📊 Tone distribution breakdown:`, {
          professional: `${toneDistributionForPrompt.professional}%`,
          conversational: `${toneDistributionForPrompt.conversational}%`,
          educational: `${toneDistributionForPrompt.educational}%`,
          inspirational: `${toneDistributionForPrompt.inspirational}%`,
          playful: `${toneDistributionForPrompt.playful}%`,
          philosophical: `${toneDistributionForPrompt.philosophical}%`,
          tactical: `${toneDistributionForPrompt.tactical}%`,
        })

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

      const documentQuery =
        selectedTopic && selectedAdjective
          ? `${selectedTopic} ${selectedAdjective} professional insights`
          : selectedTopic
            ? `${selectedTopic} professional insights`
            : selectedAdjective
              ? `${selectedAdjective} LinkedIn insights`
              : "general professional insights"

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

          logger.info("[LinkedInPostClient] Knowledge retrieval summary", {
            agentId: this.agentData.id,
            context: groundingContext,
            mode: retrievalMode,
            snippetCount: knowledgeSnippets.length,
            query: documentQuery,
          })

          if (retrievalMode === "strict" && knowledgeSnippets.length === 0) {
            logger.error("[LinkedInPostClient] Strict grounding failed: no snippets retrieved", {
              agentId: this.agentData.id,
              context: groundingContext,
              query: documentQuery,
            })
            throw new Error(
              "Knowledge grounding (strict) failed: no approved knowledge matched the request.",
            )
          }
        } catch (error) {
          logger.warn("[LinkedInPostClient] Failed to retrieve document knowledge", {
            agentId: this.agentData.id,
            context: groundingContext,
            query: documentQuery,
            error,
          })
          if (effectiveKnowledgeMode === "strict") {
            throw new Error(
              `Knowledge grounding (strict) failed: ${
                error instanceof Error ? error.message : String(error)
              }`,
            )
          }
          knowledgeSnippets = []
          knowledgeSourceMap = []
        }
      } else {
        logger.debug("[LinkedInPostClient] Knowledge grounding disabled for this run", {
          agentId: this.agentData.id,
          context: groundingContext,
        })
      }

      documentKnowledgeBlock =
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
                  ? "STRICT MODE: You must only use the approved facts in <document_knowledge>. Every factual statement in the LinkedIn post must include the corresponding [KB#] marker. If none of the snippets apply, do not invent facts—rewrite the post so it still cites a snippet."
                  : "Use the approved facts in <document_knowledge> whenever they strengthen the LinkedIn post. When you use a fact, include the matching [KB#] marker in the copy."

              return `<document_knowledge_instructions>
${directive}
</document_knowledge_instructions>
<document_knowledge>
${docKnowledge}
</document_knowledge>`
            })()
          : undefined

      logger.info("[LinkedInPostClient] Document knowledge block status", {
        agentId: this.agentData.id,
        context: groundingContext,
        effectiveKnowledgeMode,
        snippetCount: knowledgeSnippets.length,
        hasDocumentKnowledgeBlock: !!documentKnowledgeBlock,
      })

      const normalizeKnowledgeCitations = (value: any): KnowledgeCitation[] => {
        const baseCitations = LinkedInPostClient.normalizeCitations(value)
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

      // Get length constraints from character's post length preferences
      // Use character's post length constraints if available, otherwise use defaults
      logger.debug(
        `Character postLengthConstraints from DB:`,
        JSON.stringify(character.postLengthConstraints),
      )

      const postLengthConstraints = character.postLengthConstraints || { min: 150, max: 3000 }
      let minLength = postLengthConstraints.min
      let maxLength = postLengthConstraints.max

      // Defensive check: ensure min <= max (fix bad data from old bug)
      if (minLength > maxLength) {
        logger.warn(
          `LinkedIn post constraints had min > max (${minLength} > ${maxLength}). Swapping values.`,
        )
        const temp = minLength
        minLength = maxLength
        maxLength = temp
      }

      logger.info(
        `Using post length constraints for LinkedIn: min=${minLength}, max=${maxLength} (character has constraints: ${!!character.postLengthConstraints})`,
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
          knowledgeCitations: z.array(z.string()).optional(),
        }),
        variations: z.array(
          z.object({
            post: z.string(),
            thought: z.string(),
            style: z.string().optional(),
            objectives: z.array(z.string()).optional(),
            lengthType: z.enum(["shorter", "standard", "longer"]).optional(),
            knowledgeCitations: z.array(z.string()).optional(),
          }),
        ),
      })

      let generatedPost: string = ""
      let thought: string = ""
      let rulesApplied: string[] = []
      let avoidedPatterns: string[] = []
      let variations: any[] = []

      // Determine ephemeral context: use provided OR fetch persisted from database
      let ephemeralContext = providedEphemeralContext || undefined

      // If no ephemeral context provided, check for persisted context in database
      if (!ephemeralContext && character.ephemeralContext) {
        const expiresAt = new Date(character.ephemeralContext.expiresAt)
        const now = new Date()

        if (expiresAt > now) {
          ephemeralContext = character.ephemeralContext.text
          logger.info("[LinkedInPostClient] Using persisted ephemeral context", {
            characterId: character.id,
            expiresAt: character.ephemeralContext.expiresAt,
          })
        } else {
          logger.info("[LinkedInPostClient] Persisted ephemeral context expired", {
            characterId: character.id,
          })
        }
      }

      let retryCount = 0
      const maxRetries = 5
      let success = false

      // Fetch recent posts for deduplication (any status - we don't want similar content even if rejected)
      const recentActions = await db.query.actionsTable.findMany({
        where: and(
          eq(actionsTable.agentId, this.agentData.id),
          eq(actionsTable.client, "linkedin"),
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
        `[LinkedInPostClient] Fetched ${recentPosts.length} recent posts for deduplication`,
      )

      // First generate the original post
      while (retryCount < maxRetries && !success) {
        try {
          // Create enhanced prompt with structured memory context
          const prompt = await buildEnhancedPostGenerationPromptV3({
            character,
            selectedTopic,
            selectedAdjective,
            useAllTopicsAndAdjectives,
            userContent: userContent?.content,
            ephemeralContext,
            minLength,
            maxLength,
            imageContext,
            agentData: this.agentData,
            dailyTopics,
            dailyEngagementRules,
            knowledgeSnippets,
            knowledgeMode: effectiveKnowledgeMode,
            documentKnowledgeBlock,
            toneDistribution: toneDistributionForPrompt,
            activePresetName: activePreset?.name,
            recentPosts,
          })

          // Generate post using LLM
          logger.info("=".repeat(80))
          logger.info("🤖 CALLING LLM (LinkedIn)")
          logger.info(`   Model: Claude large, Temp: 0.8, Attempt: ${retryCount + 1}/${maxRetries}`)
          logger.info("=".repeat(80))

          const llmStart = Date.now()
          const response = await callLLM<z.infer<typeof postSchema>>(prompt, {
            apiKey: ANTHROPIC_KEY,
            provider: "anthropic",
            modelSize: "large",
            maxTokens: 6000,
            temperature: 0.8,
            maxTimeout: 60000,
            zodSchema: postSchema,
            tracking: {
              agentId: this.agentData.id,
              userId: this.agentData.userId ?? undefined,
              flowType: "agent-workflow",
              tags: ["sigma-engine", "channel:linkedin", "operation:compose"],
            },
          })

          logger.info(`✅ LLM RESPONSE (${Date.now() - llmStart}ms)`)

          if (!response || !response.post || !response.thought) {
            logger.warn("Invalid response format from LLM", response)
            throw new Error("Invalid response format from LLM")
          }

          generatedPost = response.post.trim()
          thought = response.thought.trim()
          rulesApplied = response.rulesApplied || []
          avoidedPatterns = response.avoidedPatterns || []
          knowledgeCitations = normalizeKnowledgeCitations(response.knowledgeCitations || [])

          if (knowledgeCitations.length > 0) {
            logger.info("[LinkedInPostClient] Knowledge citations returned", {
              agentId: this.agentData.id,
              context: groundingContext,
              mode: effectiveKnowledgeMode,
              markers: knowledgeCitations.map((citation) => citation.marker),
              count: knowledgeCitations.length,
            })
          } else if (effectiveKnowledgeMode === "strict") {
            logger.error(
              "[LinkedInPostClient] Strict grounding failed: LLM returned no citations",
              {
                agentId: this.agentData.id,
                context: groundingContext,
                mode: effectiveKnowledgeMode,
                query: documentQuery,
              },
            )
            throw new Error(
              "Knowledge grounding (strict) failed: the model did not cite any approved knowledge.",
            )
          } else if (effectiveKnowledgeMode === "loose") {
            logger.warn("[LinkedInPostClient] Loose grounding returned no citations", {
              agentId: this.agentData.id,
              context: groundingContext,
              mode: effectiveKnowledgeMode,
              query: documentQuery,
            })
          }

          logger.info("📝 OUTPUT:")
          logger.info(
            `   POST (${generatedPost.length} chars): "${generatedPost.substring(0, 200)}..."`,
          )
          logger.info(`   THOUGHT: "${thought.substring(0, 150)}..."`)
          logger.info(`   RULES: ${rulesApplied.length}, AVOIDED: ${avoidedPatterns.length}`)
          logger.info("=".repeat(80))

          // Validate post length with 20% tolerance to account for natural variation
          const tolerance = 0.2
          const minWithTolerance = minLength * (1 - tolerance)
          const maxWithTolerance = maxLength * (1 + tolerance)

          if (
            generatedPost.length >= minWithTolerance &&
            generatedPost.length <= maxWithTolerance
          ) {
            success = true
            // Log if outside strict bounds but within tolerance
            if (generatedPost.length < minLength || generatedPost.length > maxLength) {
              logger.info(
                `Post length ${generatedPost.length} is within tolerance but outside strict bounds (${minLength}-${maxLength})`,
              )
            }
            break // Success!
          } else {
            // Post is outside acceptable range - try to adjust it
            logger.info(
              `Post length ${generatedPost.length} is outside range. Attempting to adjust to ${minLength}-${maxLength} characters`,
            )

            try {
              const adjustedPost = await this.adjustPostLength(
                generatedPost,
                generatedPost.length,
                minLength,
                maxLength,
                character,
              )

              if (
                adjustedPost &&
                adjustedPost.length >= minWithTolerance &&
                adjustedPost.length <= maxWithTolerance
              ) {
                generatedPost = adjustedPost
                success = true
                logger.info(
                  `Successfully adjusted post length from ${response.post.trim().length} to ${adjustedPost.length} characters`,
                )
                break // Success after adjustment!
              } else {
                logger.warn(
                  `Adjustment did not produce valid length (${adjustedPost?.length || 0} chars). Will retry generation.`,
                )
              }
            } catch (adjustError) {
              logger.warn(`Failed to adjust post length:`, adjustError)
            }

            retryCount++
            logger.warn(
              `Post length validation failed (${generatedPost.length} chars). Target: ${minLength}-${maxLength} (with tolerance: ${minWithTolerance}-${maxWithTolerance}). Retry ${retryCount}/${maxRetries}`,
            )
            if (retryCount >= maxRetries) {
              throw new Error(
                `Failed to generate post within length constraints after ${maxRetries} attempts. Last attempt: ${generatedPost.length} characters (target: ${minLength}-${maxLength})`,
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

      // Only generate variations if explicitly requested
      if (generateVariations) {
        logger.info("⚡️ TONE VARIANT SYSTEM ACTIVE - LINKEDIN")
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
            platform: "linkedin",
            variantCount: 3,
            context: {
              topic: selectedTopic,
              adjective: selectedAdjective,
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
            const platformOverride = activePreset.platformOverrides?.linkedin
            const toneDistribution = platformOverride || activePreset.toneDistribution

            originalToneMetadata = {
              label: "original",
              description: `Generated using the "${activePreset.name}" tone profile`,
              presetName: activePreset.name,
              presetId: activePreset.id,
              toneDistribution,
              primaryTone: activePreset.primaryTone,
              secondaryTone: activePreset.secondaryTone,
              vocabularyHints: [],
              syntaxPreference: `${activePreset.primaryTone} tone via preset`,
              emojiPreference: "none" as const,
            }

            logger.info(
              `📊 Original LinkedIn post metadata includes tone preset: "${activePreset.name}"`,
              {
                distribution: toneDistribution,
              },
            )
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
              `📊 Original LinkedIn post metadata: default tone (${selectedAdjective || "default"})`,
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
        logger.debug("📝 Skipping variation generation for LinkedIn (not requested)")
      }

      let memoryId = ""

      // Store the generated post in memory with rich semantic context
      if (this.memoryAdapter && !this.isStopping) {
        try {
          memoryId = await this.memoryAdapter.createMemory({
            agentId: this.agentData.id,
            action: "post",
            content: generatedPost,
            platform: "linkedin",
            context: {
              topic: selectedTopic || undefined,
              adjective: selectedAdjective || undefined,
              thought: thought,
              userContent: userContent?.content,
              characterName: character.name,
              groundingMode: effectiveKnowledgeMode !== "off" ? effectiveKnowledgeMode : undefined,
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

      logger.info(`${this.agentData.id} generated LinkedIn post successfully: ${generatedPost}`)
      logger.debug("Generated LinkedIn post successfully", {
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
        status: "rejected",
      })
      const fiveRelevantPosts = await this.memoryAdapter.searchMemories({
        agentId: this.agentData.id,
        action: "post",
        limit: 5,
        orderBy: "recency",
        query: `Post about ${selectedTopic} with a ${selectedAdjective} tone/perspective`,
      })
      // Get relevant document knowledge for LinkedIn posts
      const relevantDocumentKnowledge = await this.memoryAdapter.searchMemories({
        agentId: this.agentData.id,
        action: "knowledge",
        platform: "document",
        limit: 4, // LinkedIn posts can be longer - 4 most relevant chunks
        orderBy: "relevance",
        query: `${selectedTopic} ${selectedAdjective} professional insights knowledge`,
      })

      memorySections = [
        ` Do not repeat content from the recent posts
        <recent_posts>
        ${fiveRecentPosts.memories.map((memory) => memory.content).join("\n")}
        </recent_posts>`,
        `These posts were rejected by the user, if the user provided a reason, it is given, use it to avoid more rejections.
        <rejected_posts>
        ${fiveRejectedPosts.memories.map((memory) => `${memory.content}${memory.feedback?.reason ? `Feedback: "${memory.feedback.reason}"` : ""}`).join("\n")}
        </rejected_posts>`,
        `These posts are relevant to the topic and tone/perspective, use them to understand the user's preferences. Your post should be unique from these posts.
        <relevant_posts>
        ${fiveRelevantPosts.memories.map((memory) => memory.content).join("\n")}
        </relevant_posts>`,
      ]

      // Add document knowledge as professional context for LinkedIn
      if (relevantDocumentKnowledge.memories.length > 0) {
        const docKnowledge = relevantDocumentKnowledge.memories
          .map((memory) => {
            const importanceTag =
              memory.tags?.find((tag) => tag.startsWith("importance:"))?.split(":")[1] || "medium"
            const sourceTag =
              memory.tags?.find((tag) => tag.startsWith("source:"))?.split(":")[1] || "document"
            return `[${importanceTag.toUpperCase()}] ${memory.content} (Source: ${sourceTag})`
          })
          .join("\n")

        memorySections.push(`You may reference relevant professional knowledge from your uploaded documents to add depth and authority to your LinkedIn post. LinkedIn audience appreciates detailed insights:
        <document_knowledge>
        ${docKnowledge}
        </document_knowledge>`)
      }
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

    return `You are ${character.name}, creating a LinkedIn post that reflects your professional expertise and unique perspective.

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

<linkedin_requirements>
- Write a LinkedIn post in ${character.name}'s voice and style
- The post should demonstrate professional expertise and provide value
- CRITICAL: Follow all constraints and avoid patterns mentioned in the constraints section
- CRITICAL: Pay attention to topic preferences and style guidelines from user feedback
- Use insights from your bio, lore, and areas of expertise
- LinkedIn posts should be professional yet personable, insightful yet accessible
- Length: ${minLength}-${maxLength} characters (LinkedIn's optimal range)
- DO NOT copy or closely paraphrase the recent posts listed above
- First think about what you want to communicate, then write the post
- Make the post valuable for professionals in your network
- Apply the rules listed above and avoid the patterns mentioned
- Track which rules you applied and which patterns you avoided

LinkedIn-specific formatting:
- Use line breaks for readability
- Consider using emojis sparingly for visual appeal
- Ask engaging questions to encourage discussion
- Share actionable insights or unique perspectives
- Build authority while remaining approachable

STYLE REQUIREMENTS:
• SHOULD use clear, simple language.
• SHOULD be spartan and informative.
• SHOULD use short, impactful sentences.
• SHOULD use active voice; avoid passive voice.
• SHOULD use bullet point lists in social media posts.
• SHOULD use data and examples to support claims when possible.
• SHOULD use "you" and "your" to directly address the reader.
• AVOID using em dashes (—) anywhere in your response. Use only commas, periods, or other standard punctuation. If you need to connect ideas, use a period or a semicolon, but never an em dash.
• AVOID constructions like "...not just this, but also this".
• AVOID metaphors and clichés.
• AVOID generalizations.
• AVOID common setup language in any sentence, including: in conclusion, in closing, etc.
• AVOID output warnings or notes, just the output requested.
• AVOID unnecessary adjectives and adverbs.
• AVOID hashtags.
• AVOID semicolons.
• AVOID markdown.
• AVOID asterisks.
• AVOID these words: "can, may, just, that, very, really, literally, actually, certainly, probably, basically, could, maybe, delve, embark, enlightening, esteemed, shed light, craft, crafting, imagine, realm, game-changer, unlock, discover, skyrocket, abyss, not alone, in a world where, revolutionize, disruptive, utilize, utilizing, dive deep, tapestry, illuminate, unveil, pivotal, intricate, elucidate, hence, furthermore, realm, however, harness, exciting, groundbreaking, cutting-edge, remarkable, it, remains to be seen, glimpse into, navigating, landscape, stark, testament, in summary, in conclusion, moreover, boost, skyrocketing, opened up, powerful, inquiries, ever-evolving
</linkedin_requirements>

Respond with your post, thought process, and metadata about rules applied and patterns avoided. When responding about rules applied and patterns avoided, respond with a single dimensional list.`
  }

  /**
   * Send a post directly (for approved actions)
   */
  async sendPost(
    content: string | LinkedInPostContent,
    memoryId?: string,
    actionId?: string,
  ): Promise<PlatformPost> {
    this.ensureAuthenticated()
    // Validate token before decryption
    if (!this.credentials.accessToken || this.credentials.accessToken.trim() === "") {
      throw new Error("LinkedIn access token is not configured")
    }

    const decryptedToken = decryptToken(this.credentials.accessToken)
    if (!decryptedToken || decryptedToken.trim() === "") {
      throw new Error("Failed to decrypt LinkedIn access token or token is empty")
    }

    let postData: PlatformPost

    try {
      if (typeof content === "string") {
        // Simple text post
        postData = await sendLinkedInTextPost(content, this.personSub, decryptedToken)
      } else {
        // Handle LinkedInPostContent object
        if (content.type === "image" && content.url && content.url.length > 0) {
          postData = await sendLinkedInPostWithImages(
            content.text,
            this.personSub,
            decryptedToken,
            content.url as string[],
          )
        } else {
          postData = await sendLinkedInTextPost(content.text, this.personSub, decryptedToken)
        }
      }
    } catch (error: any) {
      if (error?.message?.includes("Failed to upload media to LinkedIn")) {
        logger.error("Media upload failed", error)
        throw new Error(
          "Failed to upload media to LinkedIn. Our team has been automatically notified and are investigating the issue",
        )
      }
      throw error
    }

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

    // Calculate interval in milliseconds
    // 1 week = 7 * 24 * 60 * 60 * 1000 milliseconds
    const weekInMs = 7 * 24 * 60 * 60 * 1000
    const intervalMs = weekInMs / maxPostsPerWeek

    logger.info(
      `Setting up LinkedIn posting interval: ${maxPostsPerWeek} posts/week (every ${Math.round(intervalMs / 1000 / 60)} minutes)`,
    )
    if (CONFIG.linkedin.createInitialPost) {
      logger.info("Initial post enabled, will post in 5 seconds")
      setTimeout(async () => {
        try {
          await this.createPost()
        } catch (error) {
          logger.error("Failed to create initial LinkedIn post:", error)
        }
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
  async start(): Promise<void> {
    logger.info("Starting LinkedIn post client...")
    await this.setupPostingInterval()
    logger.info("LinkedIn post client started successfully")
  }

  /**
   * Increment the post counter (called after manual approval)
   * Public method so LinkedInClient can call it after approving a post
   */
  incrementPostCounter(): void {
    this.postRateLimit.count++
    logger.debug("LinkedIn post rate limit incremented (manual approval)", {
      agentId: this.agentData.id,
      count: this.postRateLimit.count,
      limit: this.postRateLimit.limit,
    })
  }

  /**
   * Stop the posting client
   */
  stop(): void {
    logger.info("Stopping LinkedIn post client...")

    this.isStopping = true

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
        `🎨 [generateImagesFromPost] Starting for post: "${postContent.substring(0, 100)}...", count: ${imageCount}`,
      )
      logger.info(`🎨 [generateImagesFromPost] Express API URL: ${process.env.EXPRESS_API_URL}`)
      logger.info(
        `🎨 [generateImagesFromPost] User ID: ${this.agentData.userId}, Agent ID: ${this.agentData.id}`,
      )

      // ALWAYS analyze the post content to ensure unique images for variations
      // Custom prompt can be used as additional context but shouldn't override content analysis
      let imagePrompt: string

      logger.info(
        "🎨 [generateImagesFromPost] Analyzing post content for unique image generation...",
      )
      const llmResponse = await callLLM(
        `Analyze this social media post and create a visual concept for an image:

Post: "${postContent}"

${customPrompt && customPrompt.trim() ? `Additional style guidance: ${customPrompt}\n` : ""}
Create a specific, descriptive image prompt that:
1. Captures the post's main theme and message
2. Is suitable for DALL-E 3 image generation
3. Is professional and engaging
4. Matches a corporate/professional aesthetic
${customPrompt && customPrompt.trim() ? "5. Incorporates the style guidance provided above" : ""}

Return ONLY the image prompt, nothing else.`,
        {
          apiKey: process.env.OPENAI_API_KEY || "",
          maxTokens: 200,
          temperature: 0.8,
          provider: "openai",
        },
      )
      imagePrompt = (typeof llmResponse === "string" ? llmResponse : "") || ""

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
      logger.error(`LinkedIn post client is not authenticated, agent:${this.agentData.id}`)
      this.stop()
      throw new Error("LinkedIn post client is not authenticated")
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

    // Base probability of including an image (20% for LinkedIn - slightly higher than Twitter)
    let probability = 0.2

    // Adjust based on recent usage
    if (recentImageUsage > 0.3) {
      // Too many images recently, reduce probability
      probability = 0.1
    } else if (recentImageUsage < 0.15) {
      // Not enough images recently, increase probability
      probability = 0.3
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
    if (!this.memoryAdapter) return 0.2 // Default rate if no memory system

    try {
      // Get recent post memories (last 20 posts)
      const searchResult = await this.memoryAdapter.searchMemories({
        agentId: this.agentData.id,
        action: "post",
        platform: "linkedin",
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
      return 0.2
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
   * Adjust post length to fit within user's preferred constraints
   */
  private async adjustPostLength(
    originalPost: string,
    currentLength: number,
    minLength: number,
    maxLength: number,
    character: InferSelectModel<typeof charactersTable>,
  ): Promise<string> {
    const targetLength = Math.floor((minLength + maxLength) / 2)
    const action = currentLength > maxLength ? "shorten" : "lengthen"

    logger.info(
      `Attempting to ${action} post from ${currentLength} to approximately ${targetLength} characters (range: ${minLength}-${maxLength})`,
    )

    const adjustmentPrompt = `You are editing a LinkedIn post to fit the user's preferred post length.

<original_post>
${originalPost}
</original_post>

<task>
The original post is ${currentLength} characters long, but the user prefers posts to be between ${minLength} and ${maxLength} characters.

${
  currentLength > maxLength
    ? `You need to SHORTEN this post to approximately ${targetLength} characters (between ${minLength}-${maxLength} characters).

Guidelines for shortening:
- Remove less critical details while keeping the core message
- Maintain the post's professional tone and voice
- Keep the most important insights and value
- Ensure it remains coherent and complete
- DO NOT use hashtags or emojis
- The shortened version should feel natural, not abrupt`
    : `You need to EXPAND this post to approximately ${targetLength} characters (between ${minLength}-${maxLength} characters).

Guidelines for expanding:
- Add relevant details, examples, or insights
- Maintain the post's professional tone and voice
- Don't add fluff - only add meaningful content
- Ensure additions feel natural and valuable
- DO NOT use hashtags or emojis
- The expanded version should flow naturally`
}
</task>

<character_context>
Writing style: ${character.style?.post?.join(", ") || "professional"}
</character_context>

Respond with ONLY the adjusted post text. Do not include any explanations, meta-commentary, or formatting markers.`

    const adjustmentSchema = z.object({
      adjustedPost: z.string(),
    })

    const response = await callLLM<z.infer<typeof adjustmentSchema>>(adjustmentPrompt, {
      apiKey: ANTHROPIC_KEY,
      provider: "anthropic",
      modelSize: "large",
      maxTokens: 2000,
      temperature: 0.7,
      maxTimeout: 30000,
      zodSchema: adjustmentSchema,
      tracking: {
        flowType: "agent-workflow",
        tags: ["sigma-engine", "post-adjustment"],
        metadata: {
          platform: "linkedin",
          operation: "adjust-length",
          originalLength: currentLength.toString(),
          targetLength: targetLength.toString(),
        },
        userId: this.agentData.userId || this.agentData.id,
      },
    })

    if (!response || !response.adjustedPost) {
      throw new Error("Failed to adjust post length")
    }

    return response.adjustedPost.trim()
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
