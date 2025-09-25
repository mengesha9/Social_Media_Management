import logger from "@squib/logger"
import { FullRedditAgent } from "../../types/agent"
import { AgentProxyConfig } from "../../utils/getAgentProxy"
import { RedditOAuthClient } from "@squib/reddit-oauth"
import { RedditCredentialsOAuth, actionsTable, db, eq, and, gte, sql, memoriesTable } from "@squib/db"
import { RedditPostDecision } from "./types"
import callLLM from "@squib/llm"
import { z } from "zod"

export class RedditPostClient {
  private agentData: FullRedditAgent
  private runtime?: any
  private oauthClient: RedditOAuthClient
  private proxyConfig: AgentProxyConfig
  private isRunning: boolean = false
  private postInterval?: NodeJS.Timeout
  private credentials: RedditCredentialsOAuth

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
    
    // Check weekly post limit
    const weeklyCount = await this.getWeeklyPostCount()
    if (weeklyCount >= settings.maxPostsPerWeek) {
      logger.info("Weekly post limit reached", {
        area: 'reddit',
        event: 'post_limit_reached',
        agentId: this.agentData.id,
        weeklyCount,
        limit: settings.maxPostsPerWeek,
      })
      return
    }

    // Generate post content
    const postDecision = await this.generatePost()
    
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

  private async generatePost(): Promise<RedditPostDecision> {
    const character = this.agentData.character
    const settings = this.agentData.settings.settings
    const targetSubreddits = settings.targetSubreddits

    // Pick a random subreddit from targets
    const subreddit = targetSubreddits[Math.floor(Math.random() * targetSubreddits.length)]

    // Build character context from bio and lore (like Twitter/LinkedIn agents do)
    const bioText = Array.isArray(character.bio) ? character.bio.join(" ") : character.bio
    const loreText = character.lore?.join(" ") || ""
    const characterContext = `${bioText} ${loreText}`.trim()

    const prompt = `You are ${character.name}, a Reddit user with the following persona:
${characterContext}

You want to create a post for r/${subreddit}.

Your areas of expertise: ${character.topics.join(', ')}

Generate an engaging post that:
1. Is relevant to the subreddit's topic
2. Provides value to the community (insights, questions, resources)
3. Matches your character's voice and expertise
4. Encourages constructive discussion
5. Follows typical Reddit posting conventions

The post can be either:
- A text post with valuable content
- A link post to relevant external content (if you have a specific URL to share)

Generate the post title and content.`

    const responseSchema = z.object({
      shouldPost: z.boolean(),
      subreddit: z.string(),
      title: z.string(),
      content: z.string().optional(),
      url: z.string().optional(),
      postType: z.enum(['text', 'link']),
      reason: z.string(),
      confidence: z.number().min(0).max(1),
    })

    try {
      const response = await callLLM<z.infer<typeof responseSchema>>(prompt, {
        apiKey: process.env.ANTHROPIC_API_KEY!,
        maxTokens: 1000,
        zodSchema: responseSchema,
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

      return response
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
      const result = await this.createPost(
        decision.subreddit,
        decision.title,
        decision.content,
        decision.url
      )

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

  async createPost(
    subreddit: string,
    title: string,
    text?: string,
    url?: string
  ): Promise<any> {
    return await this.oauthClient.submitPost(subreddit, title, text, url)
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