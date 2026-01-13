import {
  RedditCredentialsOAuth,
  actionsTable,
  and,
  db,
  desc,
  eq,
  gte,
  memoriesTable,
  onboardingTable,
  sql,
  userMediaTable,
} from "@squib/db"
import callLLM from "@squib/llm"
import logger from "@squib/logger"
import { RedditOAuthClient } from "@squib/reddit-oauth"
import { z } from "zod"
import { actionClassificationService } from "../../services/ActionClassificationService"
import { discoverArticles } from "../../services/article-discovery"
import { NotificationService } from "../../services/notification-service"
import { FullRedditAgent } from "../../types/agent"
import { getActiveDailyTopics } from "../../utils/dailyTopics"
import { AgentProxyConfig } from "../../utils/getAgentProxy"
import { getSupabase } from "../../utils/getSupabase"
import { discoverContent } from "./content-discovery"
import { buildEnhancedPostGenerationPromptV3 } from "./postGenerationPromptV3"
import { SubredditRequirementsService } from "./subreddit-requirements"
import { RedditPostDecision } from "./types"

export class RedditPostClient {
  private agentData: FullRedditAgent
  private runtime?: any
  private oauthClient: RedditOAuthClient
  private proxyConfig: AgentProxyConfig
  private isRunning: boolean = false
  private postInterval?: NodeJS.Timeout
  private credentials: RedditCredentialsOAuth
  private requirementsService: SubredditRequirementsService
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
    agentData: FullRedditAgent,
    oauthClient: RedditOAuthClient,
    runtime?: any,
    proxyConfig?: AgentProxyConfig,
  ) {
    this.agentData = agentData
    this.oauthClient = oauthClient
    this.runtime = runtime
    this.proxyConfig = proxyConfig || { enabled: false }
    this.credentials = agentData.credentials.data as RedditCredentialsOAuth
    this.requirementsService = new SubredditRequirementsService(oauthClient)
    this.notificationService = new NotificationService()
  }

  async start(): Promise<void> {
    if (this.isRunning) {
      logger.warn("Reddit post client already running", {
        agentId: this.agentData.id,
      })
      return
    }

    this.isRunning = true
    logger.info("Starting Reddit post client", {
      area: "reddit",
      event: "post_start",
      agentId: this.agentData.id,
      maxPostsPerWeek: this.agentData.settings.settings.maxPostsPerWeek,
    })

    // Initialize post rate limits from database
    await this.initializePostRateLimit()

    // Start posting schedule
    this.startPostingSchedule()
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
            eq(actionsTable.client, "reddit"),
            eq(actionsTable.type, "post"),
            gte(actionsTable.createdAt, weekStart),
            eq(actionsTable.status, "approved"),
          ),
        )

      const currentCount = weeklyPosts[0]?.count || 0

      // Initialize rate limit with actual count from database
      this.postRateLimit = {
        count: currentCount,
        limit: this.agentData.settings.settings.maxPostsPerWeek,
        resetAt: nextWeek,
      }

      logger.info("Reddit post rate limit initialized from database", {
        agentId: this.agentData.id,
        weekStart: weekStart.toISOString(),
        currentCount: `${this.postRateLimit.count}/${this.postRateLimit.limit}`,
      })
    } catch (error) {
      logger.error("Failed to initialize Reddit post rate limit:", error)
      // Initialize with zero count on error
      this.postRateLimit = {
        count: 0,
        limit: this.agentData.settings.settings.maxPostsPerWeek,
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
      logger.info("Reddit post rate limit reset for new week")
    }

    const remainingPosts = this.postRateLimit.limit - this.postRateLimit.count

    if (remainingPosts <= 0) {
      logger.warn("Weekly Reddit post limit reached", {
        agentId: this.agentData.id,
        count: this.postRateLimit.count,
        limit: this.postRateLimit.limit,
        resetAt: this.postRateLimit.resetAt.toISOString(),
      })
      return false
    }

    logger.debug("Reddit post rate limit check passed", {
      remaining: remainingPosts,
      count: this.postRateLimit.count,
      limit: this.postRateLimit.limit,
    })

    return true
  }

  async stop(): Promise<void> {
    this.isRunning = false
    if (this.postInterval) {
      clearInterval(this.postInterval)
      this.postInterval = undefined
    }

    logger.info("Reddit post client stopped", {
      area: "reddit",
      event: "post_stop",
      agentId: this.agentData.id,
    })
  }

  /**
   * Increment the post counter (called after manual approval)
   * Public method so RedditClient can call it after approving a post
   */
  incrementPostCounter(): void {
    this.postRateLimit.count++
    logger.debug("Reddit post rate limit incremented (manual approval)", {
      agentId: this.agentData.id,
      count: this.postRateLimit.count,
      limit: this.postRateLimit.limit,
    })
  }

  private startPostingSchedule(): void {
    const settings = this.agentData.settings.settings
    const postsPerWeek = settings.maxPostsPerWeek

    // Skip if posting is disabled or no posts allowed
    if (settings.postBehavior === "disabled" || postsPerWeek === 0) {
      logger.info("Reddit posting disabled or set to 0", {
        agentId: this.agentData.id,
        postBehavior: settings.postBehavior,
        postsPerWeek,
      })
      return
    }

    // Calculate interval based on posts per week
    // Distribute posts evenly throughout the week
    const postsPerDay = postsPerWeek / 7
    const hoursPerPost = 24 / Math.max(postsPerDay, 0.1) // Minimum 0.1 posts per day (about 1 post per 10 days)
    const intervalMs = Math.max(
      hoursPerPost * 60 * 60 * 1000,
      60 * 60 * 1000, // Minimum 1 hour between attempts
    )

    this.postInterval = setInterval(async () => {
      if (!this.isRunning) return

      try {
        await this.attemptPost()
      } catch (error) {
        logger.error("Error in Reddit post schedule", {
          area: "reddit",
          event: "post_schedule_error",
          agentId: this.agentData.id,
          error: error instanceof Error ? error.message : String(error),
        })
      }
    }, intervalMs)

    // Also attempt an initial post after a short delay
    setTimeout(async () => {
      try {
        await this.attemptPost()
      } catch (error) {
        logger.error("Error in initial Reddit post attempt", {
          area: "reddit",
          event: "post_initial_error",
          agentId: this.agentData.id,
          error: error instanceof Error ? error.message : String(error),
        })
      }
    }, 10000) // 10 seconds delay for initial post attempt

    logger.info("Reddit posting schedule started", {
      area: "reddit",
      event: "post_schedule_started",
      agentId: this.agentData.id,
      postsPerWeek,
      postsPerDay: postsPerDay.toFixed(2),
      hoursPerPost: hoursPerPost.toFixed(2),
      intervalMs,
      intervalHours: (intervalMs / (60 * 60 * 1000)).toFixed(2),
    })
  }

  private async attemptPost(): Promise<void> {
    const settings = this.agentData.settings.settings

    // Check if posting is disabled
    if (settings.postBehavior === "disabled") {
      logger.info("Posting disabled for Reddit agent", {
        area: "reddit",
        event: "post_disabled",
        agentId: this.agentData.id,
      })
      return
    }
    // Check weekly post limit using cached counter (more efficient)
    if (!this.canCreatePost()) {
      logger.info("Weekly post limit reached (cached check)", {
        area: "reddit",
        event: "post_weekly_limit_reached",
        agentId: this.agentData.id,
        count: this.postRateLimit.count,
        limit: this.postRateLimit.limit,
      })
      return
    }

    // Check daily post limit
    const dailyCount = await this.getDailyPostCount()
    if (dailyCount >= settings.maxPostsPerDay) {
      logger.info("Daily post limit reached", {
        area: "reddit",
        event: "post_daily_limit_reached",
        agentId: this.agentData.id,
        dailyCount,
        limit: settings.maxPostsPerDay,
      })
      return
    }

    // Generate post content
    const postDecision = await this.generatePostAutomatically()

    if (postDecision.shouldPost) {
      // Check if post needs approval
      if (settings.postBehavior === "approval") {
        await this.storePostForApproval(postDecision)
        logger.info("Post pending approval", {
          agentId: this.agentData.id,
          subreddit: postDecision.subreddit,
          title: postDecision.title,
        })
        return
      }

      // Auto mode - execute immediately
      await this.executePost(postDecision)
    }
  }

  private async getDailyPostCount(): Promise<number> {
    const now = new Date()
    const dayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000)

    // Query database for actual approved post count in the last day
    const result = await db
      .select({
        count: sql<number>`count(*)::int`,
      })
      .from(actionsTable)
      .where(
        and(
          eq(actionsTable.agentId, this.agentData.id),
          eq(actionsTable.client, "reddit"),
          eq(actionsTable.type, "post"),
          gte(actionsTable.createdAt, dayAgo),
          eq(actionsTable.status, "approved"),
        ),
      )

    const count = result[0]?.count || 0

    logger.info("Daily post count from database", {
      area: "reddit",
      event: "post_daily_count",
      agentId: this.agentData.id,
      count,
      limit: this.agentData.settings.settings.maxPostsPerDay,
    })

    return count
  }

  /**
   * Use AI to select the best subreddit based on post content
   */
  private async selectBestSubreddit(context: string, targetSubreddits: string[]): Promise<string> {
    try {
      const prompt = `You are helping select the most appropriate subreddit for a post.

Post content: ${context}

Available subreddits: ${targetSubreddits.map((s) => `r/${s}`).join(", ")}

Analyze the post content and select the single most appropriate subreddit from the list. Consider:
- Topic relevance
- Community culture and norms
- Content type and format
- Engagement potential

Return ONLY the subreddit name (without r/ prefix) as a single word.`

      const response = (await callLLM(prompt, {
        provider: "anthropic",
        modelSize: "small",
        maxTokens: 50,
        temperature: 0.3,
        apiKey: process.env.ANTHROPIC_API_KEY || "",
        zodSchema: z.object({
          subreddit: z.string(),
        }),
        tracking: {
          agentId: this.agentData.id,
          userId: this.agentData.userId || undefined,
          tags: ["sigma-engine", "channel:reddit", "operation:subreddit-selection"],
        },
      })) as { subreddit: string } | null

      if (!response || !response.subreddit) {
        logger.warn("AI subreddit selection failed, falling back to random", {
          agentId: this.agentData.id,
        })
        return targetSubreddits[Math.floor(Math.random() * targetSubreddits.length)]
      }

      // Validate the AI selected a valid subreddit
      const selectedSubreddit = response.subreddit.replace(/^r\//, "")
      if (targetSubreddits.includes(selectedSubreddit)) {
        logger.info("AI selected subreddit", {
          agentId: this.agentData.id,
          selected: selectedSubreddit,
          context: context.substring(0, 100),
        })
        return selectedSubreddit
      } else {
        logger.warn("AI selected invalid subreddit, falling back to random", {
          agentId: this.agentData.id,
          selected: selectedSubreddit,
          available: targetSubreddits,
        })
        return targetSubreddits[Math.floor(Math.random() * targetSubreddits.length)]
      }
    } catch (error) {
      logger.error("Error in AI subreddit selection, falling back to random", {
        agentId: this.agentData.id,
        error: error instanceof Error ? error.message : String(error),
      })
      return targetSubreddits[Math.floor(Math.random() * targetSubreddits.length)]
    }
  }

  /**
   * Analyze a subreddit to determine its primary industry/sector focus
   * Uses AI to understand what the subreddit is about
   */
  private async analyzeSubredditIndustry(subreddit: string): Promise<string> {
    try {
      const prompt = `Analyze the subreddit r/${subreddit} and determine its primary industry, sector, or topic focus.

Examples:
- r/technology → "Technology and Software"
- r/fitness → "Health and Fitness"
- r/entrepreneurs → "Business and Entrepreneurship"
- r/marketing → "Marketing and Advertising"
- r/investing → "Finance and Investment"
- r/gamedev → "Game Development"
- r/cooking → "Culinary Arts and Food"

For r/${subreddit}, what is the primary industry, sector, or topic focus?

Provide a concise 2-4 word description of the subreddit's focus area.`

      const response = (await callLLM(prompt, {
        provider: "anthropic",
        modelSize: "small",
        maxTokens: 30,
        temperature: 0.2,
        apiKey: process.env.ANTHROPIC_API_KEY || "",
        zodSchema: z.object({
          industry: z.string(),
        }),
        tracking: {
          agentId: this.agentData.id,
          userId: this.agentData.userId || undefined,
          tags: ["sigma-engine", "channel:reddit", "operation:subreddit-analysis"],
        },
      })) as { industry: string } | null

      const industry = response?.industry || "General Interest"

      logger.info("Analyzed subreddit industry", {
        agentId: this.agentData.id,
        subreddit,
        detectedIndustry: industry,
      })

      return industry
    } catch (error) {
      logger.error("Failed to analyze subreddit industry", {
        agentId: this.agentData.id,
        subreddit,
        error: error instanceof Error ? error.message : String(error),
      })
      return "General Interest"
    }
  }

  /**
   * Get enhanced persona context by combining character data with onboarding data
   * Extracts industry/background from multiple sources for better personalization
   */
  private async getEnhancedPersonaContext(subreddit: string): Promise<{
    bio: string
    knowledge: string[]
    topics: string[]
    industry: string
    background: string
    subredditIndustry: string
  }> {
    const character = this.agentData.character
    const bioText = Array.isArray(character.bio) ? character.bio.join(" ") : character.bio

    // Fetch onboarding data for industry/background
    let onboardingIndustry = ""
    let onboardingBackground = ""

    try {
      const onboarding = await db.query.onboardingTable.findFirst({
        where: eq(onboardingTable.agentId, this.agentData.id),
      })

      if (onboarding) {
        onboardingIndustry = onboarding.industry || ""
        onboardingBackground = onboarding.background || ""

        logger.debug("Fetched onboarding data for persona context", {
          agentId: this.agentData.id,
          hasIndustry: !!onboardingIndustry,
          hasBackground: !!onboardingBackground,
        })
      }
    } catch (error) {
      logger.warn("Failed to fetch onboarding data for persona context", {
        agentId: this.agentData.id,
        error: error instanceof Error ? error.message : String(error),
      })
    }

    // Extract industry hints from character knowledge if onboarding industry is missing
    let derivedIndustry = onboardingIndustry
    if (!derivedIndustry && character.knowledge && character.knowledge.length > 0) {
      // Use the first few knowledge items as industry indicators
      derivedIndustry = character.knowledge.slice(0, 3).join(", ")
    }

    // Analyze the subreddit's industry/sector
    const subredditIndustry = await this.analyzeSubredditIndustry(subreddit)

    return {
      bio: bioText,
      knowledge: character.knowledge || [],
      topics: character.topics || [],
      industry: derivedIndustry || "Technology", // Fallback to tech if nothing found
      background: onboardingBackground || bioText, // Use bio as fallback for background
      subredditIndustry,
    }
  }

  /**
   * Fetch recent relevant links from external sources (for link-required subreddits)
   * Uses multi-source content discovery with AI personalization
   */
  private async fetchRecentRelevantLinks(
    subreddit: string,
    postTitle: string,
  ): Promise<Array<{ url: string; title: string; summary: string; score: number }>> {
    try {
      // Get enhanced persona context with industry, background, and subreddit analysis
      const persona = await this.getEnhancedPersonaContext(subreddit)

      logger.info("Using enhanced persona context for link discovery", {
        agentId: this.agentData.id,
        subreddit,
        agentIndustry: persona.industry,
        subredditIndustry: persona.subredditIndustry,
        hasBackground: !!persona.background,
        knowledgeAreas: persona.knowledge.length,
      })

      // Get used links from cache to filter them out
      const usedLinks = await this.getUsedLinks()

      // Use the new multi-source content discovery service with enhanced context
      const sources = await discoverContent(
        persona,
        subreddit,
        this.agentData.id,
        this.agentData.userId ?? undefined,
        5, // Request 5 most relevant links
        usedLinks, // Pass used links to filter them out
      )

      if (sources.length === 0) {
        logger.warn("No content sources found from discovery service", {
          agentId: this.agentData.id,
          subreddit,
        })
        return []
      }

      // Map to expected format
      const suggestedLinks = sources.map((source) => ({
        url: source.url,
        title: source.title,
        summary: source.summary,
        score: source.score,
        domain: source.domain,
      }))

      logger.info("Fetched personalized content from multi-source discovery", {
        agentId: this.agentData.id,
        subreddit,
        count: suggestedLinks.length,
        sources: suggestedLinks.map((l) => l.domain).join(", "),
      })

      return suggestedLinks
    } catch (error) {
      logger.error("Failed to fetch suggested links", {
        agentId: this.agentData.id,
        subreddit,
        error: error instanceof Error ? error.message : String(error),
      })
      return []
    }
  }

  /**
   * Fetch article metadata from URL
   */
  private async fetchArticleMetadata(
    url: string,
  ): Promise<{ title: string; description?: string } | null> {
    try {
      const response = await fetch(url, {
        signal: AbortSignal.timeout(5000),
      })

      if (!response.ok) {
        return null
      }

      const html = await response.text()

      // Extract title from HTML
      const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i)
      let title = titleMatch?.[1]?.replace(/\s+/g, " ").trim() || ""

      // Try to extract meta description for context
      const descMatch = html.match(
        /<meta\s+(?:name|property)=["'](?:description|og:description)["']\s+content=["']([^"']+)["']/i,
      )
      const description = descMatch?.[1]?.replace(/\s+/g, " ").trim()

      if (!title) {
        return null
      }

      return { title, description }
    } catch (error) {
      logger.debug("Failed to fetch article metadata", {
        agentId: this.agentData.id,
        url,
        error: error instanceof Error ? error.message : String(error),
      })
      return null
    }
  }

  /**
   * Generate a personable, conversational Reddit title for a link post
   * Creates titles like "Found this interesting..." but with variety
   */
  private async generatePersonableLinkTitle(
    articleTitle: string,
    articleUrl: string,
    subreddit: string,
  ): Promise<string> {
    try {
      // Try to fetch actual article metadata for better context
      const metadata = await this.fetchArticleMetadata(articleUrl)
      let cleanTitle = metadata?.title || articleTitle

      // Clean up article title
      cleanTitle = cleanTitle.trim()
      cleanTitle = cleanTitle.replace(/\s*[-|]\s*([A-Z][a-zA-Z\s]+)$/g, "")
      cleanTitle = cleanTitle.replace(/^(Article|Post|Blog):\s*/i, "")
      cleanTitle = cleanTitle.replace(/\s+/g, " ").trim()

      const prompt = `Create a casual, personable Reddit post title for r/${subreddit}.

Article title: "${cleanTitle}"

Requirements:
- Keep it conversational and natural (like you're sharing with friends)
- Don't use overused phrases repeatedly
- Slightly reference what the article is about
- Keep it concise (under 100 characters is ideal)
- Don't be clickbaity or use excessive punctuation
- Sound authentic, not formulaic
- NO dashes, colons, or semicolons in the title

Examples of good casual styles (vary the approach):
"This breakdown of X really clicked for me"
"Interesting take on Y"  
"Never thought about Z this way"
"Good read on X"
"This article on Y is worth checking out"
"Just came across this piece on X"
"Solid perspective on Y"

Generate ONE natural, conversational title that delves slightly into the article topic. Return ONLY the title.`

      const response = (await callLLM(prompt, {
        provider: "anthropic",
        modelSize: "small",
        maxTokens: 60,
        temperature: 0.8, // Higher temperature for variety
        apiKey: process.env.ANTHROPIC_API_KEY || "",
        zodSchema: z.object({
          title: z.string().min(10).max(200),
        }),
        tracking: {
          agentId: this.agentData.id,
          userId: this.agentData.userId || undefined,
          tags: ["sigma-engine", "channel:reddit", "operation:link-title-generation"],
        },
      })) as { title: string } | null

      if (!response?.title) {
        logger.warn("Failed to generate personable title, using cleaned article title", {
          agentId: this.agentData.id,
          articleTitle,
        })
        return cleanTitle.substring(0, 250)
      }

      const generatedTitle = response.title.trim()

      logger.info("Generated personable link title", {
        agentId: this.agentData.id,
        subreddit,
        originalTitle: articleTitle,
        generatedTitle,
      })

      return generatedTitle
    } catch (error) {
      logger.error("Failed to generate personable link title", {
        agentId: this.agentData.id,
        error: error instanceof Error ? error.message : String(error),
      })

      // Fallback to cleaned article title
      let cleanTitle = articleTitle.trim()
      cleanTitle = cleanTitle.replace(/\s*[-|]\s*([A-Z][a-zA-Z\s]+)$/g, "")
      cleanTitle = cleanTitle.replace(/^(Article|Post|Blog):\s*/i, "")
      return cleanTitle.substring(0, 250)
    }
  }

  /**
   * Track a link as used to prevent reposting
   */
  private async markLinkAsUsed(url: string): Promise<void> {
    if (!this.runtime?.setCache) return

    try {
      const cacheKey = `used_links_${this.agentData.id}`
      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // 7 days

      // Get existing used links
      const existingLinks = await this.getUsedLinks()

      // Add new link (keep max 100 links in cache)
      const updatedLinks = [url, ...existingLinks].slice(0, 100)

      await this.runtime.setCache(cacheKey, JSON.stringify(updatedLinks), expiresAt)

      logger.debug("Marked link as used", {
        agentId: this.agentData.id,
        url,
        totalUsedLinks: updatedLinks.length,
      })
    } catch (error) {
      logger.warn("Failed to mark link as used", {
        agentId: this.agentData.id,
        url,
        error: error instanceof Error ? error.message : String(error),
      })
    }
  }

  /**
   * Get list of used links from cache
   */
  private async getUsedLinks(): Promise<string[]> {
    if (!this.runtime?.getCache) return []

    try {
      const cacheKey = `used_links_${this.agentData.id}`
      const cached = await this.runtime.getCache(cacheKey)

      if (!cached) return []

      const links = typeof cached === "string" ? JSON.parse(cached) : cached
      return Array.isArray(links) ? links : []
    } catch (error) {
      logger.warn("Failed to get used links", {
        agentId: this.agentData.id,
        error: error instanceof Error ? error.message : String(error),
      })
      return []
    }
  }

  /**
   * Generate a manual post from user context (used for one-off posts from UI)
   */
  async generatePost(
    context?: string,
    imageIds?: string[],
    analyzeImages?: boolean,
    userSelectedSubreddit?: string,
    ephemeralContext?: string,
  ): Promise<any> {
    const character = this.agentData.character
    const settings = this.agentData.settings.settings
    const targetSubreddits = settings.targetSubreddits

    // Determine ephemeral context: use persisted from database if not provided
    // Check for persisted ephemeral context in database
    if (character.ephemeralContext) {
      const expiresAt = new Date(character.ephemeralContext.expiresAt)
      const now = new Date()

      if (expiresAt > now) {
        ephemeralContext = character.ephemeralContext.text
        logger.info("[RedditPostClient] Using persisted ephemeral context", {
          characterId: character.id,
          expiresAt: character.ephemeralContext.expiresAt,
        })
      } else {
        logger.info("[RedditPostClient] Persisted ephemeral context expired", {
          characterId: character.id,
        })
      }
    }

    // If no context provided, use the private generatePost method
    if (!context) {
      return this.generatePostAutomatically()
    }

    // Determine subreddit to use
    let subreddit: string
    if (userSelectedSubreddit && userSelectedSubreddit !== "auto") {
      // User selected a specific subreddit
      subreddit = userSelectedSubreddit
    } else if (userSelectedSubreddit === "auto") {
      // AI auto-select based on content
      subreddit = await this.selectBestSubreddit(context, targetSubreddits)
    } else {
      // No selection provided, pick a random one (backward compatibility)
      subreddit = targetSubreddits[Math.floor(Math.random() * targetSubreddits.length)]
    }

    // Check for active tone preset to influence post generation
    const { TonePresetManager } = await import("../../services/TonePresetManager")
    const tonePresetManager = new TonePresetManager()
    const activePreset = await tonePresetManager.getActivePreset(this.agentData.id)

    // Determine tone distribution for prompt
    let toneDistributionForPrompt: any = null

    if (activePreset) {
      // Use tone preset for manual post
      const platformOverride = activePreset.platformOverrides?.reddit
      toneDistributionForPrompt = platformOverride || activePreset.toneDistribution

      logger.info(` Using active tone preset for Reddit manual post: "${activePreset.name}"`, {
        presetId: activePreset.id,
        primaryTone: activePreset.primaryTone,
        secondaryTone: activePreset.secondaryTone,
        platform: platformOverride ? "reddit-override" : "base",
      })
    }

    // Fetch recent posts for deduplication (any status - we don't want similar content even if rejected)
    const recentActions = await db.query.actionsTable.findMany({
      where: and(
        eq(actionsTable.agentId, this.agentData.id),
        eq(actionsTable.client, "reddit"),
        eq(actionsTable.type, "post"),
      ),
      orderBy: [desc(actionsTable.createdAt)],
      limit: 10,
    })
    const recentPosts = recentActions
      .map((action) => {
        const data = action.data as { content?: string; title?: string }
        return data?.content || data?.title
      })
      .filter((text): text is string => !!text)

    logger.info(`[RedditPostClient] Fetched ${recentPosts.length} recent posts for deduplication`)

    // Build V3 prompt with user content
    const prompt = await buildEnhancedPostGenerationPromptV3({
      character,
      selectedTopic: null,
      selectedAdjective: null,
      useAllTopicsAndAdjectives: true,
      agentData: this.agentData,
      userContent: context,
      ephemeralContext,
      subreddit,
      minLength: 100,
      maxLength: 300,
      toneDistribution: toneDistributionForPrompt,
      activePresetName: activePreset?.name,
      recentPosts,
    })

    // Add simplified output instruction for manual posts
    const fullPrompt = `${prompt}

Return ONLY valid JSON (no markdown):
{
  "title": "engaging title",
  "content": "post text",
  "postType": "text",
  "subreddit": "${subreddit}"
}

Rules:
- Title: No dashes, colons, or semicolons. Natural and casual.
- Content: 100-300 characters, casual Reddit style
- Write like a human community member
- Use the provided context as the basis for the post`

    const response = (await callLLM(fullPrompt, {
      provider: "anthropic",
      modelSize: "medium",
      maxTokens: 500,
      temperature: 0.8,
      apiKey: process.env.ANTHROPIC_API_KEY || "",
      zodSchema: z.object({
        title: z.string(),
        content: z.string(),
        postType: z.enum(["text", "link"]),
        subreddit: z.string(),
      }),
      tracking: {
        agentId: this.agentData.id,
        userId: this.agentData.userId || undefined,
        tags: ["sigma-engine", "channel:reddit", "operation:compose", "manual-post", "v3"],
      },
    })) as { title: string; content: string; postType: "text" | "link"; subreddit: string } | null

    if (!response) {
      throw new Error("Failed to generate post: LLM returned null response")
    }

    return {
      type: "post",
      client: "reddit",
      title: response.title,
      content: response.content,
      postType: response.postType,
      subreddit: response.subreddit,
    }
  }

  private async generatePostAutomatically(): Promise<RedditPostDecision> {
    const character = this.agentData.character
    const settings = this.agentData.settings.settings
    const targetSubreddits = settings.targetSubreddits

    let articleMetadata:
      | { url: string; title: string; publishedAt?: string; domain?: string; summary?: string }
      | undefined
    let articleContext: string | undefined
    let shouldUseArticle = false

    if (
      settings.articleDiscoveryEnabled &&
      settings.articleDiscoverySearchTerms &&
      settings.articleDiscoverySearchTerms.length > 0
    ) {
      const onlyMode = settings.articleDiscoveryOnlyMode || false
      const ratio = settings.articleDiscoveryRatio ?? 0.2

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
            searchTerms: settings.articleDiscoverySearchTerms,
            onlyMode,
          })

          const articles = await discoverArticles(settings.articleDiscoverySearchTerms, {
            searchTerms: settings.articleDiscoverySearchTerms,
            minHoursAgo: settings.articleDiscoveryMinHours || 2,
            maxHoursAgo: settings.articleDiscoveryMaxHours || 24,
            limit: 1,
          })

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
              return {
                shouldPost: false,
                subreddit: targetSubreddits[0] || "",
                title: "",
                postType: "text",
                reason: "No articles found in only mode",
                confidence: 0,
              }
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
            return {
              shouldPost: false,
              subreddit: targetSubreddits[0] || "",
              title: "",
              postType: "text",
              reason: "Article discovery failed in only mode",
              confidence: 0,
            }
          }
          shouldUseArticle = false
        }
      }
    }

    // Pick a random subreddit from targets
    const subreddit = targetSubreddits[Math.floor(Math.random() * targetSubreddits.length)]

    // Get subreddit requirements using the service
    const requirements = await this.requirementsService.getRequirements(subreddit)
    const requirementsText = this.requirementsService.formatForAI(requirements)

    logger.info("Generating post with subreddit requirements", {
      agentId: this.agentData.id,
      subreddit,
      allowsSelfPosts: requirements.allowsSelfPosts,
      allowsLinkPosts: requirements.allowsLinkPosts,
      flairRequired: requirements.flairRequired,
      source: requirements.source,
    })

    // Check for daily topics (these override normal topic selection)
    const dailyTopics = getActiveDailyTopics(character.dailyTopics as any)

    // Extract daily engagement rules from character
    let dailyEngagementRules: Array<{ topic: string; guideline: string }> | null = null
    if (character.dailyEngagementRules && Array.isArray(character.dailyEngagementRules)) {
      dailyEngagementRules = character.dailyEngagementRules as Array<{
        topic: string
        guideline: string
      }>
      logger.info(`✅ REDDIT POST - Found ${dailyEngagementRules.length} engagement rules`)
      logger.info(
        `📋 REDDIT POST - Engagement rules topics: ${dailyEngagementRules.map((r) => r.topic).join(", ")}`,
      )
    } else {
      logger.info(`❌ REDDIT POST - No engagement rules found in character data`)
    }

    // Check for active tone preset to influence post generation
    const { TonePresetManager } = await import("../../services/TonePresetManager")
    const tonePresetManager = new TonePresetManager()
    const activePreset = await tonePresetManager.getActivePreset(this.agentData.id)

    // Select topic and adjective for context
    let selectedTopic: string | undefined
    let selectedAdjective: string | undefined

    // Determine tone distribution for prompt
    let toneDistributionForPrompt: any = null

    if (activePreset) {
      // Use tone preset to influence selection
      const platformOverride = activePreset.platformOverrides?.reddit
      toneDistributionForPrompt = platformOverride || activePreset.toneDistribution

      logger.info(
        `🎨 Using active tone preset for Reddit post generation: "${activePreset.name}"`,
        {
          presetId: activePreset.id,
          primaryTone: activePreset.primaryTone,
          secondaryTone: activePreset.secondaryTone,
          platform: platformOverride ? "reddit-override" : "base",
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

      // Select topic normally
      selectedTopic =
        character.topics && character.topics.length > 0
          ? character.topics[Math.floor(Math.random() * character.topics.length)]
          : undefined

      // Use primary tone as the adjective to influence post style
      selectedAdjective = activePreset.primaryTone
    } else {
      // No preset: use current random selection (backward compatible)
      logger.info(`🎲 No active tone preset, using random topic/adjective selection`)
      selectedTopic =
        character.topics && character.topics.length > 0
          ? character.topics[Math.floor(Math.random() * character.topics.length)]
          : undefined
      selectedAdjective =
        character.adjectives && character.adjectives.length > 0
          ? character.adjectives[Math.floor(Math.random() * character.adjectives.length)]
          : undefined
    }

    // Fetch recent posts for deduplication (any status - we don't want similar content even if rejected)
    const recentActionsAuto = await db.query.actionsTable.findMany({
      where: and(
        eq(actionsTable.agentId, this.agentData.id),
        eq(actionsTable.client, "reddit"),
        eq(actionsTable.type, "post"),
      ),
      orderBy: [desc(actionsTable.createdAt)],
      limit: 10,
    })
    const recentPostsAuto = recentActionsAuto
      .map((action) => {
        const data = action.data as { content?: string; title?: string }
        return data?.content || data?.title
      })
      .filter((text): text is string => !!text)

    logger.info(
      `[RedditPostClient] Fetched ${recentPostsAuto.length} recent posts for deduplication`,
    )

    // Build V3 prompt using the modular system (V3 handles daily topics shuffling)
    const prompt = await buildEnhancedPostGenerationPromptV3({
      character,
      selectedTopic: selectedTopic || null,
      selectedAdjective: selectedAdjective || null,
      useAllTopicsAndAdjectives: false,
      agentData: this.agentData,
      subreddit,
      minLength: 100,
      maxLength: 300,
      dailyTopics,
      dailyEngagementRules,
      toneDistribution: toneDistributionForPrompt,
      activePresetName: activePreset?.name,
      userContent: articleContext || undefined,
      recentPosts: recentPostsAuto,
    })

    // Append subreddit requirements to the V3 prompt
    const fullPrompt = `${prompt}

<subreddit_requirements>
${requirementsText}

⚠️ CRITICAL: You MUST follow the subreddit requirements above. Pay special attention to:
- Allowed post types (text/link/image/video)
- Flair requirements (if required, note it in your response)
- Title and body length restrictions
- Community rules and guidelines
</subreddit_requirements>

Post Format:
- ALWAYS prefer postType: "text" with meaningful content
- Include URLs in the content body when referencing external resources
- Only use postType: "link" if sharing a resource with no additional commentary
- Most Reddit posts should have substantive text content, not just links

Output: title and content; if referencing an external resource, include url. Also return the chosenTopic you focused on.`

    const responseSchema = z.object({
      shouldPost: z.boolean(),
      subreddit: z.string(),
      title: z.string(),
      content: z.string().optional(),
      url: z.string().optional(),
      postType: z.enum(["text", "link"]),
      reason: z.string(),
      confidence: z.number().min(0).max(1),
      styleArchetype: z.string().optional(),
      postShape: z.string().optional(),
      chosenTopic: z.string().optional(),
    })

    try {
      const response = await callLLM<z.infer<typeof responseSchema>>(fullPrompt, {
        apiKey: process.env.ANTHROPIC_API_KEY!,
        maxTokens: 1000,
        zodSchema: responseSchema,
        tracking: {
          agentId: this.agentData.id,
          userId: this.agentData.userId ?? undefined,
          flowType: "agent-workflow",
          tags: ["sigma-engine", "channel:reddit", "operation:compose", "v3"],
        },
      })

      if (!response) {
        return {
          shouldPost: false,
          subreddit,
          title: "",
          postType: "text",
          reason: "Failed to generate post",
          confidence: 0,
        }
      }

      // If this is a link post, generate a more personable title
      let finalTitle = response.title
      if (response.postType === "link" && response.url) {
        try {
          // Extract article title from the URL or use the current title
          const articleTitle = response.title

          logger.info("Generating personable title for link post", {
            agentId: this.agentData.id,
            subreddit: response.subreddit,
            originalTitle: articleTitle,
            url: response.url,
          })

          const personableTitle = await this.generatePersonableLinkTitle(
            articleTitle,
            response.url,
            response.subreddit,
          )

          finalTitle = personableTitle

          // Mark link as used
          await this.markLinkAsUsed(response.url)

          logger.info("Generated personable title for link post", {
            agentId: this.agentData.id,
            originalTitle: response.title,
            personableTitle: finalTitle,
          })
        } catch (error) {
          logger.warn("Failed to generate personable title, using original", {
            agentId: this.agentData.id,
            error: error instanceof Error ? error.message : String(error),
          })
          // Keep original title if generation fails
        }
      }

      // Note: Style tracking moved to V3 memory system
      // No need for manual cache updates as V3 handles memory consolidation

      return {
        ...response,
        title: finalTitle,
        articleMetadata,
      }
    } catch (error) {
      logger.error("Failed to generate Reddit post", {
        area: "reddit",
        event: "post_generate_failed",
        agentId: this.agentData.id,
        subreddit,
        error: error instanceof Error ? error.message : String(error),
      })

      return {
        shouldPost: false,
        subreddit,
        title: "",
        postType: "text",
        reason: "Error generating post",
        confidence: 0,
      }
    }
  }

  private async executePost(decision: RedditPostDecision): Promise<void> {
    try {
      const result = await this.prepareAndCreatePost({
        subreddit: decision.subreddit,
        title: decision.title,
        content: decision.content,
        url: decision.url,
      })

      // Normalize Reddit API response
      const errors: any[] = result?.json?.errors || result?.errors || []
      const dataRoot = result?.json?.data || result?.data || {}
      const postName: string | undefined = dataRoot?.name || dataRoot?.id
      const postUrl: string | undefined = dataRoot?.url || result?.url

      if (Array.isArray(errors) && errors.length > 0) {
        // Persist failed action with exact Reddit error payload
        await db.insert(actionsTable).values({
          agentId: this.agentData.id,
          client: "reddit" as const,
          type: "post",
          status: "failed",
          data: {
            client: "reddit",
            type: "post",
            subreddit: decision.subreddit,
            title: decision.title,
            content: decision.content || undefined,
            url: decision.url || undefined,
            postType: decision.postType,
          },
          createdAt: new Date(),
        })

        logger.error("Reddit post failed", {
          area: "reddit",
          event: "post_failed",
          agentId: this.agentData.id,
          subreddit: decision.subreddit,
          title: decision.title,
          errors,
        })
        return
      }

      logger.info("Created Reddit post", {
        area: "reddit",
        event: "post_created",
        agentId: this.agentData.id,
        subreddit: decision.subreddit,
        title: decision.title,
        postType: decision.postType,
        postId: postName,
        url: postUrl,
      })

      let articleMetadata:
        | { url: string; title: string; publishedAt?: string; domain?: string; summary?: string }
        | undefined = decision.articleMetadata

      if (!articleMetadata && decision.url) {
        try {
          const sources = await discoverContent(
            await this.getEnhancedPersonaContext(decision.subreddit),
            decision.subreddit,
            this.agentData.id,
            this.agentData.userId ?? undefined,
            1,
            [],
          )
          const matchingSource = sources.find((s) => s.url === decision.url)
          if (matchingSource) {
            articleMetadata = {
              url: matchingSource.url,
              title: matchingSource.title,
              publishedAt: matchingSource.publishedAt,
              domain: matchingSource.domain,
              summary: matchingSource.summary,
            }
          } else {
            const metadata = await this.fetchArticleMetadata(decision.url)
            if (metadata) {
              articleMetadata = {
                url: decision.url,
                title: metadata.title,
                domain: new URL(decision.url).hostname.replace("www.", ""),
                summary: metadata.description,
              }
            }
          }
        } catch (error) {
          logger.debug("Failed to extract article metadata", {
            agentId: this.agentData.id,
            url: decision.url,
            error: error instanceof Error ? error.message : String(error),
          })
        }
      }

      // Store in actions table for tracking (approved)
      await db.insert(actionsTable).values({
        agentId: this.agentData.id,
        client: "reddit" as const,
        type: "post",
        status: "approved",
        data: {
          client: "reddit",
          type: "post",
          subreddit: decision.subreddit,
          title: decision.title,
          content: decision.content || undefined,
          url: decision.url || undefined,
          postType: decision.postType,
          articleMetadata,
        },
        createdAt: new Date(),
      })

      // Increment the post rate limit counter
      this.postRateLimit.count++
      logger.debug("Reddit post rate limit updated", {
        count: this.postRateLimit.count,
        limit: this.postRateLimit.limit,
      })
    } catch (error) {
      logger.error("Failed to create Reddit post", {
        area: "reddit",
        event: "post_execute_failed",
        agentId: this.agentData.id,
        subreddit: decision.subreddit,
        error: error instanceof Error ? error.message : String(error),
      })
      throw error
    }
  }

  /**
   * Fetch image data from Supabase storage
   */
  private async fetchImageFromSupabase(
    imageId: string,
  ): Promise<{ bytes: Uint8Array; mimeType: string } | null> {
    try {
      // Fetch image metadata from database
      const image = await db.query.userMediaTable.findFirst({
        where: eq(userMediaTable.id, imageId),
      })

      if (!image) {
        logger.warn("Image not found in database", {
          agentId: this.agentData.id,
          imageId,
        })
        return null
      }

      logger.info("Fetching image from Supabase storage", {
        agentId: this.agentData.id,
        imageId,
        path: image.path,
        mimeType: image.mimeType,
      })

      // Download image from Supabase storage
      const supabase = getSupabase()
      const { data, error } = await supabase.storage.from("user-media").download(image.path)

      if (error || !data) {
        logger.error("Failed to download image from Supabase", {
          agentId: this.agentData.id,
          imageId,
          path: image.path,
          error: error?.message,
        })
        return null
      }

      // Convert blob to Uint8Array
      const arrayBuffer = await data.arrayBuffer()
      const bytes = new Uint8Array(arrayBuffer)

      logger.info("Successfully fetched image from Supabase", {
        agentId: this.agentData.id,
        imageId,
        sizeBytes: bytes.length,
        mimeType: image.mimeType || "image/jpeg",
      })

      return {
        bytes,
        mimeType: image.mimeType || "image/jpeg",
      }
    } catch (error) {
      logger.error("Error fetching image from Supabase", {
        agentId: this.agentData.id,
        imageId,
        error: error instanceof Error ? error.message : String(error),
      })
      return null
    }
  }

  /**
   * Get public URL for image (fallback method if direct upload fails)
   */
  private async getImagePublicUrl(imageId: string): Promise<string | null> {
    try {
      const image = await db.query.userMediaTable.findFirst({
        where: eq(userMediaTable.id, imageId),
      })

      if (!image) {
        return null
      }

      const supabase = getSupabase()
      const { data } = await supabase.storage.from("user-media").createSignedUrl(image.path, 86400) // 24 hours

      return data?.signedUrl || null
    } catch (error) {
      logger.error("Failed to get image public URL", {
        agentId: this.agentData.id,
        imageId,
        error: error instanceof Error ? error.message : String(error),
      })
      return null
    }
  }

  async createPost(
    subreddit: string,
    title: string,
    text?: string,
    url?: string,
    flair?: { flairId?: string; flairText?: string },
    imageIds?: string[],
  ): Promise<any> {
    // Images are not supported: always submit as text/link post
    return await this.oauthClient.submitPost(subreddit, title, text, url, flair)
  }

  /**
   * Public wrapper to prepare content and submit a Reddit post.
   */
  async createPostWithRefinement(params: {
    subreddit: string
    title: string
    content?: string
    url?: string
    flairId?: string
    flairText?: string
    imageIds?: string[]
  }): Promise<any> {
    return this.prepareAndCreatePost(params)
  }

  /**
   * Prepare content (polish, humanize) and select flair before posting.
   * Includes limited retry to satisfy common subreddit validations.
   */
  private async prepareAndCreatePost(params: {
    subreddit: string
    title: string
    content?: string
    url?: string
    flairId?: string
    flairText?: string
    imageIds?: string[]
  }): Promise<any> {
    const { subreddit } = params

    // Get comprehensive subreddit requirements
    const requirements = await this.requirementsService.getRequirements(subreddit)

    logger.info("Preparing post with requirements", {
      agentId: this.agentData.id,
      subreddit,
      allowsSelfPosts: requirements.allowsSelfPosts,
      allowsLinkPosts: requirements.allowsLinkPosts,
      flairRequired: requirements.flairRequired,
      hasUrl: !!params.url,
      hasContent: !!params.content,
    })

    const requiresFlair = requirements.flairRequired
    const allowsSelf = requirements.allowsSelfPosts
    const allowsBody = !requirements.bodyTextRestricted

    // Only use link-only posts if subreddit explicitly disallows text/self posts AND we have a URL
    // Otherwise, prefer text posts with content (URL can be in the body)
    if ((!allowsSelf || !allowsBody) && params.url && !params.content) {
      // No content to share, post as link only
      return this.createPost(
        subreddit,
        params.title,
        undefined,
        params.url,
        { flairId: params.flairId, flairText: params.flairText },
        params.imageIds,
      )
    }

    // Automatically fetch and select flair ONLY if required by subreddit
    let flairChoice: { flairId?: string; flairText?: string } | undefined

    // Priority 1: Use explicit flair from params if provided
    if (params.flairId || params.flairText) {
      flairChoice = { flairId: params.flairId, flairText: params.flairText }
    }
    // Priority 2: Auto-fetch flair ONLY if required and not provided
    else if (requiresFlair) {
      try {
        const flairResult = await this.oauthClient.getFlairOptions(subreddit)
        const flairs = flairResult.flairs
        const firstUsable = Array.isArray(flairs)
          ? flairs.find((f: any) => !f?.mod_only && (f?.id || f?.text))
          : undefined
        if (firstUsable) {
          flairChoice = { flairId: firstUsable.id, flairText: firstUsable.text }
          logger.info("Auto-selected required flair", {
            agentId: this.agentData.id,
            subreddit,
            flairId: firstUsable.id,
            flairText: firstUsable.text,
            source: flairResult.source,
          })
        }
      } catch (e) {
        const errorMsg = e instanceof Error ? e.message : String(e)
        logger.warn("Failed to fetch required flair", {
          agentId: this.agentData.id,
          subreddit,
          error: errorMsg,
        })

        // If we know flair is required but can't fetch options, fail immediately with clear message
        if (errorMsg === "FLAIR_FETCH_FORBIDDEN") {
          throw new Error(
            `r/${subreddit} requires post flair, but your Reddit account doesn't have permission to view available flairs. This may require mod approval or higher karma. Please contact the subreddit moderators or post manually.`,
          )
        }
      }
    }
    // Priority 3: Don't add flair if not required

    // Humanize and polish content to avoid AI flags (use strong humanization from the start)
    const { refinedTitle, refinedContent } = await this.refinePostContent(
      subreddit,
      params.title,
      params.content,
      true, // Always use aggressive humanization for Reddit
    )

    // Resolve content: Reddit action data may store { content: { type, text } }
    const initialText =
      typeof params.content === "string"
        ? params.content
        : (params as any).content?.text || params.content

    // First attempt
    let result = await this.createPost(
      subreddit,
      refinedTitle,
      refinedContent ?? initialText,
      params.url,
      flairChoice,
      params.imageIds,
    )

    // Check for common validation errors and retry once with adjustments
    const getErrors = (r: any) => r?.json?.errors || r?.errors || []
    const errors: any[] = getErrors(result)
    if (Array.isArray(errors) && errors.length > 0) {
      const codes = errors.map((e: any) => e?.[0])

      // Handle fatal errors that cannot be retried
      // USER_REQUIRED - Missing authentication
      if (codes.includes("USER_REQUIRED")) {
        throw new Error(
          `Authentication required to post to r/${subreddit}. Please reconnect your Reddit account.`,
        )
      }

      // BAD_SR_NAME - Subreddit doesn't exist
      if (codes.includes("BAD_SR_NAME")) {
        throw new Error(`r/${subreddit} does not exist. Please check the subreddit name.`)
      }

      // SUBREDDIT_NO_POSTING - Posting disabled in subreddit
      if (codes.includes("SUBREDDIT_NO_POSTING")) {
        throw new Error(
          `Posting is disabled in r/${subreddit}. This may be a private or restricted subreddit.`,
        )
      }

      // SUBREDDIT_NOTALLOWED - User banned or restricted
      if (codes.includes("SUBREDDIT_NOTALLOWED")) {
        throw new Error(
          `You are not allowed to post in r/${subreddit}. You may be banned, or the subreddit is restricted to approved posters.`,
        )
      }

      // RATELIMIT - Hit Reddit's rate limit
      if (codes.includes("RATELIMIT")) {
        const ratelimitError = errors.find((e: any) => e?.[0] === "RATELIMIT")
        const message = ratelimitError?.[1] || "You are posting too frequently"
        throw new Error(
          `Reddit rate limit: ${message}. Please wait a few minutes before posting again.`,
        )
      }

      // POST_TOO_LONG - Content exceeds Reddit's limits
      if (codes.includes("POST_TOO_LONG")) {
        throw new Error(
          `Post content is too long for r/${subreddit}. Please shorten your post and try again.`,
        )
      }

      // DOMAIN_BLACKLISTED - Link domain not allowed
      if (codes.includes("DOMAIN_BLACKLISTED")) {
        const domainError = errors.find((e: any) => e?.[0] === "DOMAIN_BLACKLISTED")
        const domain = domainError?.[1] || "this domain"
        throw new Error(
          `r/${subreddit} does not allow links from ${domain}. Try posting as text or using a different source.`,
        )
      }

      // TOO_OLD - Trying to comment on archived post
      if (codes.includes("TOO_OLD")) {
        throw new Error(`This post is archived and can no longer receive comments.`)
      }

      // THREAD_LOCKED - Post is locked
      if (codes.includes("THREAD_LOCKED")) {
        throw new Error(`This post is locked by moderators and cannot receive new comments.`)
      }

      // If flair required but we don't have one selected, throw structured error for UI to handle
      if (codes.includes("SUBMIT_VALIDATION_FLAIR_REQUIRED") && !flairChoice) {
        logger.error("Flair required but not selected", {
          agentId: this.agentData.id,
          subreddit,
          suggestion: "User needs to manually select flair",
        })

        // Try to fetch available flairs for the error message/UI
        let availableFlairs: any[] = []
        try {
          const flairResult = await this.oauthClient.getFlairOptions(subreddit)
          availableFlairs = flairResult.flairs
        } catch (e) {
          logger.warn("Could not fetch flairs for error handling", {
            agentId: this.agentData.id,
            subreddit,
            error: e instanceof Error ? e.message : String(e),
          })
        }

        // Throw structured error with metadata
        const error: any = new Error(`FLAIR_REQUIRED`)
        error.code = "FLAIR_REQUIRED"
        error.subreddit = subreddit
        error.availableFlairs = availableFlairs
        error.userMessage =
          availableFlairs.length > 0
            ? `r/${subreddit} requires post flair. Please select one and retry.`
            : `r/${subreddit} requires post flair, but we couldn't fetch available options. Your Reddit account may need higher karma or mod approval for this subreddit.`
        throw error
      }

      // If subreddit disallows self/body, convert to link if URL available
      const bodyNotAllowed = codes.includes("SUBMIT_VALIDATION_BODY_NOT_ALLOWED")
      // If title requires a phrase, extract quoted phrase and append if missing
      let adjustedTitle = refinedTitle
      const titleReq = errors.find((e: any) => e?.[0] === "SUBMIT_VALIDATION_TITLE_REQUIREMENT")
      if (titleReq && typeof titleReq?.[1] === "string") {
        const m = titleReq[1].match(/requires \"([^\"]+)\"/i)
        const requiredPhrase = m?.[1]
        if (requiredPhrase && !refinedTitle.toLowerCase().includes(requiredPhrase.toLowerCase())) {
          adjustedTitle = `${refinedTitle} — ${requiredPhrase}`.slice(0, 290)
        }
      }

      // If guidance failed even with strong humanization, try EXTREME casualization
      const needsMoreHuman = codes.includes("POST_GUIDANCE_VALIDATION_FAILED")
      let adjustedContent = refinedContent
      if (needsMoreHuman) {
        logger.error(
          "Reddit AI detection triggered DESPITE aggressive humanization - cannot bypass",
          {
            agentId: this.agentData.id,
            subreddit,
            originalTitle: adjustedTitle,
            suggestion:
              "This subreddit has very strict AI detection. Consider manual posting or different subreddit.",
          },
        )
        // At this point, we've already used strong humanization - Reddit's AI detection is too strict
        // Return the error to the user rather than retry indefinitely
        throw new Error(
          `Reddit AI detection: This subreddit (r/${subreddit}) has strict AI content policies that our humanization cannot bypass. Try a different subreddit or manual posting.`,
        )
      }

      // Handle subs that disallow self posts/body
      const noSelfs = codes.includes("NO_SELFS")
      if (noSelfs || bodyNotAllowed) {
        if (params.url) {
          // Convert to link post if we have a URL
          result = await this.createPost(
            subreddit,
            adjustedTitle,
            undefined,
            params.url,
            flairChoice,
            params.imageIds,
          )
          return result
        } else {
          // No URL provided - check if agent is in auto mode
          const settings = this.agentData.settings.settings
          const isAutoMode = settings.postBehavior === "auto"

          logger.info("Link post required, fetching suggested links", {
            agentId: this.agentData.id,
            subreddit,
            isAutoMode,
          })

          const suggestedLinks = await this.fetchRecentRelevantLinks(subreddit, adjustedTitle)

          if (isAutoMode && suggestedLinks.length > 0) {
            // Auto mode: select a random link and retry automatically
            const randomLink = suggestedLinks[Math.floor(Math.random() * suggestedLinks.length)]

            logger.info("Auto mode: selecting random link and retrying", {
              agentId: this.agentData.id,
              subreddit,
              selectedUrl: randomLink.url,
              articleTitle: randomLink.title,
            })

            // Get article metadata from discovery source
            const sources = await discoverContent(
              await this.getEnhancedPersonaContext(subreddit),
              subreddit,
              this.agentData.id,
              this.agentData.userId ?? undefined,
              5,
              [],
            )
            const matchingSource = sources.find((s) => s.url === randomLink.url)

            // Generate personable title for the link post
            const personableTitle = await this.generatePersonableLinkTitle(
              randomLink.title,
              randomLink.url,
              subreddit,
            )

            // Mark link as used
            await this.markLinkAsUsed(randomLink.url)

            // Retry with the generated link post
            result = await this.createPost(
              subreddit,
              personableTitle,
              undefined, // No content for link posts
              randomLink.url,
              flairChoice,
            )

            if (result && matchingSource) {
              try {
                const latestAction = await db.query.actionsTable.findFirst({
                  where: and(
                    eq(actionsTable.agentId, this.agentData.id),
                    eq(actionsTable.client, "reddit"),
                    eq(actionsTable.type, "post"),
                  ),
                  orderBy: (actionsTable, { desc }) => [desc(actionsTable.createdAt)],
                })

                if (latestAction) {
                  const actionData = latestAction.data as any
                  if (actionData.url === randomLink.url) {
                    actionData.articleMetadata = {
                      url: matchingSource.url,
                      title: matchingSource.title,
                      publishedAt: matchingSource.publishedAt,
                      domain: matchingSource.domain,
                      summary: matchingSource.summary,
                    }
                    await db
                      .update(actionsTable)
                      .set({ data: actionData })
                      .where(eq(actionsTable.id, latestAction.id))
                  }
                }
              } catch (error) {
                logger.debug("Failed to update action with article metadata", {
                  agentId: this.agentData.id,
                  error: error instanceof Error ? error.message : String(error),
                })
              }
            }

            logger.info("Auto-retry succeeded with link post", {
              agentId: this.agentData.id,
              subreddit,
              title: personableTitle,
              url: randomLink.url,
            })

            return result
          } else {
            // Approval mode or no links available: throw error for user action
            logger.error("Link post required but needs user input", {
              agentId: this.agentData.id,
              subreddit,
              isAutoMode,
              suggestedLinksCount: suggestedLinks.length,
            })

            const error: any = new Error(`LINK_REQUIRED`)
            error.code = "LINK_REQUIRED"
            error.subreddit = subreddit
            error.userMessage = `r/${subreddit} only allows link posts. Please add a URL and retry.`
            error.suggestedLinks = suggestedLinks
            throw error
          }
        }
      }

      // Retry once with adjusted title/content
      result = await this.createPost(
        subreddit,
        adjustedTitle,
        adjustedContent ?? initialText,
        params.url,
        flairChoice,
      )
    }

    return result
  }

  /**
   * Lightly sanitize output to avoid Reddit flair/AI flags and style violations.
   */
  private sanitizeHumanText(input: string, isTitle?: boolean): string {
    try {
      let out = input
      // Replace em dash/en dash with space
      out = out.replace(/[\u2014\u2013]/g, " ")
      // Remove asterisks
      out = out.replace(/\*/g, "")
      // Replace semicolons with periods to keep flow
      out = out.replace(/;/g, ".")
      // Remove simple hashtags (not touching URLs)
      out = out.replace(/(^|\s)#[A-Za-z0-9_\-]+/g, " ")
      // Remove common emoji ranges
      out = out.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, "")
      // Collapse extra whitespace
      out = out.replace(/\s{2,}/g, " ").trim()
      if (isTitle) {
        // Keep titles tight and without trailing punctuation clutter
        out = out.replace(/[\s.!?]+$/g, "").slice(0, 300)
      }
      return out
    } catch {
      return input
    }
  }

  private async refinePostContent(
    subreddit: string,
    title: string,
    content?: string,
    stronger?: boolean,
  ): Promise<{ refinedTitle: string; refinedContent?: string }> {
    const schema = z.object({
      title: z.string().min(1).max(300),
      content: z.string().max(40000).optional(),
    })

    const baseGuidelines = `
<CRITICAL_RULES>
You are a human, you must never speak like an AI.
Your responses must be between 200-300 characters max.
You will never invite the user to engage - you just write out your thoughts.
Talk human, bit casual.

HUMAN WRITING ESSENTIALS:
- Use contractions naturally (you're, it's, I've, that's, don't, won't)
- Vary sentence lengths - mix short and longer ones organically
- Use "I" sparingly but authentically when it feels natural
- Show perspective without lecturing ("I noticed," "honestly," "pretty sure")
- Don't be perfectly polished - slight redundancy or casual asides are fine
- Balance confidence with curiosity ("Not sure if this is obvious, but...")
- Add subtle emotion where appropriate ("surprised," "honestly," "kinda")
- Use parentheses for side thoughts occasionally (keeps it conversational)
- Mirror Reddit's natural tone - casual community member, not outsider or marketer

STRICT NEVER DO LIST:
- Em dashes, hyphens, semicolons, asterisks, colons (use commas or periods only)
- First-person narrative starts like "Just streamed," "In my journey from X to Y"
- Cliché phrases: "pro tip," "game-changing," "here's the thing," "let's talk about," "let's explore," "dive into," "at the end of the day," "bottom line"
- Corporate/AI language: "significant implications," "optimize," "leverage," "streamline," "unlock," "boost," "key takeaway," "it's important to note"
- Perfect symmetrical paragraphs that feel machine-generated
- Big grammar words, excessive proper punctuation, emojis, bullet lists, hashtags
- Asking for opinions directly ("What do you think?" "Agree?" "Anyone else?")
- Inviting engagement explicitly
- Sounding like a scientific essay, business presentation, or marketing copy

WRITE LIKE:
- Real human posting on Reddit casually
- Texting a friend about something interesting
- Natural conversational flow with personality
- Small imperfections make it more authentic
- Simple everyday words and short sentences
- Start with bold, succinct statements (not first-person narratives)
- Think casual Reddit comment, not polished article
</CRITICAL_RULES>
`
    const extra = stronger
      ? `
CRITICAL OVERRIDE: Reddit has flagged this as AI-generated content. 
You MUST rewrite this to sound like an actual human typed it casually from their phone.
- Add natural imperfections and slightly informal phrasing
- Use conversational fillers sparingly ("kinda," "honestly," "tbh")
- Sound real, not perfect or polished
- Avoid ANY formal, structured, or corporate language completely
- Think extremely casual but still coherent and valuable
- No buzzwords, no jargon, no AI tells whatsoever
- Make it feel like genuine human-to-human communication
`
      : `Natural casual tone. Sound like a real person sharing genuine thoughts.`

    const prompt = `Subreddit: r/${subreddit}
Refine the following Reddit post to comply with community norms and sound fully human.

<original_title>
${title}
</original_title>

<original_content>
${content || ""}
</original_content>

<guidelines>
${baseGuidelines}
${extra}
</guidelines>

Respond with JSON only.`

    try {
      const resp = await callLLM<z.infer<typeof schema>>(prompt, {
        apiKey: process.env.ANTHROPIC_API_KEY!,
        provider: "anthropic",
        zodSchema: schema,
        maxTokens: 1000,
        tracking: {
          agentId: this.agentData.id,
          userId: this.agentData.userId ?? undefined,
          flowType: "agent-workflow",
          tags: ["sigma-engine", "channel:reddit", "operation:refine"],
        },
        temperature: stronger ? 0.8 : 0.3, // Higher temperature for aggressive humanization
        modelSize: "small",
      })
      if (resp && resp.title) {
        const cleanTitle = this.sanitizeHumanText(resp.title.trim(), true)
        const cleanContent = resp.content ? this.sanitizeHumanText(resp.content.trim()) : undefined
        return { refinedTitle: cleanTitle, refinedContent: cleanContent }
      }
      const fallbackTitle = this.sanitizeHumanText(title, true)
      const fallbackContent = content ? this.sanitizeHumanText(content) : content
      return { refinedTitle: fallbackTitle, refinedContent: fallbackContent }
    } catch (e) {
      // Fallback to original (lightly sanitized)
      const fallbackTitle = this.sanitizeHumanText(title, true)
      const fallbackContent = content ? this.sanitizeHumanText(content) : content
      return { refinedTitle: fallbackTitle, refinedContent: fallbackContent }
    }
  }

  private async storePostForApproval(decision: RedditPostDecision): Promise<void> {
    try {
      const inserted = await db
        .insert(actionsTable)
        .values({
          agentId: this.agentData.id,
          client: "reddit" as const,
          type: "post",
          status: "pending",
          data: {
            client: "reddit",
            type: "post",
            subreddit: decision.subreddit,
            title: decision.title,
            content: decision.content || undefined,
            url: decision.url || undefined,
            postType: decision.postType,
            articleMetadata: decision.articleMetadata,
          },
          createdAt: new Date(),
        })
        .returning()

      await actionClassificationService.classifyAndStore({
        actionId: inserted[0].id,
        agentId: inserted[0].agentId,
        client: inserted[0].client,
        type: inserted[0].type,
        data: inserted[0].data,
      })

      const actionId = inserted[0]?.id
      if (this.runtime && actionId) {
        // Create a memory record for pending post and cache mapping for approval feedback
        const memoryContent = {
          text: `Pending Reddit post to r/${decision.subreddit}: ${decision.title}`,
          source: "reddit",
          metadata: {
            type: "reddit_pending_post",
            subreddit: decision.subreddit,
            title: decision.title,
            content: decision.content || "",
            url: decision.url || "",
            timestamp: new Date().toISOString(),
          },
        }

        const mem = await db
          .insert(memoriesTable)
          .values({
            agentId: this.agentData.id,
            action: "post",
            platform: "reddit",
            content: JSON.stringify(memoryContent),
            embedding: null,
            createdAt: new Date(),
          })
          .returning({ id: memoriesTable.id })

        const memoryId = mem[0]?.id
        if (memoryId) {
          await this.runtime.setCache(
            `action_memory_${actionId}`,
            memoryId,
            new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
          )
        }
      }

      if (this.notificationService.isEnabled()) {
        await this.notificationService.notifyActionCreated(inserted[0], this.agentData.id)
      }
    } catch (error) {
      logger.error("Failed to store post for approval", {
        agentId: this.agentData.id,
        subreddit: decision.subreddit,
        error: error instanceof Error ? error.message : String(error),
      })
    }
  }
}
