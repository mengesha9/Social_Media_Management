import { BrandAudit, brandAuditAnalyticsTable, brandAuditsTable, db, eq } from "@squib/db"
import callLLM from "@squib/llm"
import logger from "@squib/logger"
import { z } from "zod"
import { ScrapeResult, TwitterScrapingFetchClient } from "../creation/twitter-fetch"
import { ApifyLinkedInScraper } from "../platforms/linkedin/apify-scraper"

// Analysis response schema
const analysisResponseSchema = z.object({
  voiceConsistency: z.object({
    score: z.number().min(0).max(100),
    details: z.string(),
    examples: z.array(z.string()),
    keyExamples: z
      .array(
        z.object({
          title: z.string(),
          description: z.string(),
        }),
      )
      .optional(),
  }),
  contentMixCadence: z.object({
    score: z.number().min(0).max(100),
    details: z.string(),
    thoughtLeadershipRatio: z.number().min(0).max(1),
    promoRatio: z.number().min(0).max(1),
    postingFrequency: z.number().min(0),
  }),
  engagementQuality: z.object({
    score: z.number().min(0).max(100),
    details: z.string(),
    meaningfulCommentsRatio: z.number(),
    avgCommentDepth: z.number(),
    replyLatency: z.number(),
  }),
  audienceGrowth: z.object({
    score: z.number().min(0).max(100),
    details: z.string(),
    growthVelocity: z.number(),
    benchmark: z.number(),
  }),
  conversationOwnership: z.object({
    score: z.number().min(0).max(100),
    details: z.string(),
    shareOfVoice: z.number(),
    targetKeywords: z.array(z.string()),
  }),
  leadCapturePath: z.object({
    score: z.number().min(0).max(100),
    details: z.string(),
    ctaPresence: z.boolean(),
    ctaTypes: z.array(z.string()),
  }),
  overallScore: z.number().min(0).max(100),
  summary: z.string(),
  recommendations: z.array(z.string()),
  highlevelSummary: z.string(),
  summaryReport: z.object({
    analysis: z.string(),
    strengths: z.array(z.string()),
    improvements: z.array(z.string()),
    actionItems: z.array(z.string()),
  }),
})

export class BrandAuditService {
  private twitterClient: TwitterScrapingFetchClient
  private linkedInScraper?: ApifyLinkedInScraper

  constructor() {
    this.twitterClient = new TwitterScrapingFetchClient()
    if (process.env.APIFY_API_TOKEN) {
      try {
        this.linkedInScraper = new ApifyLinkedInScraper()
      } catch (error) {
        logger.warn("ApifyLinkedInScraper initialization failed:", error)
      }
    } else {
      logger.warn("APIFY_API_TOKEN not set, LinkedIn scraping will not be available")
    }
  }

  /**
   * Start a brand audit for a given profile URL
   */
  async startAudit(
    platform: "linkedin" | "twitter",
    profileUrl: string,
    email?: string,
  ): Promise<string> {
    try {
      // Create the audit record
      const [audit] = await db
        .insert(brandAuditsTable)
        .values({
          platform,
          profileUrl,
          email,
          status: "pending",
        })
        .returning()

      logger.info(`Created brand audit ${audit.id} for ${platform} profile: ${profileUrl}`)

      // Start the scraping process asynchronously
      this.processAudit(audit.id).catch((error) => {
        logger.error(`Failed to process audit ${audit.id}:`, error)
      })

      return audit.id
    } catch (error) {
      logger.error("Failed to start brand audit:", error)
      throw error
    }
  }

  /**
   * Process the audit - scrape data and analyze
   */
  private async processAudit(auditId: string): Promise<void> {
    try {
      // Get the audit record
      const audit = await db.query.brandAuditsTable.findFirst({
        where: eq(brandAuditsTable.id, auditId),
      })

      if (!audit) {
        throw new Error(`Audit ${auditId} not found`)
      }

      // Update status to scraping
      await db
        .update(brandAuditsTable)
        .set({
          status: "scraping",
        })
        .where(eq(brandAuditsTable.id, auditId))

      // Scrape the profile data based on platform
      if (audit.platform === "twitter") {
        await this.scrapeTwitterProfile(audit)
      } else if (audit.platform === "linkedin") {
        await this.scrapeLinkedInProfile(audit)
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error"
      logger.error(`Error processing audit ${auditId}:`, errorMessage)

      try {
        await db
          .update(brandAuditsTable)
          .set({
            status: "failed",
            error: errorMessage,
          })
          .where(eq(brandAuditsTable.id, auditId))
        logger.info(`Updated audit ${auditId} status to 'failed' with error: ${errorMessage}`)
      } catch (dbError) {
        logger.error(`Failed to update audit ${auditId} status to failed:`, dbError)
      }
    }
  }

  /**
   * Scrape Twitter/X profile
   */
  private async scrapeTwitterProfile(audit: BrandAudit): Promise<void> {
    try {
      // Extract username from URL
      const username = this.extractTwitterUsername(audit.profileUrl)
      if (!username) {
        throw new Error(
          `Invalid Twitter URL: ${audit.profileUrl}. Please provide a valid Twitter/X profile URL (e.g., https://x.com/username or https://twitter.com/username)`,
        )
      }

      logger.info(`Starting Twitter scrape for brand audit ${audit.id}, username: @${username}`)

      // Initialize and scrape
      await this.twitterClient.initialize()

      const scrapedData = await this.scrapeTwitterForAudit(username)

      if (!scrapedData.tweets || scrapedData.tweets.length === 0) {
        throw new Error(
          `No tweets found for @${username}. The account may be private, suspended, or have no posts.`,
        )
      }

      // Store scraped data (limit to 50 tweets for analysis)
      const tweetsForAnalysis = scrapedData.tweets.slice(0, 50)

      logger.info(
        `Scraped ${scrapedData.tweets.length} tweets for @${username}, using ${tweetsForAnalysis.length} for analysis`,
      )

      await db
        .update(brandAuditsTable)
        .set({
          profileData: {
            username: scrapedData.username,
            name: scrapedData.twitterName,
            bio: scrapedData.bio,
          },
          postsData: tweetsForAnalysis,
          status: "analyzing",
        })
        .where(eq(brandAuditsTable.id, audit.id))

      // Analyze the data with limited tweets
      const limitedScrapedData = {
        ...scrapedData,
        tweets: tweetsForAnalysis,
      }
      await this.analyzeProfile(audit.id, "twitter", limitedScrapedData)
    } catch (error) {
      const errorMessage =
        error instanceof Error
          ? error.message
          : "Unknown error occurred while scraping Twitter profile"
      logger.error(`Failed to scrape Twitter profile for audit ${audit.id}:`, errorMessage)
      throw error
    }
  }

  private async scrapeTwitterForAudit(username: string): Promise<ScrapeResult> {
    if (!this.twitterClient) {
      throw new Error("Twitter client not initialized")
    }

    try {
      const scrapedData = await this.twitterClient.scrapeTwitterAccount(username, 100, true)
      return scrapedData
    } catch (error) {
      if (error instanceof Error) {
        if (error.message.includes("not found")) {
          throw new Error(
            `Twitter account @${username} not found. Please verify the username is correct and the account exists.`,
          )
        }
        if (error.message.includes("Not enough posts")) {
          throw new Error(
            `Account @${username} has fewer than 25 posts. Brand audits require at least some content to analyze. Please try an account with more posts.`,
          )
        }
      }
      throw error
    }
  }

  /**
   * Scrape LinkedIn profile
   */
  private async scrapeLinkedInProfile(audit: BrandAudit): Promise<void> {
    try {
      if (!this.linkedInScraper) {
        throw new Error(
          "LinkedIn scraper not initialized. Please check APIFY_API_TOKEN environment variable.",
        )
      }

      logger.info(`Starting LinkedIn scrape for brand audit ${audit.id}, URL: ${audit.profileUrl}`)

      // Scrape the LinkedIn profile using Apify
      const scrapedData = await this.linkedInScraper.scrapeProfile(audit.profileUrl)

      if (!scrapedData.posts || scrapedData.posts.length === 0) {
        logger.warn(`No posts found for LinkedIn profile: ${audit.profileUrl}`)
      }

      // Transform and store the scraped data
      const profileData = {
        name: scrapedData.name || "Unknown",
        position: scrapedData.headline || "",
        about: scrapedData.about || "",
        followers: scrapedData.followersCount || 0,
        location: scrapedData.location || "",
        connections: scrapedData.connectionsCount || 0,
      }

      const posts = (scrapedData.posts || []).map((post) => ({
        text: post.text || "",
        likes: post.likesCount || 0,
        comments: post.commentsCount || 0,
        shares: post.sharesCount || 0,
        created: post.postedAt || new Date().toISOString(),
        url: post.postUrl || "",
      }))

      logger.info(`Scraped LinkedIn profile: ${profileData.name}, ${posts.length} posts`)

      // Store scraped data
      await db
        .update(brandAuditsTable)
        .set({
          profileData: profileData,
          postsData: posts,
          status: "analyzing",
        })
        .where(eq(brandAuditsTable.id, audit.id))

      // Analyze the data
      await this.analyzeProfile(audit.id, "linkedin", { ...profileData, posts } as any)
    } catch (error) {
      const errorMessage =
        error instanceof Error
          ? error.message
          : "Unknown error occurred while scraping LinkedIn profile"
      logger.error(`Failed to scrape LinkedIn profile for audit ${audit.id}:`, errorMessage)

      if (errorMessage.includes("not found") || errorMessage.includes("404")) {
        throw new Error(
          `LinkedIn profile not found. Please verify the URL is correct and the profile is public.`,
        )
      }
      if (errorMessage.includes("private") || errorMessage.includes("access")) {
        throw new Error(
          `Unable to access LinkedIn profile. The profile may be private or require authentication.`,
        )
      }
      if (errorMessage.includes("APIFY_API_TOKEN")) {
        throw new Error(`LinkedIn scraping service is not configured. Please contact support.`)
      }

      throw error
    }
  }

  /**
   * Analyze the scraped profile data
   */
  private async analyzeProfile(
    auditId: string,
    platform: "twitter" | "linkedin",
    data: ScrapeResult | any,
  ): Promise<void> {
    try {
      // Prepare the data for analysis
      const profileInfo = this.prepareProfileData(platform, data)

      // Create the analysis prompt
      const prompt = this.createAnalysisPrompt(profileInfo)

      // Call Claude for analysis
      const response = await callLLM<z.infer<typeof analysisResponseSchema>>(prompt, {
        apiKey: process.env.ANTHROPIC_API_KEY!,
        maxTokens: 3000,
        maxTimeout: 60000,
        zodSchema: analysisResponseSchema,
      })

      if (!response) {
        throw new Error("Failed to get analysis from Claude")
      }

      // Update the audit with results
      await db
        .update(brandAuditsTable)
        .set({
          analysisResults: response,
          status: "completed",
          completedAt: new Date(),
        })
        .where(eq(brandAuditsTable.id, auditId))

      logger.info(`Completed brand audit analysis for ${auditId}`)
    } catch (error) {
      logger.error(`Failed to analyze profile for audit ${auditId}:`, error)
      throw error
    }
  }

  /**
   * Prepare profile data for analysis
   */
  private prepareProfileData(platform: "twitter" | "linkedin", data: ScrapeResult | any): any {
    if (platform === "twitter") {
      const twitterData = data as ScrapeResult
      const posts = (twitterData.tweets || []).slice(0, 50).map((tweet) => ({
        text: tweet.fullText || "",
        likes: tweet.likeCount || 0,
        retweets: tweet.retweetCount || 0,
        replies: tweet.replyCount || 0,
        created: tweet.postedAt.toISOString(),
        url: tweet.url,
        hasMedia: (tweet.media && tweet.media.length > 0) || false,
        isRetweet: tweet.quotedTweetId !== null && tweet.quotedTweetId !== undefined,
        isReply: tweet.replyCount ? tweet.replyCount > 0 : false,
      }))

      return {
        platform: "twitter",
        profile: {
          username: twitterData.username || "Unknown",
          name: twitterData.twitterName || "Unknown User",
          bio: twitterData.bio || "No bio available",
        },
        posts: posts,
        metrics: {
          totalAnalyzed: posts.length,
          dateRange: this.getDateRange(posts),
          engagementRate: this.calculateEngagementRate(posts),
        },
      }
    } else {
      const linkedInData = data as any
      const posts = (linkedInData.posts || []).map((post: any) => ({
        text: post.text || "",
        likes: post.likes || post.likesCount || 0,
        comments: post.comments || post.commentsCount || 0,
        shares: post.shares || post.sharesCount || 0,
        created: post.created || post.postedAt || new Date().toISOString(),
        url: post.url || post.postUrl || "",
        hasMedia: post.hasMedia || false,
        postType: post.postType || "post",
      }))

      return {
        platform: "linkedin",
        profile: {
          name: linkedInData.name || "Unknown Professional",
          headline: linkedInData.position || linkedInData.headline || "Professional",
          about: linkedInData.about || "No description available",
          followers: linkedInData.followers || linkedInData.followersCount || 0,
          connections: linkedInData.connections || linkedInData.connectionsCount || 0,
          location: linkedInData.location || "Not specified",
          company: linkedInData.company || null,
          industry: linkedInData.industry || null,
        },
        posts: posts,
        metrics: {
          totalAnalyzed: posts.length,
          dateRange: this.getDateRange(posts),
          engagementRate: this.calculateEngagementRate(posts),
        },
      }
    }
  }

  /**
   * Create the analysis prompt for Claude
   */
  private createAnalysisPrompt(profileInfo: any): string {
    const postCount = profileInfo.posts?.length || 0
    const avgEngagement = this.calculateAverageEngagement(profileInfo.posts)
    const postingFrequency = this.calculatePostingFrequency(profileInfo.posts)

    return `You are an expert brand strategist and social media analyst conducting a comprehensive brand audit for a ${profileInfo.platform} profile. Your analysis should be thorough, data-driven, and provide actionable insights.

PROFILE OVERVIEW:
${JSON.stringify(profileInfo.profile, null, 2)}

CONTENT ANALYSIS (${postCount} posts analyzed):
${JSON.stringify(profileInfo.posts, null, 2)}

INITIAL METRICS:
- Total posts analyzed: ${postCount}
- Average engagement per post: ${avgEngagement}
- Posting frequency: ${postingFrequency}

ANALYSIS REQUIREMENTS:

1. **Voice Consistency** (Score 0-100)
   Evaluate the consistency and effectiveness of their brand voice across all content.
   - Analyze tone, language patterns, and messaging consistency
   - Identify their unique voice characteristics (professional, casual, educational, etc.)
   - Look for deviations or inconsistencies in their communication style
   - Provide specific examples of posts that best represent their brand voice
   - REQUIRED: Provide 3 keyExamples as objects with:
     • title: Compelling title describing the post's significance
     • description: Detailed explanation of why this exemplifies their voice

2. **Content Mix & Cadence** (Score 0-100)
   Analyze their content strategy and posting patterns.
   - Calculate exact ratios: thought leadership vs promotional content
   - Assess posting frequency against industry standards (3-5 posts/week optimal)
   - Identify content themes and topics
   - Evaluate content variety and balance
   - REQUIRED: thoughtLeadershipRatio + promoRatio ≤ 1.0
   - postingFrequency: Calculate posts per week based on date ranges

3. **Engagement Quality** (Score 0-100)
   Measure the depth and quality of audience interactions.
   - Calculate meaningful engagement rate (comments + shares) vs passive (likes only)
   - Assess comment quality and conversation depth
   - Evaluate response time to audience engagement
   - Identify posts that generate the most meaningful discussions
   - REQUIRED: Provide numerical values for meaningfulCommentsRatio, avgCommentDepth, replyLatency

4. **Audience Growth Velocity** (Score 0-100)
   Estimate growth potential based on current performance.
   - Analyze engagement trends over time
   - Compare against industry benchmarks for their niche
   - Assess viral potential of content
   - Project growth trajectory based on current metrics
   - REQUIRED: Provide growthVelocity (estimated monthly growth %) and benchmark comparison

5. **Conversation Ownership** (Score 0-100)
   Evaluate their authority and influence in their niche.
   - Identify key topics and keywords they discuss
   - Assess their unique perspective and thought leadership
   - Evaluate how often they start vs join conversations
   - Measure their influence in industry discussions
   - REQUIRED: shareOfVoice (0-1 scale) and targetKeywords array

6. **Lead Capture Path** (Score 0-100)
   Analyze their ability to convert followers into leads/customers.
   - Identify all CTAs present in their content
   - Evaluate CTA effectiveness and placement
   - Assess value proposition clarity
   - Review lead magnet quality if present
   - REQUIRED: ctaPresence (boolean) and ctaTypes array listing all CTA types found

ADDITIONAL REQUIREMENTS:
- Overall Score: Weighted average of all 6 factors
- Summary: Professional 2-3 paragraph analysis of their overall brand performance
- Recommendations: 5 specific, actionable improvements prioritized by impact
- highlevelSummary: A compelling 5-6 sentence executive summary that captures their brand essence and key opportunities
- summaryReport:
  • analysis: Comprehensive 3-4 paragraph report with specific observations
  • strengths: 5 concrete strengths with evidence
  • improvements: 5 specific areas needing attention
  • actionItems: 5 immediate actions they can take this week

IMPORTANT: 
- Never use "n/a" or leave fields empty. If data is limited, provide estimates based on available information
- Be specific with numbers, percentages, and examples
- Maintain a professional, constructive tone throughout
- Focus on actionable insights they can implement immediately
- All scores should reflect genuine performance, not be artificially inflated`
  }

  /**
   * Calculate average engagement across posts
   */
  private calculateAverageEngagement(posts: any[]): string {
    if (!posts || posts.length === 0) return "0"

    const totalEngagement = posts.reduce((sum, post) => {
      const likes = post.likes || 0
      const comments = post.comments || post.replies || 0
      const shares = post.shares || post.retweets || 0
      return sum + likes + comments + shares
    }, 0)

    const average = totalEngagement / posts.length
    return average.toFixed(1)
  }

  /**
   * Calculate posting frequency
   */
  private calculatePostingFrequency(posts: any[]): string {
    if (!posts || posts.length < 2) return "Less than 1 post per week"

    // Sort posts by date
    const sortedPosts = [...posts].sort((a, b) => {
      const dateA = new Date(a.created || a.postedAt || 0)
      const dateB = new Date(b.created || b.postedAt || 0)
      return dateB.getTime() - dateA.getTime()
    })

    // Get date range
    const newestDate = new Date(sortedPosts[0].created || sortedPosts[0].postedAt)
    const oldestDate = new Date(
      sortedPosts[sortedPosts.length - 1].created || sortedPosts[sortedPosts.length - 1].postedAt,
    )

    // Calculate weeks between posts
    const daysDiff = (newestDate.getTime() - oldestDate.getTime()) / (1000 * 60 * 60 * 24)
    const weeksDiff = daysDiff / 7

    if (weeksDiff === 0) return `${posts.length} posts in less than a week`

    const postsPerWeek = posts.length / weeksDiff
    return `${postsPerWeek.toFixed(1)} posts per week`
  }

  /**
   * Get date range of posts
   */
  private getDateRange(posts: any[]): string {
    if (!posts || posts.length === 0) return "No date range available"

    const dates = posts
      .map((p) => new Date(p.created || p.postedAt || 0))
      .filter((d) => d.getTime() > 0)
      .sort((a, b) => a.getTime() - b.getTime())

    if (dates.length === 0) return "No valid dates found"

    const oldest = dates[0].toLocaleDateString()
    const newest = dates[dates.length - 1].toLocaleDateString()

    return `${oldest} to ${newest}`
  }

  /**
   * Calculate engagement rate
   */
  private calculateEngagementRate(posts: any[]): string {
    if (!posts || posts.length === 0) return "0%"

    const postsWithEngagement = posts.filter((post) => {
      const totalEngagement =
        (post.likes || 0) +
        (post.comments || post.replies || 0) +
        (post.shares || post.retweets || 0)
      return totalEngagement > 0
    })

    const rate = (postsWithEngagement.length / posts.length) * 100
    return `${rate.toFixed(1)}%`
  }

  /**
   * Extract Twitter username from URL
   */
  private extractTwitterUsername(url: string): string | null {
    if (!url || typeof url !== "string") {
      return null
    }

    const cleanUrl = url.trim().split("?")[0].replace(/\/$/, "")

    const patterns = [
      // https://x.com/username or https://twitter.com/username
      /(?:https?:\/\/)?(?:www\.)?(?:twitter\.com|x\.com)\/([a-zA-Z0-9_]+)/i,
      // @username format
      /^@?([a-zA-Z0-9_]+)$/i,
      // x.com/username/status/... (extract username from status URL)
      /(?:https?:\/\/)?(?:www\.)?(?:twitter\.com|x\.com)\/([a-zA-Z0-9_]+)\//i,
    ]

    for (const pattern of patterns) {
      const match = cleanUrl.match(pattern)
      if (match && match[1]) {
        const username = match[1].replace("@", "").toLowerCase()
        if (username.length > 0 && username.length <= 15 && /^[a-z0-9_]+$/.test(username)) {
          return username
        }
      }
    }

    return null
  }

  /**
   * Get audit status and results
   */
  async getAuditStatus(auditId: string): Promise<BrandAudit | null> {
    const audit = await db.query.brandAuditsTable.findFirst({
      where: eq(brandAuditsTable.id, auditId),
    })

    if (audit) {
      // Track that results were viewed
      await db
        .insert(brandAuditAnalyticsTable)
        .values({
          auditId: audit.id,
          viewedResults: new Date(),
        })
        .onConflictDoNothing()
    }

    return audit || null
  }

  /**
   * Track CTA click
   */
  async trackCTAClick(auditId: string): Promise<void> {
    await db
      .update(brandAuditAnalyticsTable)
      .set({
        clickedCTA: new Date(),
      })
      .where(eq(brandAuditAnalyticsTable.auditId, auditId))
  }
}
