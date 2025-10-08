import logger from "@squib/logger"
import { FullRedditAgent } from "../../types/agent"
import { AgentProxyConfig } from "../../utils/getAgentProxy"
import { RedditOAuthClient } from "@squib/reddit-oauth"
import { RedditCredentialsOAuth, actionsTable, db, eq, and, gte, sql, memoriesTable, onboardingTable, userMediaTable, InferSelectModel } from "@squib/db"
import { RedditPostDecision } from "./types"
import callLLM from "@squib/llm"
import { z } from "zod"
import { discoverContent } from "./content-discovery"
import { SubredditRequirementsService } from "./subreddit-requirements"
import { getSupabase } from "../../utils/getSupabase"

export class RedditPostClient {
  private agentData: FullRedditAgent
  private runtime?: any
  private oauthClient: RedditOAuthClient
  private proxyConfig: AgentProxyConfig
  private isRunning: boolean = false
  private postInterval?: NodeJS.Timeout
  private credentials: RedditCredentialsOAuth
  private requirementsService: SubredditRequirementsService

  constructor(
    agentData: FullRedditAgent,
    oauthClient: RedditOAuthClient,
    runtime?: any,
    proxyConfig?: AgentProxyConfig
  ) {
    this.agentData = agentData
    this.oauthClient = oauthClient
    this.runtime = runtime
    this.proxyConfig = proxyConfig || { enabled: false }
    this.credentials = agentData.credentials.data as RedditCredentialsOAuth
    this.requirementsService = new SubredditRequirementsService(oauthClient)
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
      area: 'reddit',
      event: 'post_start',
      agentId: this.agentData.id,
      maxPostsPerWeek: this.agentData.settings.settings.maxPostsPerWeek,
    })

    // Start posting schedule
    this.startPostingSchedule()
  }

  async stop(): Promise<void> {
    this.isRunning = false
    if (this.postInterval) {
      clearInterval(this.postInterval)
      this.postInterval = undefined
    }

    logger.info("Reddit post client stopped", {
      area: 'reddit',
      event: 'post_stop',
      agentId: this.agentData.id,
    })
  }

  private startPostingSchedule(): void {
    const settings = this.agentData.settings.settings
    const postsPerWeek = settings.maxPostsPerWeek
    
    // Skip if posting is disabled or no posts allowed
    if (settings.postBehavior === 'disabled' || postsPerWeek === 0) {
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
      60 * 60 * 1000 // Minimum 1 hour between attempts
    )

    this.postInterval = setInterval(async () => {
      if (!this.isRunning) return

      try {
        await this.attemptPost()
      } catch (error) {
        logger.error("Error in Reddit post schedule", {
          area: 'reddit',
          event: 'post_schedule_error',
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
          area: 'reddit',
          event: 'post_initial_error',
          agentId: this.agentData.id,
          error: error instanceof Error ? error.message : String(error),
        })
      }
    }, 10000) // 10 seconds delay for initial post attempt

    logger.info("Reddit posting schedule started", {
      area: 'reddit',
      event: 'post_schedule_started',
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
    if (settings.postBehavior === 'disabled') {
      logger.info("Posting disabled for Reddit agent", {
        area: 'reddit',
        event: 'post_disabled',
        agentId: this.agentData.id,
      })
      return
    }
    
    // Check daily post limit
    const dailyCount = await this.getDailyPostCount()
    if (dailyCount >= settings.maxPostsPerDay) {
      logger.info("Daily post limit reached", {
        area: 'reddit',
        event: 'post_daily_limit_reached',
        agentId: this.agentData.id,
        dailyCount,
        limit: settings.maxPostsPerDay,
      })
      return
    }
    
    // Check weekly post limit
    const weeklyCount = await this.getWeeklyPostCount()
    if (weeklyCount >= settings.maxPostsPerWeek) {
      logger.info("Weekly post limit reached", {
        area: 'reddit',
        event: 'post_weekly_limit_reached',
        agentId: this.agentData.id,
        weeklyCount,
        limit: settings.maxPostsPerWeek,
      })
      return
    }

    // Generate post content
    const postDecision = await this.generatePostAutomatically()
    
    if (postDecision.shouldPost) {
      // Check if post needs approval
      if (settings.postBehavior === 'approval') {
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
    
    // Query database for actual post count in the last day
    const result = await db
      .select({
        count: sql<number>`count(*)::int`
      })
      .from(actionsTable)
      .where(
        and(
          eq(actionsTable.agentId, this.agentData.id),
          eq(actionsTable.client, 'reddit'),
          eq(actionsTable.type, 'post'),
          gte(actionsTable.createdAt, dayAgo)
        )
      )
    
    const count = result[0]?.count || 0
    
    logger.info("Daily post count from database", {
      area: 'reddit',
      event: 'post_daily_count',
      agentId: this.agentData.id,
      count,
      limit: this.agentData.settings.settings.maxPostsPerDay
    })
    
    return count
  }

  private async getWeeklyPostCount(): Promise<number> {
    const now = new Date()
    const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
    
    // Query database for actual post count in the last week
    const result = await db
      .select({
        count: sql<number>`count(*)::int`
      })
      .from(actionsTable)
      .where(
        and(
          eq(actionsTable.agentId, this.agentData.id),
          eq(actionsTable.client, 'reddit'),
          eq(actionsTable.type, 'post'),
          gte(actionsTable.createdAt, weekAgo)
        )
      )
    
    const count = result[0]?.count || 0
    
    logger.info("Weekly post count from database", {
      area: 'reddit',
      event: 'post_weekly_count',
      agentId: this.agentData.id,
      count,
      limit: this.agentData.settings.settings.maxPostsPerWeek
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

Available subreddits: ${targetSubreddits.map(s => `r/${s}`).join(", ")}

Analyze the post content and select the single most appropriate subreddit from the list. Consider:
- Topic relevance
- Community culture and norms
- Content type and format
- Engagement potential

Return ONLY the subreddit name (without r/ prefix) as a single word.`

      const response = await callLLM(prompt, {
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
      }) as { subreddit: string } | null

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

      const response = await callLLM(prompt, {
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
      }) as { industry: string } | null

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
  private async fetchRecentRelevantLinks(subreddit: string, postTitle: string): Promise<Array<{ url: string; title: string; summary: string; score: number }>> {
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
        usedLinks // Pass used links to filter them out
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
  private async fetchArticleMetadata(url: string): Promise<{ title: string; description?: string } | null> {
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
      let title = titleMatch?.[1]?.replace(/\s+/g, ' ').trim() || ''
      
      // Try to extract meta description for context
      const descMatch = html.match(/<meta\s+(?:name|property)=["'](?:description|og:description)["']\s+content=["']([^"']+)["']/i)
      const description = descMatch?.[1]?.replace(/\s+/g, ' ').trim()
      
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
  private async generatePersonableLinkTitle(articleTitle: string, articleUrl: string, subreddit: string): Promise<string> {
    try {
      // Try to fetch actual article metadata for better context
      const metadata = await this.fetchArticleMetadata(articleUrl)
      let cleanTitle = metadata?.title || articleTitle
      
      // Clean up article title
      cleanTitle = cleanTitle.trim()
      cleanTitle = cleanTitle.replace(/\s*[-|]\s*([A-Z][a-zA-Z\s]+)$/g, '')
      cleanTitle = cleanTitle.replace(/^(Article|Post|Blog):\s*/i, '')
      cleanTitle = cleanTitle.replace(/\s+/g, ' ').trim()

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

      const response = await callLLM(prompt, {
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
      }) as { title: string } | null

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
      cleanTitle = cleanTitle.replace(/\s*[-|]\s*([A-Z][a-zA-Z\s]+)$/g, '')
      cleanTitle = cleanTitle.replace(/^(Article|Post|Blog):\s*/i, '')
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
      
      const links = typeof cached === 'string' ? JSON.parse(cached) : cached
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
  async generatePost(context?: string, imageIds?: string[], analyzeImages?: boolean, userSelectedSubreddit?: string): Promise<any> {
    const character = this.agentData.character
    const settings = this.agentData.settings.settings
    const targetSubreddits = settings.targetSubreddits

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

    // Generate post from context
    const bioText = Array.isArray(character.bio) ? character.bio.join(" ") : character.bio
    const loreText = character.lore?.join(" ") || ""
    const knowledgeText = character.knowledge?.join(", ") || ""
    
    // Filter out LinkedIn-specific mentions from system text for Reddit
    let systemText = character.system || ""
    if (systemText) {
      systemText = systemText
        .replace(/Your primary platform is LinkedIn/gi, 'You post on Reddit')
        .replace(/When engaging on LinkedIn/gi, 'When posting on Reddit')
        .replace(/LinkedIn/g, 'Reddit')
        .replace(/professional\s+brand/gi, 'authentic voice')
        .replace(/Use proper professional language without hashtags or emojis/gi, 'Use casual Reddit style without hashtags or emojis')
    }

    const characterContext = `
${systemText ? `System: ${systemText}` : ''}
Bio: ${bioText}
${loreText ? `Background: ${loreText}` : ''}
${knowledgeText ? `Knowledge: ${knowledgeText}` : ''}
`.trim()

    const prompt = `You are creating a Reddit post based on this context: ${context}

${characterContext}

Create a Reddit post for r/${subreddit}. Return ONLY valid JSON (no markdown):
{
  "title": "engaging title without dashes or colons",
  "content": "casual 200-300 character post text",
  "postType": "text",
  "subreddit": "${subreddit}"
}

Rules:
- Title: No dashes, colons, or semicolons. Natural and casual.
- Content: 200-300 characters, casual Reddit style, no hashtags/emojis
- Write like a human community member
- Use the provided context as the basis for the post
${imageIds && imageIds.length > 0 ? '- Images will be attached separately' : ''}`

    const response = await callLLM(prompt, {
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
        tags: ["sigma-engine", "channel:reddit", "operation:compose", "manual-post"],
      },
    }) as { title: string; content: string; postType: "text" | "link"; subreddit: string } | null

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
      ...(imageIds && imageIds.length > 0 ? { imageIds } : {}),
    }
  }

  private async generatePostAutomatically(): Promise<RedditPostDecision> {
    const character = this.agentData.character
    const settings = this.agentData.settings.settings
    const targetSubreddits = settings.targetSubreddits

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

    // Build comprehensive character context using ALL available fields
    const bioText = Array.isArray(character.bio) ? character.bio.join(" ") : character.bio
    const loreText = character.lore?.join(" ") || ""
    const knowledgeText = character.knowledge?.join(", ") || ""
    const adjectivesText = character.adjectives?.join(", ") || ""
    const styleAll = character.style?.all?.join(", ") || ""
    const stylePost = character.style?.post?.join(", ") || ""
    
    // Filter out LinkedIn/platform-specific mentions from system text for Reddit
    let systemText = character.system || ""
    if (systemText) {
      // Remove LinkedIn-specific references and replace with Reddit context
      systemText = systemText
        .replace(/Your primary platform is LinkedIn/gi, 'You post on Reddit')
        .replace(/When engaging on LinkedIn/gi, 'When posting on Reddit')
        .replace(/LinkedIn/g, 'Reddit')
        .replace(/professional\s+brand/gi, 'authentic voice')
        .replace(/Use proper professional language without hashtags or emojis/gi, 'Use casual Reddit style without hashtags or emojis')
    }
    
    // Build structured character context
    const characterContext = `
${systemText ? `System: ${systemText}` : ''}

Bio: ${bioText}

${loreText ? `Background/Lore: ${loreText}` : ''}

${adjectivesText ? `Personality traits: ${adjectivesText}` : ''}

${knowledgeText ? `Knowledge areas: ${knowledgeText}` : ''}

${styleAll || stylePost ? `Writing style: ${stylePost || styleAll}` : ''}
`.trim()

    // Minimal style planning without hardcoded lists: instruct the model to derive style and shape
    const variationSeed = Math.floor(Math.random() * 1000000).toString()
    // Read last used style and recent topics from cache to avoid repetition
    let lastStyle: { styleArchetype?: string; postShape?: string } | undefined
    let recentTopics: string[] = []
    try {
      const last = await this.runtime?.getCache?.(`reddit_last_style_${this.agentData.id}`)
      if (last) {
        lastStyle = typeof last === 'string' ? JSON.parse(last) : last
      }
      const rt = await this.runtime?.getCache?.(`reddit_recent_topics_${this.agentData.id}`)
      if (rt) {
        recentTopics = Array.isArray(rt) ? rt : JSON.parse(rt)
      }
    } catch {}
    const prompt = `
<CRITICAL_RULES>
You are a human, you must never speak like an AI.
Your responses must be between 200-300 characters max.
You will never invite the user to engage - you just write out your thoughts.
Talk human, bit casual.

HUMAN WRITING RULES:
- Use contractions naturally (you're, it's, I've, that's, don't)
- Vary sentence lengths - mix short punchy lines with longer ones
- Add occasional one-line sentences for emphasis
- Use "I" sparingly but authentically ("I noticed," "I've seen," "What worked for me")
- Show perspective without being preachy or authoritative
- Don't be perfectly polished - slight redundancy or casual asides are fine
- Balance confidence with curiosity ("Not sure if this is obvious, but...")
- Add subtle emotion where natural ("surprised how much," "pretty neat," "honestly")
- Use parentheses for side thoughts occasionally (like this)
- Mirror the subreddit's natural tone - read like a community member, not an outsider

NEVER DO:
- Em dashes, hyphens in titles, semicolons, asterisks, colons
- First-person narrative starts like "Just streamed," "In my journey from X to Y"
- Phrases like "pro tip," "game-changing," "here's the thing," "let's talk about"
- Ask for opinions directly ("What do you think?" "Agree?" "Anyone else?")
- Perfect symmetrical paragraphs that feel machine-generated
- Corporate/marketing language ("significant implications," "optimize your workflow," "leverage")
- Big grammar words, proper punctuations, emojis, or bullet lists
- Inviting engagement explicitly
- Sounding like a scientific essay or business presentation
</CRITICAL_RULES>

You are ${character.name}. Here is your complete persona:

${characterContext}

TASK: Create a post for r/${subreddit} that fits this character and subreddit norms.

Your expertise areas: ${character.topics.join(', ')}

${requirementsText}

⚠️ CRITICAL: You MUST follow the subreddit requirements above. Pay special attention to:
- Allowed post types (text/link/image/video)
- Flair requirements (if required, note it in your response)
- Title and body length restrictions
- Community rules and guidelines

Avoid repetition:
- Last used style: ${lastStyle?.styleArchetype || 'none'} / ${lastStyle?.postShape || 'none'}
- Recent topics: ${recentTopics.join(', ') || 'none'}

STAY ON BRAND:
- Use ONLY information from the persona above (bio, lore, knowledge, personality traits, writing style)
- Match the personality traits and writing style specified
- DO NOT invent backstories, personal details, anecdotes, or experiences not in the persona
- DO NOT add fabricated details unless explicitly stated in the persona
- Stay general and focus on the expertise areas, not fake personal history
- If the persona lacks specific details, keep the post conceptual and topic-focused
- Start with a bold, succinct statement - not first-person narrative
- Follow the writing style guidelines if provided

Style Guidance:
- Infer styleArchetype from personality traits (mentor, analyst, enthusiast, skeptic, etc.)
- Choose postShape suited to subreddit (question, insight, discussion, link-share, etc.)
- Use variationSeed=${variationSeed} to vary structure
- Vary length and sentence rhythm naturally - avoid formulaic patterns

Constraints:
- Be relevant to r/${subreddit}
- Provide value (insights, questions, or resources)
- Match the character's voice, personality, and style EXACTLY as described
- Encourage constructive discussion through authentic content, not explicit prompts
- Follow Reddit conventions and community norms

Post Format:
- ALWAYS prefer postType: "text" with meaningful content
- Include URLs in the content body when referencing external resources
- Only use postType: "link" if sharing a resource with no additional commentary
- Most Reddit posts should have substantive text content, not just links

Output: title and content; if referencing an external resource, include url. Also return the chosenTopic you focused on.
`

    const responseSchema = z.object({
      shouldPost: z.boolean(),
      subreddit: z.string(),
      title: z.string(),
      content: z.string().optional(),
      url: z.string().optional(),
      postType: z.enum(['text', 'link']),
      reason: z.string(),
      confidence: z.number().min(0).max(1),
      styleArchetype: z.string().optional(),
      postShape: z.string().optional(),
      chosenTopic: z.string().optional(),
    })

    try {
      const response = await callLLM<z.infer<typeof responseSchema>>(prompt, {
        apiKey: process.env.ANTHROPIC_API_KEY!,
        maxTokens: 1000,
        zodSchema: responseSchema,
        tracking: {
          agentId: this.agentData.id,
          userId: this.agentData.userId ?? undefined,
          flowType: "agent-workflow",
          tags: ["sigma-engine", "channel:reddit", "operation:compose"],
        },
      })

      if (!response) {
        return {
          shouldPost: false,
          subreddit,
          title: '',
          postType: 'text',
          reason: 'Failed to generate post',
          confidence: 0,
        }
      }

      // If this is a link post, generate a more personable title
      let finalTitle = response.title
      if (response.postType === 'link' && response.url) {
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
            response.subreddit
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

      // Update caches to reduce repetition in future generations
      try {
        const nextStyle = {
          styleArchetype: (response as any).styleArchetype,
          postShape: (response as any).postShape,
        }
        if (this.runtime?.setCache) {
          await this.runtime.setCache(
            `reddit_last_style_${this.agentData.id}`,
            JSON.stringify(nextStyle),
            new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
          )
          const topic = (response as any).chosenTopic
          if (topic) {
            const updated = [topic, ...recentTopics.filter((t) => t !== topic)].slice(0, 3)
            await this.runtime.setCache(
              `reddit_recent_topics_${this.agentData.id}`,
              JSON.stringify(updated),
              new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
            )
          }
        }
      } catch {}

      return {
        ...response,
        title: finalTitle,
      }
    } catch (error) {
      logger.error("Failed to generate Reddit post", {
        area: 'reddit',
        event: 'post_generate_failed',
        agentId: this.agentData.id,
        subreddit,
        error: error instanceof Error ? error.message : String(error),
      })

      return {
        shouldPost: false,
        subreddit,
        title: '',
        postType: 'text',
        reason: 'Error generating post',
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
          client: 'reddit' as const,
          type: 'post',
          status: 'failed',
          data: {
            client: 'reddit',
            type: 'post',
            subreddit: decision.subreddit,
            title: decision.title,
            content: decision.content || undefined,
            url: decision.url || undefined,
            postType: decision.postType,
          },
          createdAt: new Date(),
        })

        logger.error("Reddit post failed", {
          area: 'reddit',
          event: 'post_failed',
          agentId: this.agentData.id,
          subreddit: decision.subreddit,
          title: decision.title,
          errors,
        })
        return
      }

      logger.info("Created Reddit post", {
        area: 'reddit',
        event: 'post_created',
        agentId: this.agentData.id,
        subreddit: decision.subreddit,
        title: decision.title,
        postType: decision.postType,
        postId: postName,
        url: postUrl,
      })

      // Store in actions table for tracking (approved)
      await db.insert(actionsTable).values({
        agentId: this.agentData.id,
        client: 'reddit' as const,
        type: 'post',
        status: 'approved',
        data: {
          client: 'reddit',
          type: 'post',
          subreddit: decision.subreddit,
          title: decision.title,
          content: decision.content || undefined,
          url: decision.url || undefined,
          postType: decision.postType,
        },
        createdAt: new Date(),
      })
    } catch (error) {
      logger.error("Failed to create Reddit post", {
        area: 'reddit',
        event: 'post_execute_failed',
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
  private async fetchImageFromSupabase(imageId: string): Promise<{ bytes: Uint8Array; mimeType: string } | null> {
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
      const { data, error } = await supabase.storage
        .from("user-media")
        .download(image.path)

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
        mimeType: image.mimeType || 'image/jpeg',
      })

      return {
        bytes,
        mimeType: image.mimeType || 'image/jpeg',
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
      const { data } = await supabase.storage
        .from("user-media")
        .createSignedUrl(image.path, 86400) // 24 hours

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
    imageIds?: string[]
  ): Promise<any> {
    // Handle image posts
    if (imageIds && imageIds.length > 0) {
      logger.info("Creating Reddit post with images", {
        agentId: this.agentData.id,
        subreddit,
        imageCount: imageIds.length,
        title,
      })

      // Reddit only supports one image per post for now
      const imageId = imageIds[0]
      const imageData = await this.fetchImageFromSupabase(imageId)

      if (!imageData) {
        logger.warn("Failed to fetch image, falling back to text/link post", {
          agentId: this.agentData.id,
          imageId,
        })
        return await this.oauthClient.submitPost(subreddit, title, text, url, flair)
      }

      try {
        // Use Reddit's media post API
        return await this.oauthClient.submitMediaPost({
          subreddit,
          title,
          bytes: imageData.bytes,
          mimeType: imageData.mimeType,
        })
      } catch (error) {
        logger.error("Failed to submit media post, trying fallback", {
          agentId: this.agentData.id,
          error: error instanceof Error ? error.message : String(error),
        })

        // Fallback: try with public URL if available
        const imageUrl = await this.getImagePublicUrl(imageId)
        if (imageUrl) {
          logger.info("Using image URL fallback", {
            agentId: this.agentData.id,
            imageUrl,
          })
          return await this.oauthClient.submitPost(subreddit, title, text, imageUrl, flair)
        }

        // Last resort: post without image
        return await this.oauthClient.submitPost(subreddit, title, text, url, flair)
      }
    }

    // Regular text or link post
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
      return this.createPost(subreddit, params.title, undefined, params.url, { flairId: params.flairId, flairText: params.flairText }, params.imageIds)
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
        if (errorMsg === 'FLAIR_FETCH_FORBIDDEN') {
          throw new Error(`r/${subreddit} requires post flair, but your Reddit account doesn't have permission to view available flairs. This may require mod approval or higher karma. Please contact the subreddit moderators or post manually.`)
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
    const initialText = typeof params.content === 'string' ? params.content : (params as any).content?.text || params.content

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
        throw new Error(`Authentication required to post to r/${subreddit}. Please reconnect your Reddit account.`)
      }

      // BAD_SR_NAME - Subreddit doesn't exist
      if (codes.includes("BAD_SR_NAME")) {
        throw new Error(`r/${subreddit} does not exist. Please check the subreddit name.`)
      }

      // SUBREDDIT_NO_POSTING - Posting disabled in subreddit
      if (codes.includes("SUBREDDIT_NO_POSTING")) {
        throw new Error(`Posting is disabled in r/${subreddit}. This may be a private or restricted subreddit.`)
      }

      // SUBREDDIT_NOTALLOWED - User banned or restricted
      if (codes.includes("SUBREDDIT_NOTALLOWED")) {
        throw new Error(`You are not allowed to post in r/${subreddit}. You may be banned, or the subreddit is restricted to approved posters.`)
      }

      // RATELIMIT - Hit Reddit's rate limit
      if (codes.includes("RATELIMIT")) {
        const ratelimitError = errors.find((e: any) => e?.[0] === "RATELIMIT")
        const message = ratelimitError?.[1] || "You are posting too frequently"
        throw new Error(`Reddit rate limit: ${message}. Please wait a few minutes before posting again.`)
      }

      // POST_TOO_LONG - Content exceeds Reddit's limits
      if (codes.includes("POST_TOO_LONG")) {
        throw new Error(`Post content is too long for r/${subreddit}. Please shorten your post and try again.`)
      }

      // DOMAIN_BLACKLISTED - Link domain not allowed
      if (codes.includes("DOMAIN_BLACKLISTED")) {
        const domainError = errors.find((e: any) => e?.[0] === "DOMAIN_BLACKLISTED")
        const domain = domainError?.[1] || "this domain"
        throw new Error(`r/${subreddit} does not allow links from ${domain}. Try posting as text or using a different source.`)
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
          suggestion: "User needs to manually select flair"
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
        error.code = 'FLAIR_REQUIRED'
        error.subreddit = subreddit
        error.availableFlairs = availableFlairs
        error.userMessage = availableFlairs.length > 0
          ? `r/${subreddit} requires post flair. Please select one and retry.`
          : `r/${subreddit} requires post flair, but we couldn't fetch available options. Your Reddit account may need higher karma or mod approval for this subreddit.`
        throw error
      }

      // If subreddit disallows self/body, convert to link if URL available
      const bodyNotAllowed = codes.includes("SUBMIT_VALIDATION_BODY_NOT_ALLOWED")
      // If title requires a phrase, extract quoted phrase and append if missing
      let adjustedTitle = refinedTitle
      const titleReq = errors.find((e: any) => e?.[0] === "SUBMIT_VALIDATION_TITLE_REQUIREMENT")
      if (titleReq && typeof titleReq?.[1] === 'string') {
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
        logger.error("Reddit AI detection triggered DESPITE aggressive humanization - cannot bypass", {
          agentId: this.agentData.id,
          subreddit,
          originalTitle: adjustedTitle,
          suggestion: "This subreddit has very strict AI detection. Consider manual posting or different subreddit."
        })
        // At this point, we've already used strong humanization - Reddit's AI detection is too strict
        // Return the error to the user rather than retry indefinitely
        throw new Error(`Reddit AI detection: This subreddit (r/${subreddit}) has strict AI content policies that our humanization cannot bypass. Try a different subreddit or manual posting.`)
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
          const isAutoMode = settings.postBehavior === 'auto'
          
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
            
            // Generate personable title for the link post
            const personableTitle = await this.generatePersonableLinkTitle(
              randomLink.title,
              randomLink.url,
              subreddit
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
              params.imageIds,
            )
            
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
            error.code = 'LINK_REQUIRED'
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
        params.imageIds,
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
      const inserted = await db.insert(actionsTable).values({
        agentId: this.agentData.id,
        client: 'reddit' as const,
        type: 'post',
        status: 'pending',
        data: {
          client: 'reddit',
          type: 'post',
          subreddit: decision.subreddit,
          title: decision.title,
          content: decision.content || undefined,
          url: decision.url || undefined,
          postType: decision.postType,
        },
        createdAt: new Date(),
      }).returning({ id: actionsTable.id })

      const actionId = inserted[0]?.id
      if (this.runtime && actionId) {
        // Create a memory record for pending post and cache mapping for approval feedback
        const memoryContent = {
          text: `Pending Reddit post to r/${decision.subreddit}: ${decision.title}`,
          source: 'reddit',
          metadata: {
            type: 'reddit_pending_post',
            subreddit: decision.subreddit,
            title: decision.title,
            content: decision.content || '',
            url: decision.url || '',
            timestamp: new Date().toISOString(),
          },
        }

        const mem = await db
          .insert(memoriesTable)
          .values({
            agentId: this.agentData.id,
            action: 'post',
            platform: 'reddit',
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
    } catch (error) {
      logger.error("Failed to store post for approval", {
        agentId: this.agentData.id,
        subreddit: decision.subreddit,
        error: error instanceof Error ? error.message : String(error),
      })
    }
  }
}