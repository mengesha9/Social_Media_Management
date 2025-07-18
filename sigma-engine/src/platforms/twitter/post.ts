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
  private bearerToken: string

  constructor(agentData: FullTwitterAgent, runtime: SigmaRuntime, proxyConfig?: AgentProxyConfig) {
    this.agentData = agentData
    this.agentSettings = agentData.settings.settings
    this.credentials = agentData.credentials.data
    this.proxyConfig = proxyConfig || { enabled: false }
    this.runtime = runtime

    // Validate bearer token from environment
    const token = process.env.TWITTER_BEARER_TOKEN
    if (!token || token.trim() === '') {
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

      const { post, memoryId, variations, thought } = await this.handleCreatePost()

      if (this.agentSettings.postBehavior === "auto") {
        const posted = await this.sendPostToTwitter({
          type: "text",
          text: post,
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
              content: { type: "text", text: post },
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
              content: { type: "text", text: post },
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
  }> {
    try {
      const character = this.agentData.character
      if (!character) {
        throw new Error("No character data available for agent")
      }

      // Handle non-string content types (not implemented yet)
      if (userContent && userContent.type !== "string") {
        logger.warn(`Content type "${userContent.type}" is not supported yet`)
        return {
          post: "",
          memoryId: "",
          variations: [],
          thought: "",
        }
      }

      // NEW: Get temporal learning service for enhanced memory retrieval
      const temporalService = agentManager.getTemporalLearningService()

      // NEW: Get context-aware memories with clustering insights
      const context = {
        platform: "twitter",
        actionType: "post",
        topic: character.topics?.[Math.floor(Math.random() * character.topics.length)],
        adjective: character.adjectives?.[Math.floor(Math.random() * character.adjectives.length)],
        userContent: userContent?.content,
      }

      // Use multi-modal memory retrieval for enhanced context
      const categorizedMemories = await this.retrieveMultiModalMemories(
        this.agentData.id,
        context,
        {
          limit: 15,
          includeRules: true,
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

      const variationsSchema = z.object({
        original: z.object({
          post: z.string(),
          thought: z.string(),
          rulesApplied: z.array(z.string()).optional(),
          avoidedPatterns: z.array(z.string()).optional(),
          style: z.string().optional(),
          objectives: z.array(z.string()).optional(),
        }),
        variations: z.array(z.object({
          post: z.string(),
          thought: z.string(),
          style: z.string().optional(),
          objectives: z.array(z.string()).optional(),
          lengthType: z.enum(["shorter", "standard", "longer"]).optional(),
        })),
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
          // Create enhanced prompt with multi-modal memories
          const prompt = this.buildEnhancedPostGenerationPromptV2(
            character,
            categorizedMemories,
            selectedTopic,
            selectedAdjective,
            useAllTopicsAndAdjectives,
            userContent?.content,
            minLength,
            maxLength,
            context,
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

        const variationsResponse = await callLLM<z.infer<typeof variationsSchema>>(variationsPrompt, {
          apiKey: ANTHROPIC_KEY,
          provider: "anthropic",
          modelSize: "large",
          maxTokens: 8000,
          maxTimeout: 30000,
          temperature: 0.9,
          zodSchema: variationsSchema,
        })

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
          memoryId = await this.memoryAdapter.createMemory({
            agentId: this.agentData.id,
            type: "interaction",
            content: {
              text: `Decided to create post: ${generatedPost}`,
              metadata: {
                actionType: "post",
                postLength: generatedPost.length,
                postBehavior: this.agentSettings.postBehavior,
              },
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
                  userInteractionContext: `user_${this.agentData.userId || 'unknown'}_twitter`,
                },
                actionType: "post",
                postLength: generatedPost.length,
                postBehavior: this.agentSettings.postBehavior,
              },
            },
            platformId: "twitter", // Set to agent's platform
            userId: this.agentData.userId || undefined,
            importance: 1.0, // Posts are generally important actions
            metadata: {
              // Standard metadata fields following memories.md
              platform: "twitter",
              memorySystemVersion: "1.0.0",
              schemaCompliance: "memories.md-v1",
              createdBy: "TwitterPostClient",
              
              // Temporal metadata
              creationTimestamp: Date.now(),
              creationDate: new Date().toISOString(),
              timeOfDay: new Date().getHours(),
              dayOfWeek: new Date().getDay(),
              
              // Content metadata
              postType: "original",
              actionType: "post",
              postLength: generatedPost.length,
              postContent: generatedPost,
              postBehavior: this.agentSettings.postBehavior,
              queuedAt: new Date().toISOString(),
              status: "queued",
              characterName: character.name,
              generatedAt: new Date().toISOString(),
              selectedTopic: selectedTopic,
              selectedAdjective: selectedAdjective,
              userProvidedContent: userContent?.content || null,
              decisionMade: true,
              executed: false, // Will be updated when post is executed
              thought: thought,
              retryCount: retryCount,
              finalLength: generatedPost.length,
              
              // Clustering insights
              rulesApplied: rulesApplied,
              avoidedPatterns: avoidedPatterns,
              appliedRulesCount: categorizedMemories.applicableRules.length,
              recentPostsCount: categorizedMemories.recentPosts.length,
              memoryContextSize: categorizedMemories.allMemories.length,
              constraintsCount: categorizedMemories.constraints.length,
              topicPreferencesCount: categorizedMemories.topicPreferences.length,
              styleGuidelinesCount: categorizedMemories.styleGuidelines.length,
              successfulExamplesCount: categorizedMemories.successfulExamples.length,
              
              // Context features for clustering (following memories.md specification)
              contextFeatures: {
                platform: "twitter",
                actionType: "post",
                contentType: "original_post",
                topic: selectedTopic,
                adjective: selectedAdjective,
                contentLength: generatedPost.length,
                wordCount: generatedPost.split(" ").length,
                hasHashtags: generatedPost.includes("#"),
                hasMentions: generatedPost.includes("@"),
                hasLinks: generatedPost.includes("http"),
                hasEmojis: /[\u{1F600}-\u{1F64F}]|[\u{1F300}-\u{1F5FF}]|[\u{1F680}-\u{1F6FF}]|[\u{1F1E0}-\u{1F1FF}]|[\u{2600}-\u{26FF}]|[\u{2700}-\u{27BF}]/u.test(generatedPost),
                hasQuestions: generatedPost.includes("?"),
                hasExclamations: generatedPost.includes("!"),
                timeOfDay: new Date().getHours(),
                dayOfWeek: new Date().getDay(),
                isOriginalContent: true,
                sentenceCount: generatedPost.split(/[.!?]+/).filter(s => s.trim().length > 0).length,
                readabilityScore: generatedPost.split(" ").length / Math.max(1, generatedPost.split(/[.!?]+/).filter(s => s.trim().length > 0).length),
              },
              
              // Store variations
              variations: variations.map(v => ({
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

      return {
        post: generatedPost,
        memoryId,
        variations,
        thought,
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
    categorizedMemories: {
      successfulExamples: Memory[]
      constraints: Memory[]
      topicPreferences: Memory[]
      styleGuidelines: Memory[]
      recentPosts: Memory[]
      applicableRules: any[]
      allMemories: Memory[]
    },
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

  /**
   * Multi-modal memory retrieval for enhanced content generation
   * Retrieves different types of memories and feedback to provide comprehensive context
   */
  private async retrieveMultiModalMemories(
    agentId: string,
    context: {
      platform: string
      actionType: string
      topic?: string
      adjective?: string
      userContent?: string
    },
    options: {
      limit?: number
      includeRules?: boolean
    } = {},
  ): Promise<{
    successfulExamples: Memory[]
    constraints: Memory[]
    topicPreferences: Memory[]
    styleGuidelines: Memory[]
    recentPosts: Memory[]
    applicableRules: any[]
    allMemories: Memory[]
  }> {
    try {
      const temporalService = agentManager.getTemporalLearningService()
      const baseLimit = options.limit || 15
      const searchLimit = Math.max(10, Math.floor(baseLimit / 4)) // Distribute limit across search types

      // Define search queries for different types of feedback and examples
      const searchQueries = [
        {
          type: "successful_examples",
          query: `successful ${context.platform} ${context.actionType}s${context.topic ? ` about ${context.topic}` : ""}`,
          limit: searchLimit,
        },
        {
          type: "constraints",
          query: `things to avoid in ${context.platform} ${context.actionType}s, user feedback about restrictions and limitations`,
          limit: searchLimit,
        },
        {
          type: "recent_actions",
          query: `recent ${context.platform} ${context.actionType}s, about ${context.topic}`,
          limit: searchLimit,
        },
        {
          type: "topic_preferences",
          query: `preferred topics and themes for ${context.platform} content${context.topic ? `, topics related to ${context.topic}` : ""}`,
          limit: searchLimit,
        },
        {
          type: "style_guidelines",
          query: `style preferences and formatting guidelines for ${context.platform} ${context.actionType}s`,
          limit: searchLimit,
        },
      ]

      // If user provided specific content, add a targeted search for that
      if (context.userContent) {
        searchQueries.push({
          type: "user_content_related",
          query: `feedback and examples related to: ${context.userContent}`,
          limit: searchLimit,
        })
      }

      // Execute all searches in parallel for performance
      const searchPromises = searchQueries.map(async (search) => {
        const searchContext = {
          ...context,
          query: search.query,
        }

        const result = await temporalService.getContextAwareMemories(agentId, searchContext, {
          limit: search.limit,
          includeRules: search.type === "constraints", // Get rules for constraints
        })

        return {
          type: search.type,
          memories: result.memories,
          rules: result.applicableRules,
        }
      })

      const searchResults = await Promise.all(searchPromises)

      // Categorize memories by type and content
      const categorizedMemories = await this.categorizeMemoriesByContent(searchResults)

      // Get applicable rules from clustering service
      const applicableRules = options.includeRules
        ? await temporalService.getClusteringService().getApplicableRules(agentId, context)
        : []

      // Merge all memories for deduplication
      const allMemories = Array.from(
        new Map(
          searchResults.flatMap((result) => result.memories).map((memory) => [memory.id, memory]),
        ).values(),
      )

      logger.debug(
        `Multi-modal memory retrieval completed for ${context.platform} ${context.actionType}`,
        {
          agentId,
          totalMemories: allMemories.length,
          successfulExamples: categorizedMemories.successfulExamples.length,
          constraints: categorizedMemories.constraints.length,
          topicPreferences: categorizedMemories.topicPreferences.length,
          styleGuidelines: categorizedMemories.styleGuidelines.length,
          recentPosts: categorizedMemories.recentPosts.length,
          applicableRules: applicableRules.length,
        },
      )

      return {
        ...categorizedMemories,
        applicableRules,
        allMemories,
      }
    } catch (error) {
      logger.error("Failed to retrieve multi-modal memories:", error)
      // Fallback to basic memory retrieval
      const temporalService = agentManager.getTemporalLearningService()
      const fallbackResult = await temporalService.getContextAwareMemories(
        agentId,
        context,
        options,
      )

      return {
        successfulExamples: fallbackResult.memories,
        constraints: [],
        topicPreferences: [],
        styleGuidelines: [],
        recentPosts: [],
        applicableRules: fallbackResult.applicableRules,
        allMemories: fallbackResult.memories,
      }
    }
  }

  /**
   * Categorize memories by their content type and feedback nature
   * This method analyzes memory content to determine what type of guidance it provides
   */
  private async categorizeMemoriesByContent(
    searchResults: Array<{
      type: string
      memories: Memory[]
      rules: any[]
    }>,
  ): Promise<{
    successfulExamples: Memory[]
    constraints: Memory[]
    topicPreferences: Memory[]
    styleGuidelines: Memory[]
    recentPosts: Memory[]
  }> {
    const categorized = {
      successfulExamples: [] as Memory[],
      constraints: [] as Memory[],
      topicPreferences: [] as Memory[],
      styleGuidelines: [] as Memory[],
      recentPosts: [] as Memory[],
    }

    // Process each search result
    for (const result of searchResults) {
      const nonPendingMemories = result.memories.filter(
        (memory) => memory.metadata?.status !== "queued",
      )
      const pendingMemories = result.memories.filter(
        (memory) => memory.metadata?.status === "queued" && !memory.metadata?.executed,
      )

      if (pendingMemories.length > 0) {
        categorized.recentPosts.push(...pendingMemories)
      }

      for (const memory of nonPendingMemories) {
        // Determine category based on search type and memory content
        const categories = await this.determineMemoryCategories(memory, result.type)

        // Add memory to appropriate categories (memories can belong to multiple categories)
        categories.forEach((category) => {
          if (
            category === "successful_examples" &&
            memory.metadata?.executed &&
            !categorized.successfulExamples.some((m) => m.id === memory.id)
          ) {
            categorized.successfulExamples.push(memory)
          } else if (
            category === "constraints" &&
            !categorized.constraints.some((m) => m.id === memory.id)
          ) {
            categorized.constraints.push(memory)
          } else if (
            category === "topic_preferences" &&
            !categorized.topicPreferences.some((m) => m.id === memory.id)
          ) {
            categorized.topicPreferences.push(memory)
          } else if (
            category === "style_guidelines" &&
            !categorized.styleGuidelines.some((m) => m.id === memory.id)
          ) {
            categorized.styleGuidelines.push(memory)
          }
        })
      }
    }

    return categorized
  }

  /**
   * Determine what categories a memory belongs to based on its content and feedback
   */
  private async determineMemoryCategories(memory: Memory, searchType: string): Promise<string[]> {
    const categories: string[] = []

    // If memory has feedback, analyze it
    if (memory.feedback) {
      const feedbackText = memory.feedback.reason?.toLowerCase() || ""

      // Check for constraint-type feedback
      if (this.isConstraintFeedback(feedbackText)) {
        categories.push("constraints")
      }

      // Check for topic-related feedback
      if (this.isTopicFeedback(feedbackText)) {
        categories.push("topic_preferences")
      }

      // Check for style-related feedback
      if (this.isStyleFeedback(feedbackText)) {
        categories.push("style_guidelines")
      }

      // If feedback is positive and about successful content AND it's not a rejected action
      if (
        !memory.metadata?.executed &&
        (memory.feedback.type === "helpful" ||
          (memory.feedback.score !== undefined && memory.feedback.score > 0))
      ) {
        categories.push("successful_examples")
      }
    }

    // If no feedback, categorize based on search type and memory metadata
    if (categories.length === 0) {
      switch (searchType) {
        case "successful_examples":
          // Only categorize as successful if the action was executed
          if (memory.metadata?.executed) {
            categories.push("successful_examples")
          }
          break
        case "constraints":
          categories.push("constraints")
          break
        case "topic_preferences":
          categories.push("topic_preferences")
          break
        case "style_guidelines":
          categories.push("style_guidelines")
          break
        case "user_content_related":
          // User content can belong to multiple categories, but not successful if rejected
          categories.push("topic_preferences")
          if (memory.metadata?.executed) {
            categories.push("successful_examples")
          }
          break
        default:
          break
      }
    }

    return categories
  }

  /**
   * Check if feedback contains constraint-type instructions
   */
  private isConstraintFeedback(feedbackText: string): boolean {
    const constraintKeywords = [
      "don't",
      "do not",
      "avoid",
      "never",
      "stop",
      "quit",
      "remove",
      "exclude",
      "without",
      "no more",
      "less",
      "reduce",
      "eliminate",
      "prevent",
      "restrict",
      "refrain",
      "abstain",
      "cease",
      "discontinue",
      "skip",
      "omit",
      "drop",
    ]

    return constraintKeywords.some((keyword) => feedbackText.includes(keyword))
  }

  /**
   * Check if feedback contains topic-related instructions
   */
  private isTopicFeedback(feedbackText: string): boolean {
    const topicKeywords = [
      "talk about",
      "discuss",
      "focus on",
      "mention",
      "cover",
      "address",
      "explore",
      "share about",
      "post about",
      "write about",
      "include",
      "add",
      "incorporate",
      "feature",
      "highlight",
      "emphasize",
      "concentrate on",
      "delve into",
      "touch on",
    ]

    return topicKeywords.some((keyword) => feedbackText.includes(keyword))
  }

  /**
   * Check if feedback contains style-related instructions
   */
  private isStyleFeedback(feedbackText: string): boolean {
    const styleKeywords = [
      "tone",
      "style",
      "format",
      "hashtag",
      "emoji",
      "professional",
      "casual",
      "formal",
      "informal",
      "friendly",
      "serious",
      "humorous",
      "length",
      "short",
      "long",
      "structure",
      "organization",
      "voice",
      "manner",
      "approach",
      "way",
    ]

    return styleKeywords.some((keyword) => feedbackText.includes(keyword))
  }

  /**
   * Build enhanced structured context from categorized memories
   * Creates well-organized sections for different types of guidance
   */
  private buildEnhancedStructuredContext(
    categorizedMemories: {
      successfulExamples: Memory[]
      constraints: Memory[]
      topicPreferences: Memory[]
      styleGuidelines: Memory[]
      recentPosts: Memory[]
    },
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
      hasRecentPosts: categorizedMemories.recentPosts.length > 0,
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
      const recentPosts = categorizedMemories.recentPosts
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