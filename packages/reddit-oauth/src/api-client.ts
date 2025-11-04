import logger from '@squib/logger'
import { RedditPost, RedditComment, SubredditInfo } from './types.js'

interface RateLimitInfo {
  remaining: number
  reset: Date
  used: number
}

export class RedditAPIClient {
  private rateLimitInfo: RateLimitInfo = {
    remaining: 60,
    reset: new Date(Date.now() + 60000),
    used: 0
  }
  private requestQueue: Array<() => Promise<any>> = []
  private isProcessingQueue = false

  constructor(private makeRequest: (endpoint: string, options?: RequestInit) => Promise<any>) {}

  private async checkRateLimit(): Promise<void> {
    const now = new Date()
    
    // Reset rate limit if the window has passed
    if (now >= this.rateLimitInfo.reset) {
      this.rateLimitInfo = {
        remaining: 60,
        reset: new Date(now.getTime() + 60000),
        used: 0
      }
    }

    // If we've hit the rate limit, wait until reset
    if (this.rateLimitInfo.remaining <= 0) {
      const waitTime = this.rateLimitInfo.reset.getTime() - now.getTime()
      logger.warn('Reddit rate limit reached, waiting', {
        waitTime,
        resetAt: this.rateLimitInfo.reset
      })
      await new Promise(resolve => setTimeout(resolve, waitTime))
      
      // Reset after waiting
      this.rateLimitInfo = {
        remaining: 60,
        reset: new Date(Date.now() + 60000),
        used: 0
      }
    }
  }

  private async executeWithRateLimit<T>(fn: () => Promise<T>): Promise<T> {
    await this.checkRateLimit()
    
    try {
      const result = await fn()
      
      // Update rate limit
      this.rateLimitInfo.remaining--
      this.rateLimitInfo.used++
      
      return result
    } catch (error) {
      // If we get a 429 (rate limit), update our tracking
      if (error instanceof Error && error.message.includes('429')) {
        this.rateLimitInfo.remaining = 0
        logger.warn('Reddit rate limit hit (429 response)')
      }
      throw error
    }
  }

  async getSubredditInfo(subreddit: string): Promise<SubredditInfo> {
    return this.executeWithRateLimit(async () => {
      const data = await this.makeRequest(`/r/${subreddit}/about`)
      const subredditData = data.data
      
      return {
        displayName: subredditData.display_name,
        displayNamePrefixed: subredditData.display_name_prefixed,
        title: subredditData.title,
        publicDescription: subredditData.public_description,
        description: subredditData.description,
        subscribers: subredditData.subscribers,
        activeUserCount: subredditData.active_user_count || 0,
        created: subredditData.created,
        createdUtc: subredditData.created_utc,
        over18: subredditData.over18,
        rules: []
      }
    })
  }

  async getSubredditRules(subreddit: string): Promise<any> {
    return this.executeWithRateLimit(async () => {
      const data = await this.makeRequest(`/r/${subreddit}/about/rules`)
      return data.rules || []
    })
  }

  async getSubredditFeed(
    subreddit: string, 
    sort: 'hot' | 'new' | 'top' | 'rising' = 'hot',
    limit: number = 25,
    after?: string
  ): Promise<{ posts: RedditPost[], after: string | null }> {
    return this.executeWithRateLimit(async () => {
      const params: any = {
        limit: limit.toString(),
        raw_json: '1'
      }
      
      if (after) {
        params.after = after
      }
      
      const queryString = new URLSearchParams(params).toString()
      const data = await this.makeRequest(`/r/${subreddit}/${sort}?${queryString}`)
      
      const posts: RedditPost[] = data.data.children.map((child: any) => {
        const post = child.data
        return {
          id: post.id,
          name: post.name,
          title: post.title,
          selftext: post.selftext,
          url: post.url,
          subreddit: post.subreddit,
          subredditNamePrefixed: post.subreddit_name_prefixed,
          author: post.author,
          score: post.score,
          numComments: post.num_comments,
          created: post.created,
          createdUtc: post.created_utc,
          over18: post.over_18,
          spoiler: post.spoiler,
          locked: post.locked,
          stickied: post.stickied,
          permalink: post.permalink
        }
      })
      
      return {
        posts,
        after: data.data.after
      }
    })
  }

  async getPostComments(
    subreddit: string,
    postId: string,
    limit: number = 100
  ): Promise<RedditComment[]> {
    return this.executeWithRateLimit(async () => {
      const data = await this.makeRequest(
        `/r/${subreddit}/comments/${postId}?limit=${limit}&raw_json=1`
      )
      
      // Reddit returns two listings: [post, comments]
      if (!data || data.length < 2) {
        return []
      }
      
      const commentsListing = data[1]
      const comments: RedditComment[] = []
      
      const extractComments = (children: any[]) => {
        for (const child of children) {
          if (child.kind === 't1') {
            const comment = child.data
            comments.push({
              id: comment.id,
              name: comment.name,
              body: comment.body,
              author: comment.author,
              score: comment.score,
              created: comment.created,
              createdUtc: comment.created_utc,
              subreddit: comment.subreddit,
              parentId: comment.parent_id,
              linkId: comment.link_id,
              permalink: comment.permalink
            })
            
            // Recursively extract replies
            if (comment.replies && comment.replies.data && comment.replies.data.children) {
              extractComments(comment.replies.data.children)
            }
          }
        }
      }
      
      if (commentsListing.data && commentsListing.data.children) {
        extractComments(commentsListing.data.children)
      }
      
      return comments
    })
  }

  async searchSubreddits(query: string, limit: number = 10): Promise<any[]> {
    return this.executeWithRateLimit(async () => {
      const params = new URLSearchParams({
        q: query,
        type: 'sr',
        limit: limit.toString()
      })
      
      const data = await this.makeRequest(`/subreddits/search?${params.toString()}`)
      return data.data.children.map((child: any) => child.data)
    })
  }

  getRateLimitStatus(): RateLimitInfo {
    return { ...this.rateLimitInfo }
  }
}