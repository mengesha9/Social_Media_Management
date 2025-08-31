import { RedditCredentialsOAuth } from '@squib/db'
import logger from '@squib/logger'
import { RedditTokens, RedditOAuthConfig } from './types.js'
import { refreshAccessToken } from './oauth-flow.js'

export class RedditOAuthClient {
  private credentials: RedditCredentialsOAuth
  private clientSecret: string
  private credentialsId: string
  private onTokenRefresh?: (tokens: RedditTokens) => Promise<void>
  private onAuthFailure?: (error: Error) => Promise<void>
  private userAgent: string

  constructor(
    credentials: RedditCredentialsOAuth,
    clientSecret: string,
    credentialsId: string,
    onTokenRefresh?: (tokens: RedditTokens) => Promise<void>,
    onAuthFailure?: (error: Error) => Promise<void>
  ) {
    this.credentials = credentials
    this.clientSecret = clientSecret
    this.credentialsId = credentialsId
    this.onTokenRefresh = onTokenRefresh
    this.onAuthFailure = onAuthFailure
    this.userAgent = process.env.REDDIT_USER_AGENT || 'Squib/1.0'
  }

  private async getValidAccessToken(): Promise<string> {
    // Check if token is expired or about to expire (within 5 minutes)
    const now = new Date()
    const expiryBuffer = new Date(now.getTime() + 5 * 60 * 1000) // 5 minutes buffer
    
    if (this.credentials.oauthData.expiresAt > expiryBuffer) {
      return this.credentials.oauthData.accessToken
    }

    // Token is expired or about to expire, refresh it
    try {
      logger.info('Refreshing Reddit access token', { 
        credentialsId: this.credentialsId,
        username: this.credentials.username 
      })

      const tokens = await refreshAccessToken(
        process.env.REDDIT_CLIENT_ID!,
        this.clientSecret,
        this.credentials.oauthData.refreshToken
      )

      // Update credentials
      this.credentials.oauthData = {
        ...this.credentials.oauthData,
        accessToken: tokens.accessToken,
        expiresAt: tokens.expiresAt
      }

      // Call the callback to persist the new tokens
      if (this.onTokenRefresh) {
        await this.onTokenRefresh(tokens)
      }

      return tokens.accessToken
    } catch (error) {
      logger.error('Failed to refresh Reddit access token', { 
        error,
        credentialsId: this.credentialsId 
      })
      
      if (this.onAuthFailure) {
        await this.onAuthFailure(error as Error)
      }
      
      throw error
    }
  }

  async makeRequest<T = any>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> {
    try {
      const accessToken = await this.getValidAccessToken()
      
      const response = await fetch(`https://oauth.reddit.com${endpoint}`, {
        ...options,
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'User-Agent': this.userAgent,
          ...options.headers
        }
      })

      if (!response.ok) {
        const errorText = await response.text()
        logger.error('Reddit API request failed', {
          endpoint,
          status: response.status,
          error: errorText
        })

        // Check for authentication errors
        if (response.status === 401 || response.status === 403) {
          const error = new Error('Reddit authentication failed')
          if (this.onAuthFailure) {
            await this.onAuthFailure(error)
          }
          throw error
        }

        throw new Error(`Reddit API error: ${response.status} ${errorText}`)
      }

      const data = await response.json()
      return data
    } catch (error) {
      logger.error('Reddit API request error', { 
        endpoint,
        error 
      })
      throw error
    }
  }

  async post(endpoint: string, body: any): Promise<any> {
    return this.makeRequest(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      body: new URLSearchParams(body).toString()
    })
  }

  async get(endpoint: string, params?: Record<string, string>): Promise<any> {
    const queryString = params ? `?${new URLSearchParams(params).toString()}` : ''
    return this.makeRequest(`${endpoint}${queryString}`, {
      method: 'GET'
    })
  }

  async getUserInfo() {
    return this.get('/api/v1/me')
  }

  async getSubreddit(subreddit: string) {
    return this.get(`/r/${subreddit}/about`)
  }

  async getSubredditRules(subreddit: string) {
    return this.get(`/r/${subreddit}/about/rules`)
  }

  async getSubredditPosts(subreddit: string, sort: string = 'hot', limit: number = 25) {
    return this.get(`/r/${subreddit}/${sort}`, { 
      limit: limit.toString(),
      raw_json: '1' // Prevents Reddit from HTML-encoding special characters
    })
  }

  async submitPost(subreddit: string, title: string, text?: string, url?: string) {
    const params: any = {
      sr: subreddit,
      title: title,
      api_type: 'json'
    }

    if (text) {
      params.kind = 'self'
      params.text = text
    } else if (url) {
      params.kind = 'link'
      params.url = url
    }

    return this.post('/api/submit', params)
  }

  async submitComment(parentFullname: string, text: string) {
    return this.post('/api/comment', {
      thing_id: parentFullname,
      text: text,
      api_type: 'json'
    })
  }

  async vote(fullname: string, direction: 1 | 0 | -1) {
    return this.post('/api/vote', {
      id: fullname,
      dir: direction.toString()
    })
  }
}