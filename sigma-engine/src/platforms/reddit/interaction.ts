import logger from "@squib/logger"
import { FullRedditAgent } from "../../types/agent"
import { AgentProxyConfig } from "../../utils/getAgentProxy"
import { RedditFetchClient } from "./fetch"
import { RedditOAuthClient } from "@squib/reddit-oauth"
import { RedditCredentialsOAuth, memoriesTable, actionsTable, db, eq, and, gte, sql } from "@squib/db"
import { RedditEngagementContext, RedditEngagementDecision } from "./types"
import callLLM from "@squib/llm"
import { z } from "zod"

interface RateLimitInfo {
  count: number
  resetAt: Date
  limit: number
}

interface ActionRateLimits {
  comment: RateLimitInfo
  upvote: RateLimitInfo
  downvote: RateLimitInfo
}

export class RedditInteractionClient {
  private agentData: FullRedditAgent
  private runtime?: any
  private fetchClient: RedditFetchClient
  private proxyConfig: AgentProxyConfig
  private oauthClient?: RedditOAuthClient
  private isRunning: boolean = false
  private engagementInterval?: NodeJS.Timeout
  private credentials: RedditCredentialsOAuth
  
  // Rate limiting tracking
  private rateLimits: ActionRateLimits = {
    comment: { count: 0, limit: 0, resetAt: new Date() },
    upvote: { count: 0, limit: 0, resetAt: new Date() },
    downvote: { count: 0, limit: 0, resetAt: new Date() },
  }
  
  // Track last action times for spacing
  private lastActionTimestamps: Record<string, Date | null> = {
    comment: null,
    upvote: null,
    downvote: null,
  }
  
  // Weekly action counts
  private weeklyActionCounts: Map<string, Map<string, number>> = new Map()

  constructor(
    agentData: FullRedditAgent,
    runtime?: any,
    fetchClient: RedditFetchClient,
    proxyConfig?: AgentProxyConfig
  ) {
    this.agentData = agentData
    this.runtime = runtime
    this.fetchClient = fetchClient
    this.proxyConfig = proxyConfig || { enabled: false }
    this.credentials = agentData.credentials.data as RedditCredentialsOAuth
  }

  setOAuthClient(oauthClient: RedditOAuthClient) {
    this.oauthClient = oauthClient
  }

  async start(): Promise<void> {
    if (this.isRunning) {
      logger.warn("Reddit interaction client already running", {
        agentId: this.agentData.id,
      })
      return
    }

    this.isRunning = true
    logger.info("Starting Reddit interaction client", {
      agentId: this.agentData.id,
      engagementLevel: this.agentData.settings.settings.engagementLevel,
    })

    // Initialize rate limits with actual counts from database
    await this.initializeRateLimitsFromDatabase()
    
    // Start engagement loop based on engagement level
    this.startEngagementLoop()
  }

  async stop(): Promise<void> {
    this.isRunning = false
    if (this.engagementInterval) {
      clearInterval(this.engagementInterval)
      this.engagementInterval = undefined
    }

    logger.info("Reddit interaction client stopped", {
      agentId: this.agentData.id,
    })
  }

  private async getRecentlyEngagedPosts(): Promise<Set<string>> {
    // Get posts we've engaged with in the last 7 days
    const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
    
    const recentActions = await db
      .select({
        data: actionsTable.data
      })
      .from(actionsTable)
      .where(
        and(
          eq(actionsTable.agentId, this.agentData.id),
          eq(actionsTable.client, 'reddit'),
          gte(actionsTable.createdAt, weekAgo)
        )
      )
    
    const engagedPostIds = new Set<string>()
    
    for (const action of recentActions) {
      const data = action.data as any
      // Extract post IDs from different action types
      if (data?.parentPost?.id) {
        engagedPostIds.add(data.parentPost.id)
      }
      if (data?.targetPost?.id) {
        engagedPostIds.add(data.targetPost.id)
      }
      if (data?.parentId) {
        engagedPostIds.add(data.parentId)
      }
      if (data?.targetId) {
        engagedPostIds.add(data.targetId)
      }
    }
    
    logger.info("Loaded recently engaged posts", {
      agentId: this.agentData.id,
      count: engagedPostIds.size
    })
    
    return engagedPostIds
  }

  private async initializeRateLimitsFromDatabase(): Promise<void> {
    const settings = this.agentData.settings.settings
    const now = new Date()
    const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
    const weekFromNow = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000)
    
    // Count actions from the past week
    const recentActions = await db
      .select({
        type: actionsTable.type,
        count: sql<number>`count(*)::int`
      })
      .from(actionsTable)
      .where(
        and(
          eq(actionsTable.agentId, this.agentData.id),
          eq(actionsTable.client, 'reddit'),
          gte(actionsTable.createdAt, weekAgo)
        )
      )
      .groupBy(actionsTable.type)
    
    // Initialize with actual counts
    const commentCount = recentActions.find(a => a.type === 'comment')?.count || 0
    const upvoteCount = recentActions.find(a => a.type === 'upvote')?.count || 0
    const downvoteCount = recentActions.find(a => a.type === 'downvote')?.count || 0
    
    // Set weekly limits with current counts
    this.rateLimits.comment = {
      count: commentCount,
      limit: settings.maxCommentsPerWeek,
      resetAt: weekFromNow,
    }
    this.rateLimits.upvote = {
      count: upvoteCount,
      limit: settings.maxUpvotesPerWeek,
      resetAt: weekFromNow,
    }
    this.rateLimits.downvote = {
      count: downvoteCount,
      limit: Math.floor(settings.maxUpvotesPerWeek * 0.1), // 10% of upvotes for downvotes
      resetAt: weekFromNow,
    }
    
    // Warn if already over limits
    if (commentCount > settings.maxCommentsPerWeek) {
      logger.warn("Reddit agent already exceeded comment limit", {
        agentId: this.agentData.id,
        current: commentCount,
        limit: settings.maxCommentsPerWeek,
        resetAt: weekFromNow
      })
    }
    if (upvoteCount > settings.maxUpvotesPerWeek) {
      logger.warn("Reddit agent already exceeded upvote limit", {
        agentId: this.agentData.id,
        current: upvoteCount,
        limit: settings.maxUpvotesPerWeek,
        resetAt: weekFromNow
      })
    }
    
    logger.info("Initialized Reddit rate limits from database", {
      agentId: this.agentData.id,
      commentCount,
      upvoteCount,
      downvoteCount,
      limits: {
        comments: settings.maxCommentsPerWeek,
        upvotes: settings.maxUpvotesPerWeek,
        downvotes: Math.floor(settings.maxUpvotesPerWeek * 0.1)
      },
      overLimit: {
        comments: commentCount > settings.maxCommentsPerWeek,
        upvotes: upvoteCount > settings.maxUpvotesPerWeek
      }
    })
  }
  
  private startEngagementLoop(): void {
    // Set interval based on engagement level and rate limits
    const engagementLevel = this.agentData.settings.settings.engagementLevel
    const settings = this.agentData.settings.settings
    
    // Calculate interval based on engagement level and remaining actions
    // High: every 5 minutes, Medium: every 10 minutes, Low: every 20 minutes
    let baseIntervalMs: number
    switch (engagementLevel) {
      case 'high':
        baseIntervalMs = 5 * 60 * 1000 // 5 minutes
        break
      case 'medium':
        baseIntervalMs = 10 * 60 * 1000 // 10 minutes
        break
      case 'low':
      default:
        baseIntervalMs = 20 * 60 * 1000 // 20 minutes
        break
    }

    // Calculate remaining actions for the week
    const remainingComments = Math.max(0, settings.maxCommentsPerWeek - this.rateLimits.comment.count)
    const remainingUpvotes = Math.max(0, settings.maxUpvotesPerWeek - this.rateLimits.upvote.count)
    const totalRemainingActions = remainingComments + remainingUpvotes
    
    // Calculate time remaining in the week (in hours)
    const now = new Date()
    const resetTime = this.rateLimits.comment.resetAt
    const hoursRemaining = Math.max(1, (resetTime.getTime() - now.getTime()) / (60 * 60 * 1000))
    
    // Calculate minimum interval to spread remaining actions over remaining time
    const actionsPerHour = totalRemainingActions / hoursRemaining
    const minIntervalMs = actionsPerHour > 0 ? (60 * 60 * 1000) / actionsPerHour : 24 * 60 * 60 * 1000 // If no actions left, check once per day
    
    const intervalMs = Math.max(baseIntervalMs, minIntervalMs, 2 * 60 * 1000) // Minimum 2 minutes

    this.engagementInterval = setInterval(async () => {
      if (!this.isRunning) return

      try {
        await this.performEngagementRound()
      } catch (error) {
        logger.error("Error in Reddit engagement loop", {
          agentId: this.agentData.id,
          error: error instanceof Error ? error.message : String(error),
        })
      }
    }, intervalMs)

    // Initial engagement with shorter delay
    setTimeout(() => {
      this.performEngagementRound().catch(error => {
        logger.error("Error in initial Reddit engagement", {
          agentId: this.agentData.id,
          error: error instanceof Error ? error.message : String(error),
        })
      })
    }, 5000) // Wait 5 seconds for initial engagement (similar to Twitter)
    
    logger.info("Reddit engagement loop started", {
      agentId: this.agentData.id,
      intervalMs,
      intervalMinutes: intervalMs / (60 * 1000),
      engagementLevel,
      weeklyLimits: {
        comments: settings.maxCommentsPerWeek,
        upvotes: settings.maxUpvotesPerWeek,
      },
      currentUsage: {
        comments: this.rateLimits.comment.count,
        upvotes: this.rateLimits.upvote.count,
      },
      remainingActions: totalRemainingActions,
      hoursRemaining: hoursRemaining.toFixed(1),
      actionsPerHour: actionsPerHour.toFixed(2),
    })
  }

  private async performEngagementRound(): Promise<void> {
    const targetSubreddits = this.agentData.settings.settings.targetSubreddits
    const settings = this.agentData.settings.settings
    
    // Refresh rate limits from database
    await this.initializeRateLimitsFromDatabase()
    
    // Check if we've hit any limits
    if (this.isRateLimited()) {
      logger.info("Reddit engagement rate limited", {
        agentId: this.agentData.id,
        limits: this.rateLimits,
      })
      return
    }

    // Get recently engaged post IDs to avoid duplicates
    const recentEngagements = await this.getRecentlyEngagedPosts()

    // Limit posts to process per round to avoid overwhelming
    const maxPostsPerRound = 3
    let processedPosts = 0

    // Use preferred sort if configured, otherwise rotate through options for variety
    const preferredSort = (settings as any).preferredSort
    let sortBy: 'new' | 'rising' | 'hot' | 'top'
    
    if (preferredSort && ['new', 'rising', 'hot', 'top'].includes(preferredSort)) {
      sortBy = preferredSort
    } else {
      // Rotate through different sort options for variety
      const sortOptions = ['new', 'rising', 'hot', 'top'] as const
      const sortIndex = Math.floor(Date.now() / (1000 * 60 * 60)) % sortOptions.length // Change every hour
      sortBy = sortOptions[sortIndex]
    }
    
    logger.info("Reddit engagement round starting", {
      agentId: this.agentData.id,
      sortBy,
      recentlyEngagedCount: recentEngagements.size,
      rateLimits: {
        comments: `${this.rateLimits.comment.count}/${this.rateLimits.comment.limit}`,
        upvotes: `${this.rateLimits.upvote.count}/${this.rateLimits.upvote.limit}`,
        downvotes: `${this.rateLimits.downvote.count}/${this.rateLimits.downvote.limit}`
      }
    })

    for (const subreddit of targetSubreddits) {
      if (processedPosts >= maxPostsPerRound) break
      
      try {
        // Get posts with rotating sort option for variety
        const { posts } = await this.fetchClient.getSubredditPosts(subreddit, sortBy, 10)

        for (const post of posts) {
          if (processedPosts >= maxPostsPerRound) break
          
          // Skip if we've already engaged with this post
          if (recentEngagements.has(post.id)) {
            logger.debug("Skipping already-engaged post", {
              agentId: this.agentData.id,
              postId: post.id,
              subreddit: post.subreddit
            })
            continue
          }
          
          // Skip NSFW if configured
          if (settings.avoidNSFW && post.over18) {
            continue
          }

          // Check if we should engage with this post
          const engagementDecision = await this.analyzeEngagementOpportunity({
            subreddit: post.subreddit,
            postId: post.id,
            postTitle: post.title,
            postContent: post.selftext,
            postUrl: post.url,
            postScore: post.score,
            postAuthor: post.author,
            commentCount: post.numComments,
            isNSFW: post.over18,
            isSpoiler: post.spoiler,
          })

          if (engagementDecision.shouldEngage) {
            const executed = await this.executeEngagement(post, engagementDecision)
            if (executed) {
              processedPosts++
              // Add delay between actions
              await this.delay(this.getActionDelay())
            }
          }
        }
      } catch (error) {
        logger.error("Failed to perform engagement round for subreddit", {
          agentId: this.agentData.id,
          subreddit,
          error: error instanceof Error ? error.message : String(error),
        })
      }
    }
  }

  private async analyzeEngagementOpportunity(context: RedditEngagementContext): Promise<RedditEngagementDecision> {
    const character = this.agentData.character
    const settings = this.agentData.settings.settings

    // Check if post has enough engagement to be worth responding to
    if (context.postScore < settings.minKarmaToEngage) {
      return {
        shouldEngage: false,
        engagementType: 'skip',
        reason: 'Post score below minimum karma threshold',
        confidence: 1.0,
      }
    }

    // Build character context from bio and lore (like Twitter/LinkedIn agents do)
    const bioText = Array.isArray(character.bio) ? character.bio.join(" ") : character.bio
    const loreText = character.lore?.join(" ") || ""
    const characterContext = `${bioText} ${loreText}`.trim()

    // Use LLM to analyze if we should engage
    const prompt = `You are ${character.name}, a Reddit user with the following persona:
${characterContext}

You are browsing r/${context.subreddit} and found this post:
Title: ${context.postTitle}
Content: ${context.postContent || 'Link post'}
URL: ${context.postUrl || 'Text post'}
Score: ${context.postScore}
Comments: ${context.commentCount}

Based on your persona and expertise, decide how to engage with this post.

IMPORTANT ENGAGEMENT GUIDELINES:
- UPVOTE (70% of engagements): Quality content that aligns with your interests, even if you don't have anything to add
- COMMENT (25% of engagements): ONLY when you have substantial, unique insight that adds significant value
- DOWNVOTE (3% of engagements): Only for clearly off-topic or low-quality content
- SKIP (2% of engagements): Content completely outside your domain

Consider:
1. Does this align with your interests? → Usually UPVOTE
2. Do you have UNIQUE expert knowledge to add? → Consider COMMENT
3. Is the content high quality and on-topic? → UPVOTE
4. Would a comment genuinely help the discussion? → COMMENT if yes, UPVOTE if no

Remember: Most Reddit users vote much more than they comment. Be selective with comments.`

    const responseSchema = z.object({
      shouldEngage: z.boolean(),
      engagementType: z.enum(['comment', 'upvote', 'downvote', 'skip']),
      reason: z.string(),
      confidence: z.number().min(0).max(1),
      responseContent: z.string().optional(),
    })

    try {
      const response = await callLLM<z.infer<typeof responseSchema>>(prompt, {
        apiKey: process.env.ANTHROPIC_API_KEY!,
        maxTokens: 500,
        zodSchema: responseSchema,
      })

      if (!response) {
        return {
          shouldEngage: false,
          engagementType: 'skip',
          reason: 'Failed to analyze engagement opportunity',
          confidence: 0,
        }
      }

      return response
    } catch (error) {
      logger.error("Failed to analyze engagement opportunity", {
        agentId: this.agentData.id,
        context,
        error: error instanceof Error ? error.message : String(error),
      })

      return {
        shouldEngage: false,
        engagementType: 'skip',
        reason: 'Error analyzing engagement opportunity',
        confidence: 0,
      }
    }
  }

  private async executeEngagement(post: any, decision: RedditEngagementDecision): Promise<boolean> {
    if (!this.oauthClient) {
      logger.warn("OAuth client not initialized for engagement", {
        agentId: this.agentData.id,
      })
      return false
    }

    const settings = this.agentData.settings.settings
    
    // Check rate limits for this action type
    if (this.isActionRateLimited(decision.engagementType)) {
      logger.info("Action rate limited", {
        agentId: this.agentData.id,
        actionType: decision.engagementType,
        limits: this.rateLimits[decision.engagementType as keyof ActionRateLimits],
      })
      return false
    }

    try {
      switch (decision.engagementType) {
        case 'comment':
          if (decision.responseContent) {
            // Check if disabled
            if (settings.commentBehavior === 'disabled') {
              return false
            }
            
            // Check if we've hit the weekly limit
            if (this.rateLimits.comment.count >= this.rateLimits.comment.limit) {
              logger.info("Comment limit reached for the week", {
                agentId: this.agentData.id,
                current: this.rateLimits.comment.count,
                limit: this.rateLimits.comment.limit,
                resetAt: this.rateLimits.comment.resetAt,
              })
              return false
            }
            
            // Check if comment needs approval
            if (settings.commentBehavior === 'approval') {
              // Store as pending action for approval
              await this.storeActionForApproval(post, decision)
              logger.info("Comment pending approval", {
                agentId: this.agentData.id,
                postId: post.id,
                subreddit: post.subreddit,
              })
              return true
            }
            
            // Auto mode - execute immediately
            await this.postComment(post.name, decision.responseContent)
            // Store the action in database for tracking
            await db.insert(actionsTable).values({
              agentId: this.agentData.id,
              client: 'reddit' as const,
              type: 'comment',
              status: 'approved',
              data: {
                client: 'reddit',
                type: 'comment',
                subreddit: post.subreddit,
                parentId: post.name,
                text: decision.responseContent,
                content: decision.responseContent,
              },
              createdAt: new Date(),
            })
            this.incrementRateLimit('comment')
            logger.info("Posted comment on Reddit", {
              agentId: this.agentData.id,
              postId: post.id,
              subreddit: post.subreddit,
            })
          }
          break

        case 'upvote':
          // Check if disabled
          if (settings.upvoteBehavior === 'disabled') {
            return false
          }
          
          // Check if we've hit the weekly limit
          if (this.rateLimits.upvote.count >= this.rateLimits.upvote.limit) {
            logger.info("Upvote limit reached for the week", {
              agentId: this.agentData.id,
              current: this.rateLimits.upvote.count,
              limit: this.rateLimits.upvote.limit,
              resetAt: this.rateLimits.upvote.resetAt,
            })
            return false
          }
          
          // Check if upvote needs approval
          if (settings.upvoteBehavior === 'approval') {
            await this.storeActionForApproval(post, decision)
            logger.info("Upvote pending approval", {
              agentId: this.agentData.id,
              postId: post.id,
              subreddit: post.subreddit,
            })
            return true
          }
          
          // Auto mode - execute immediately
          await this.vote(post.name, 1)
          // Store the action in database for tracking
          await db.insert(actionsTable).values({
            agentId: this.agentData.id,
            client: 'reddit' as const,
            type: 'upvote',
            status: 'approved',
            data: {
              client: 'reddit',
              type: 'upvote',
              subreddit: post.subreddit,
              targetId: post.name,
              targetFullname: post.name,
              direction: 1,
              targetType: 'post' as const,
            },
            createdAt: new Date(),
          })
          this.incrementRateLimit('upvote')
          logger.info("Upvoted post on Reddit", {
            agentId: this.agentData.id,
            postId: post.id,
            subreddit: post.subreddit,
          })
          break

        case 'downvote':
          // Check if we've hit the weekly limit
          if (this.rateLimits.downvote.count >= this.rateLimits.downvote.limit) {
            logger.info("Downvote limit reached for the week", {
              agentId: this.agentData.id,
              current: this.rateLimits.downvote.count,
              limit: this.rateLimits.downvote.limit,
              resetAt: this.rateLimits.downvote.resetAt,
            })
            return false
          }
          
          await this.vote(post.name, -1)
          // Store the action in database for tracking
          await db.insert(actionsTable).values({
            agentId: this.agentData.id,
            client: 'reddit' as const,
            type: 'downvote',
            status: 'approved',
            data: {
              client: 'reddit',
              type: 'downvote',
              subreddit: post.subreddit,
              targetId: post.name,
              targetFullname: post.name,
              direction: -1,
              targetType: 'post' as const,
            },
            createdAt: new Date(),
          })
          this.incrementRateLimit('downvote')
          logger.info("Downvoted post on Reddit", {
            agentId: this.agentData.id,
            postId: post.id,
            subreddit: post.subreddit,
          })
          break

        default:
          return false
      }

      // Store engagement in memory
      if (this.runtime && decision.engagementType !== 'skip') {
        await this.storeEngagementMemory(post, decision)
      }
      
      return true
    } catch (error) {
      logger.error("Failed to execute engagement", {
        agentId: this.agentData.id,
        postId: post.id,
        engagementType: decision.engagementType,
        error: error instanceof Error ? error.message : String(error),
      })
      return false
    }
  }

  async postComment(parentFullname: string, text: string): Promise<any> {
    if (!this.oauthClient) {
      throw new Error("OAuth client not initialized")
    }

    return await this.oauthClient.submitComment(parentFullname, text)
  }

  async vote(fullname: string, direction: 1 | 0 | -1): Promise<any> {
    if (!this.oauthClient) {
      throw new Error("OAuth client not initialized")
    }

    return await this.oauthClient.vote(fullname, direction)
  }

  private async storeEngagementMemory(post: any, decision: RedditEngagementDecision): Promise<void> {
    try {
      // Create properly typed content object
      const memoryContent = {
        text: `${decision.engagementType} on Reddit post: ${post.title}`,
        source: 'reddit',
        metadata: {
          type: 'reddit_engagement',
          postId: post.id,
          postTitle: post.title,
          subreddit: post.subreddit,
          engagementType: decision.engagementType,
          response: decision.responseContent || '',
          reason: decision.reason,
          postAuthor: post.author,
          postScore: post.score,
          timestamp: new Date().toISOString(),
        },
      }
      
      await db.insert(memoriesTable).values({
        agentId: this.agentData.id,
        roomId: `reddit_${post.subreddit}`,
        userId: `reddit_${post.author}`,
        content: memoryContent,
        embedding: null,
        unique: false,
        createdAt: new Date(),
      })
    } catch (error) {
      logger.error("Failed to store engagement memory", {
        agentId: this.agentData.id,
        postId: post.id,
        error: error instanceof Error ? error.message : String(error),
      })
    }
  }
  
  private async storeActionForApproval(post: any, decision: RedditEngagementDecision): Promise<void> {
    try {
      const inserted = await db.insert(actionsTable).values({
        agentId: this.agentData.id,
        client: 'reddit' as const,
        type: decision.engagementType === 'comment' ? 'comment' : 
              decision.engagementType === 'upvote' ? 'upvote' : 
              decision.engagementType === 'downvote' ? 'downvote' : 'comment',
        status: 'pending',
        data: decision.engagementType === 'comment' ? {
          client: 'reddit',
          type: 'comment' as const,
          subreddit: post.subreddit,
          parentId: post.name, // Use fullname (e.g., t3_abc123) for API calls
          text: decision.responseContent || '',
          content: decision.responseContent || '',
          parentPost: {
            id: post.id,
            name: post.name,
            title: post.title,
            subreddit: post.subreddit,
            author: post.author,
            permalink: post.permalink,
            url: `https://reddit.com${post.permalink}`,
            selftext: post.selftext || '',
            score: post.score || 0,
            num_comments: post.numComments || 0,
            created_utc: post.createdUtc || Date.now() / 1000,
          },
        } : decision.engagementType === 'upvote' ? {
          client: 'reddit',
          type: 'upvote' as const,
          subreddit: post.subreddit,
          targetId: post.name, // Use fullname for API calls
          targetFullname: post.name, // Explicitly add fullname
          direction: 1,
          targetType: 'post' as const,
          targetPost: {
            id: post.id,
            name: post.name,
            title: post.title,
            subreddit: post.subreddit,
            author: post.author,
            permalink: post.permalink,
            url: `https://reddit.com${post.permalink}`,
            selftext: post.selftext || '',
            score: post.score || 0,
            num_comments: post.numComments || 0,
            created_utc: post.createdUtc || Date.now() / 1000,
          },
        } : {
          client: 'reddit',
          type: 'downvote' as const,
          subreddit: post.subreddit,
          targetId: post.name, // Use fullname for API calls
          targetFullname: post.name,
          direction: -1,
          targetType: 'post' as const,
          targetPost: {
            id: post.id,
            name: post.name,
            title: post.title,
            subreddit: post.subreddit,
            author: post.author,
            permalink: post.permalink,
            url: `https://reddit.com${post.permalink}`,
            selftext: post.selftext || '',
            score: post.score || 0,
            num_comments: post.numComments || 0,
            created_utc: post.createdUtc || Date.now() / 1000,
          },
        },
        createdAt: new Date(),
      }).returning({ id: actionsTable.id })
      const actionId = inserted[0]?.id

      // Create a memory entry for approval context and cache mapping for feedback processing
      if (this.runtime && actionId) {
        const memoryContent = {
          text:
            decision.engagementType === 'comment'
              ? `Pending Reddit comment on r/${post.subreddit}: ${post.title}`
              : `Pending Reddit ${decision.engagementType} on r/${post.subreddit}: ${post.title}`,
          source: 'reddit',
          metadata: {
            type: 'reddit_pending_action',
            engagementType: decision.engagementType,
            subreddit: post.subreddit,
            postId: post.id,
            postTitle: post.title,
            response: decision.responseContent || '',
            timestamp: new Date().toISOString(),
          },
        }

        const mem = await db
          .insert(memoriesTable)
          .values({
            agentId: this.agentData.id,
            action: 'interaction',
            platform: 'reddit',
            content: JSON.stringify(memoryContent),
            embedding: null,
            unique: false,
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
      
      logger.info("Stored action for approval", {
        agentId: this.agentData.id,
        type: decision.engagementType,
        postId: post.id,
        postName: post.name,
        subreddit: post.subreddit,
      })
    } catch (error) {
      logger.error("Failed to store action for approval", {
        agentId: this.agentData.id,
        postId: post.id,
        error: error instanceof Error ? error.message : String(error),
      })
    }
  }
  
  private updateRateLimits(): void {
    const now = new Date()
    
    // Reset weekly limits if needed
    Object.keys(this.rateLimits).forEach(actionType => {
      const limit = this.rateLimits[actionType as keyof ActionRateLimits]
      if (now > limit.resetAt) {
        limit.count = 0
        limit.resetAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000)
      }
    })
  }
  
  private isRateLimited(): boolean {
    const settings = this.agentData.settings.settings
    
    // Check if any action type has hit its limit
    if (settings.commentBehavior !== 'disabled' && 
        this.rateLimits.comment.count >= this.rateLimits.comment.limit) {
      return true
    }
    
    if (settings.upvoteBehavior !== 'disabled' && 
        this.rateLimits.upvote.count >= this.rateLimits.upvote.limit) {
      return true
    }
    
    return false
  }
  
  private isActionRateLimited(actionType: string): boolean {
    const limit = this.rateLimits[actionType as keyof ActionRateLimits]
    if (!limit) return false
    
    return limit.count >= limit.limit
  }
  
  private incrementRateLimit(actionType: string): void {
    const limit = this.rateLimits[actionType as keyof ActionRateLimits]
    if (limit) {
      limit.count++
      this.lastActionTimestamps[actionType] = new Date()
    }
  }
  
  private getActionDelay(): number {
    // Random delay between 5-30 seconds
    return Math.floor(Math.random() * 25000) + 5000
  }
  
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms))
  }
}