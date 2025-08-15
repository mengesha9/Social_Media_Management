import logger from "@squib/logger"
import { FullRedditAgent } from "../../types/agent"
import { AgentProxyConfig } from "../../utils/getAgentProxy"
import { RedditFetchClient } from "./fetch"
import { RedditOAuthClient } from "@squib/reddit-oauth"
import { RedditCredentialsOAuth, memoriesTable, actionsTable, db } from "@squib/db"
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

    // Initialize rate limits
    this.initializeRateLimits()
    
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

  private initializeRateLimits(): void {
    const settings = this.agentData.settings.settings
    const now = new Date()
    const weekStart = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000)
    
    // Set weekly limits
    this.rateLimits.comment = {
      count: 0,
      limit: settings.maxCommentsPerWeek,
      resetAt: weekStart,
    }
    this.rateLimits.upvote = {
      count: 0,
      limit: settings.maxUpvotesPerWeek,
      resetAt: weekStart,
    }
    this.rateLimits.downvote = {
      count: 0,
      limit: Math.floor(settings.maxUpvotesPerWeek * 0.1), // 10% of upvotes for downvotes
      resetAt: weekStart,
    }
  }
  
  private startEngagementLoop(): void {
    // Set interval based on engagement level and rate limits
    const engagementLevel = this.agentData.settings.settings.engagementLevel
    const settings = this.agentData.settings.settings
    
    // Calculate interval based on weekly limits to spread actions evenly
    const totalActionsPerWeek = settings.maxCommentsPerWeek + settings.maxUpvotesPerWeek
    const actionsPerDay = totalActionsPerWeek / 7
    const hoursPerAction = 24 / Math.max(actionsPerDay, 1)
    
    // Adjust based on engagement level
    const multiplier = engagementLevel === 'high' ? 0.5 : 
                      engagementLevel === 'medium' ? 1 : 2
    const intervalMs = Math.max(hoursPerAction * multiplier * 60 * 60 * 1000, 30 * 60 * 1000) // Min 30 minutes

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

    // Initial engagement with delay
    setTimeout(() => {
      this.performEngagementRound().catch(error => {
        logger.error("Error in initial Reddit engagement", {
          agentId: this.agentData.id,
          error: error instanceof Error ? error.message : String(error),
        })
      })
    }, 30000) // Wait 30 seconds for initial engagement
    
    logger.info("Reddit engagement loop started", {
      agentId: this.agentData.id,
      intervalMs,
      actionsPerDay,
      engagementLevel,
    })
  }

  private async performEngagementRound(): Promise<void> {
    const targetSubreddits = this.agentData.settings.settings.targetSubreddits
    const settings = this.agentData.settings.settings
    
    // Check rate limits before proceeding
    this.updateRateLimits()
    
    // Check if we've hit any limits
    if (this.isRateLimited()) {
      logger.info("Reddit engagement rate limited", {
        agentId: this.agentData.id,
        limits: this.rateLimits,
      })
      return
    }

    // Limit posts to process per round to avoid overwhelming
    const maxPostsPerRound = 3
    let processedPosts = 0

    for (const subreddit of targetSubreddits) {
      if (processedPosts >= maxPostsPerRound) break
      
      try {
        // Get hot posts from subreddit
        const { posts } = await this.fetchClient.getSubredditPosts(subreddit, 'hot', 5)

        for (const post of posts) {
          if (processedPosts >= maxPostsPerRound) break
          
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

    // Use LLM to analyze if we should engage
    const prompt = `You are ${character.name}, a Reddit user with the following persona:
${character.description}

You are browsing r/${context.subreddit} and found this post:
Title: ${context.postTitle}
Content: ${context.postContent || 'Link post'}
URL: ${context.postUrl || 'Text post'}
Score: ${context.postScore}
Comments: ${context.commentCount}

Based on your persona and expertise, should you engage with this post?
Consider:
1. Is this relevant to your interests and expertise?
2. Can you add valuable insight or perspective?
3. Is the discussion constructive and worth participating in?
4. Would engaging align with your character's personality?

Decide whether to comment, upvote, or skip this post.`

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
          this.incrementRateLimit('upvote')
          logger.info("Upvoted post on Reddit", {
            agentId: this.agentData.id,
            postId: post.id,
            subreddit: post.subreddit,
          })
          break

        case 'downvote':
          await this.vote(post.name, -1)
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
      await db.insert(actionsTable).values({
        agentId: this.agentData.id,
        type: decision.engagementType === 'comment' ? 'comment' : 
              decision.engagementType === 'upvote' ? 'like' : 'like',
        status: 'pending',
        data: {
          type: decision.engagementType,
          postId: post.id,
          postName: post.name,
          postTitle: post.title,
          subreddit: post.subreddit,
          content: decision.responseContent || null,
          postUrl: `https://reddit.com${post.permalink}`,
        },
        metadata: {
          reason: decision.reason,
          confidence: decision.confidence,
          postAuthor: post.author,
          postScore: post.score,
        },
        createdAt: new Date(),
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