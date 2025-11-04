import logger from "@squib/logger"
import { FullRedditAgent } from "../../types/agent"
import { AgentProxyConfig } from "../../utils/getAgentProxy"
import { RedditAPIClient, RedditPost, RedditComment, SubredditInfo } from "@squib/reddit-oauth"
import { RedditCredentialsOAuth } from "@squib/db"

export class RedditFetchClient {
  private agentData: FullRedditAgent
  private runtime?: any
  private proxyConfig: AgentProxyConfig
  private apiClient?: RedditAPIClient
  private isRunning: boolean = false
  private fetchInterval?: NodeJS.Timeout
  private credentials: RedditCredentialsOAuth

  constructor(agentData: FullRedditAgent, runtime?: any, proxyConfig?: AgentProxyConfig) {
    this.agentData = agentData
    this.runtime = runtime
    this.proxyConfig = proxyConfig || { enabled: false }
    this.credentials = agentData.credentials.data as RedditCredentialsOAuth
  }

  setAPIClient(apiClient: RedditAPIClient) {
    this.apiClient = apiClient
  }

  async start(): Promise<void> {
    if (this.isRunning) {
      logger.warn("Reddit fetch client already running", {
        area: 'reddit',
        event: 'fetch_start_duplicate',
        agentId: this.agentData.id,
      })
      return
    }

    this.isRunning = true
    logger.info("Starting Reddit fetch client", {
      area: 'reddit',
      event: 'fetch_start',
      agentId: this.agentData.id,
      targetSubreddits: this.agentData.settings.settings.targetSubreddits,
    })

    // Start periodic fetching
    this.startFetchLoop()
  }

  async stop(): Promise<void> {
    this.isRunning = false
    if (this.fetchInterval) {
      clearInterval(this.fetchInterval)
      this.fetchInterval = undefined
    }

    logger.info("Reddit fetch client stopped", {
      area: 'reddit',
      event: 'fetch_stop',
      agentId: this.agentData.id,
    })
  }

  private startFetchLoop(): void {
    // Adjust fetch interval based on engagement level
    const engagementLevel = this.agentData.settings.settings.engagementLevel
    let fetchIntervalMs: number
    
    switch (engagementLevel) {
      case 'high':
        fetchIntervalMs = 5 * 60 * 1000 // 5 minutes for high engagement
        break
      case 'medium':
        fetchIntervalMs = 10 * 60 * 1000 // 10 minutes for medium engagement
        break
      case 'low':
      default:
        fetchIntervalMs = 15 * 60 * 1000 // 15 minutes for low engagement
        break
    }

    this.fetchInterval = setInterval(async () => {
      if (!this.isRunning) return

      try {
        await this.fetchTargetSubreddits()
      } catch (error) {
        logger.error("Error in Reddit fetch loop", {
          area: 'reddit',
          event: 'fetch_tick_error',
          agentId: this.agentData.id,
          error: error instanceof Error ? error.message : String(error),
        })
      }
    }, fetchIntervalMs)

    logger.info("Reddit fetch loop configured", {
      area: 'reddit',
      event: 'fetch_configured',
      agentId: this.agentData.id,
      engagementLevel,
      fetchIntervalMs,
      fetchIntervalMinutes: fetchIntervalMs / (60 * 1000),
      targetSubreddits: this.agentData.settings.settings.targetSubreddits,
    })
    
    // Initial fetch
    this.fetchTargetSubreddits().catch(error => {
      logger.error("Error in initial Reddit fetch", {
        area: 'reddit',
        event: 'fetch_initial_error',
        agentId: this.agentData.id,
        error: error instanceof Error ? error.message : String(error),
      })
    })
  }

  private async fetchTargetSubreddits(): Promise<void> {
    if (!this.apiClient) {
      logger.warn("Reddit API client not initialized", {
        area: 'reddit',
        event: 'fetch_missing_api_client',
        agentId: this.agentData.id,
      })
      return
    }

    const targetSubreddits = this.agentData.settings.settings.targetSubreddits

    for (const subreddit of targetSubreddits) {
      try {
        logger.info("Fetching subreddit content", {
          area: 'reddit',
          event: 'fetch_subreddit_begin',
          agentId: this.agentData.id,
          subreddit,
        })

        // Fetch subreddit info
        const subredditInfo = await this.getSubredditInfo(subreddit)
        
        // Fetch subreddit posts
        const posts = await this.getSubredditPosts(subreddit, 'hot', 25)

        logger.info("Fetched subreddit content", {
          area: 'reddit',
          event: 'fetch_subreddit_success',
          agentId: this.agentData.id,
          subreddit,
          postCount: posts.posts.length,
          subscribers: subredditInfo.subscribers,
        })

        // Process posts for potential engagement
        if (this.runtime) {
          await this.runtime.processSubredditContent({
            subreddit,
            subredditInfo,
            posts: posts.posts,
          })
        }
      } catch (error) {
        logger.error("Failed to fetch subreddit", {
          area: 'reddit',
          event: 'fetch_subreddit_failed',
          agentId: this.agentData.id,
          subreddit,
          error: error instanceof Error ? error.message : String(error),
        })
      }
    }
  }

  async getSubredditInfo(subreddit: string): Promise<SubredditInfo> {
    if (!this.apiClient) {
      throw new Error("Reddit API client not initialized")
    }

    try {
      const info = await this.apiClient.getSubredditInfo(subreddit)
      
      // Also fetch rules
      try {
        const rules = await this.apiClient.getSubredditRules(subreddit)
        info.rules = rules
      } catch (error) {
        logger.warn("Failed to fetch subreddit rules", {
          area: 'reddit',
          event: 'fetch_rules_failed',
          agentId: this.agentData.id,
          subreddit,
          error: error instanceof Error ? error.message : String(error),
        })
      }

      return info
    } catch (error) {
      logger.error("Failed to get subreddit info", {
        area: 'reddit',
        event: 'fetch_info_failed',
        agentId: this.agentData.id,
        subreddit,
        error: error instanceof Error ? error.message : String(error),
      })
      throw error
    }
  }

  async getSubredditPosts(
    subreddit: string,
    sort: 'hot' | 'new' | 'top' | 'rising' = 'hot',
    limit: number = 25,
    after?: string
  ): Promise<{ posts: RedditPost[], after: string | null }> {
    if (!this.apiClient) {
      throw new Error("Reddit API client not initialized")
    }

    try {
      const result = await this.apiClient.getSubredditFeed(subreddit, sort, limit, after)
      
      logger.info("Fetched subreddit posts", {
        area: 'reddit',
        event: 'fetch_posts_success',
        agentId: this.agentData.id,
        subreddit,
        sort,
        count: result.posts.length,
        hasMore: !!result.after,
      })

      return result
    } catch (error) {
      logger.error("Failed to get subreddit posts", {
        area: 'reddit',
        event: 'fetch_posts_failed',
        agentId: this.agentData.id,
        subreddit,
        sort,
        error: error instanceof Error ? error.message : String(error),
      })
      throw error
    }
  }

  async getPostComments(
    subreddit: string,
    postId: string,
    limit: number = 100
  ): Promise<RedditComment[]> {
    if (!this.apiClient) {
      throw new Error("Reddit API client not initialized")
    }

    try {
      const comments = await this.apiClient.getPostComments(subreddit, postId, limit)
      
      logger.info("Fetched post comments", {
        area: 'reddit',
        event: 'fetch_comments_success',
        agentId: this.agentData.id,
        subreddit,
        postId,
        count: comments.length,
      })

      return comments
    } catch (error) {
      logger.error("Failed to get post comments", {
        area: 'reddit',
        event: 'fetch_comments_failed',
        agentId: this.agentData.id,
        subreddit,
        postId,
        error: error instanceof Error ? error.message : String(error),
      })
      throw error
    }
  }

  async searchSubreddits(query: string, limit: number = 10): Promise<any[]> {
    if (!this.apiClient) {
      throw new Error("Reddit API client not initialized")
    }

    try {
      const results = await this.apiClient.searchSubreddits(query, limit)
      
      logger.info("Searched subreddits", {
        area: 'reddit',
        event: 'search_subreddits_success',
        agentId: this.agentData.id,
        query,
        resultCount: results.length,
      })

      return results
    } catch (error) {
      logger.error("Failed to search subreddits", {
        area: 'reddit',
        event: 'search_subreddits_failed',
        agentId: this.agentData.id,
        query,
        error: error instanceof Error ? error.message : String(error),
      })
      throw error
    }
  }

  getRateLimitStatus() {
    if (!this.apiClient) {
      return null
    }
    return this.apiClient.getRateLimitStatus()
  }
}