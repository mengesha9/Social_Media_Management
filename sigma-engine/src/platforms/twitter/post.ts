import logger from "@squib/logger"
import { FullTwitterAgent } from "../../types/agent"
import {
  actionsTable,
  charactersTable,
  db,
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
import callLLM from "@squib/llm"
import { SigmaRuntime } from "../../core/SigmaRuntime"
import z from "zod"
import { AgentProxyConfig } from "../../utils/getAgentProxy"
import { ANTHROPIC_KEY, agentManager } from "../../index"
import { Headers as UndiciHeaders } from "undici"
import { TwitterClient } from "./client"
import { CONFIG } from "../../config"

type UserContentInput = {
  type: "string" | "image" | "url" | "document"
  content: string
  filename?: string // For documents and images
  url?: string // For URLs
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
  private bearerToken: string = process.env.TWITTER_BEARER_TOKEN!

  constructor(agentData: FullTwitterAgent, runtime: SigmaRuntime, proxyConfig?: AgentProxyConfig) {
    this.agentData = agentData
    this.agentSettings = agentData.settings.settings
    this.credentials = agentData.credentials.data
    this.proxyConfig = proxyConfig || { enabled: false }
    this.runtime = runtime

    if (!this.bearerToken) {
      throw new Error("TWITTER_BEARER_TOKEN is not set")
    }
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

      const content = await this.handleCreatePost()

      // Store post decision as memory for learning purposes
      const memoryId = await this.storePostDecisionMemory(content)

      if (this.agentSettings.postBehavior === "auto") {
        const posted = await this.sendPostToTwitter({
          type: "text",
          text: content,
        })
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
              content: { type: "text", text: content },
              posted: posted,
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
            client: "twitter",
            type: "post",
            status: "pending",
            data: {
              client: "twitter",
              type: "post",
              content: { type: "text", text: content },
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
  async handleCreatePost(userContent?: UserContentInput): Promise<string> {
    try {
      const character = this.agentData.character
      if (!character) {
        throw new Error("No character data available for agent")
      }

      // Handle non-string content types (not implemented yet)
      if (userContent && userContent.type !== "string") {
        logger.warn(`Content type "${userContent.type}" is not supported yet`)
        return ""
      }

      // NEW: Get temporal learning service for enhanced memory retrieval
      const temporalService = agentManager.getTemporalLearningService()

      // NEW: Get context-aware memories with clustering insights
      const context = {
        platform: "twitter",
        actionType: "post",
        topic: character.topics?.[Math.floor(Math.random() * character.topics.length)],
        adjective: character.adjectives?.[Math.floor(Math.random() * character.adjectives.length)],
        query: userContent?.content || "recent successful posts",
      }

      const contextMemories = await temporalService.getContextAwareMemories(
        this.agentData.id,
        context,
        {
          limit: 15,
          includeRules: true,
          includeStructuredContext: true,
        },
      )

      // Select topic and adjective (either random or use all for user content)
      let selectedTopic: string | null = null
      let selectedAdjective: string | null = null
      let useAllTopicsAndAdjectives = false

      if (userContent?.type === "string") {
        // User provided content - use all topics and adjectives
        useAllTopicsAndAdjectives = true
      } else {
        // Use context-selected or random selection
        selectedTopic = context.topic || null
        selectedAdjective = context.adjective || null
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

      let generatedPost: string = ""
      let thought: string = ""
      let rulesApplied: string[] = []
      let avoidedPatterns: string[] = []
      let retryCount = 0
      const maxRetries = 5
      let success = false

      // Retry logic for length validation
      while (retryCount < maxRetries && !success) {
        try {
          // Create enhanced prompt with clustering insights
          const prompt = this.buildEnhancedPostGenerationPrompt(
            character,
            contextMemories,
            selectedTopic,
            selectedAdjective,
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
              platform: "twitter",
              id: `twitter_posts_${this.agentData.id}`,
              type: "user_interaction",
              metadata: {
                postType: "original",
                characterName: character.name,
              },
            },
            metadata: {
              platform: "twitter",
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
              appliedRulesCount: contextMemories.applicableRules.length,
              memoryContextSize: contextMemories.memories.length,
              weightingInsights: contextMemories.weightingInsights,
            },
          })
        } catch (error) {
          logger.warn("Failed to store post in memory:", error)
        }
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
      })

      return generatedPost
    } catch (error) {
      logger.error("Failed to generate Twitter post:", error)
      throw error
    }
  }

  /**
   * Build enhanced prompt with clustering insights and context weighting
   */
  private buildEnhancedPostGenerationPrompt(
    character: InferSelectModel<typeof charactersTable>,
    contextMemories: {
      memories: Memory[]
      applicableRules: any[]
      structuredContext?: any
      weightingInsights: any
    },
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
    const structuredContext = contextMemories.structuredContext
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
      contextMemories.applicableRules.length > 0
        ? contextMemories.applicableRules
            .slice(0, 5)
            .map((rule) => `- ${rule.condition}: ${rule.action} (priority: ${rule.priority})`)
            .join("\n")
        : "No specific rules apply to this context"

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

${contextSections.join("\n\n")}

<applicable_rules>
${applicableRulesText}
</applicable_rules>

<task>
${focusInstruction}
</task>

<requirements>
- Write a Twitter post in ${character.name}'s voice and style
- The post should be engaging and authentic to the character
- Follow the applicable rules and avoid patterns mentioned in avoidance_patterns
- Use insights from your bio, lore, and areas of expertise
- Keep it concise and impactful for a social media audience
- Length: ${minLength}-${maxLength} characters (Twitter has strict limits)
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
   * Actually send the post to Twitter using GraphQL API
   */
  private async sendPostToTwitter(content: TwitterPostContent): Promise<TwitterSuccessData> {
    try {
      if (content.type !== "text") {
        throw new Error("Twitter post content must be a string, other types are not supported yet")
      }

      // Prepare headers for authentication
      const headers = new UndiciHeaders({
        "content-type": "application/json",
      })

      // Install authentication headers
      await this.installAuthHeaders(headers)

      // Prepare the GraphQL request variables
      const variables = {
        tweet_text: content.text,
        dark_request: false,
        media: {
          media_entities: [],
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
          text: `Decided to create post: "${content}"`,
          metadata: {
            platform: "twitter",
            actionType: "post",
            postContent: content,
            characterName: character?.name,
            postBehavior: this.agentSettings.postBehavior,
            decisionMade: true,
            executed: false, // Will be updated when post is executed
          },
        },
        context: {
          platform: "twitter",
          id: `post_decision_${Date.now()}_${this.agentData.id}`,
          type: "user_interaction",
          metadata: {
            actionType: "post",
            postLength: content.length,
            postBehavior: this.agentSettings.postBehavior,
          },
        },
        platformId: `post_${Date.now()}`,
        userId: this.agentData.userId || undefined,
        importance: 1.0, // Posts are generally important actions
        metadata: {
          platform: "twitter",
          actionType: "post",
          postContent: content,
          postLength: content.length,
          characterName: character?.name,
          postBehavior: this.agentSettings.postBehavior,
          queuedAt: new Date().toISOString(),
          status: "queued",
        },
      })

      logger.debug(
        `Stored post decision memory ${memoryId} for post content: ${content.slice(0, 50)}...`,
      )
      return memoryId
    } catch (error) {
      logger.error(`Failed to store post decision memory:`, error)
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
    postData?: TwitterSuccessData,
  ): Promise<void> {
    if (!this.memoryAdapter) return

    try {
      await this.memoryAdapter.updateMemory(memoryId, this.agentData.id, {
        metadata: {
          executed: executed,
          executedAt: executed ? new Date().toISOString() : undefined,
          actionId: actionId,
          status: executed ? "executed" : "pending",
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
}
