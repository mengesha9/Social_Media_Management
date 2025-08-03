import { 
  TwitterCredentialsOAuth, 
  CreateTweetResponse, 
  TimelineResponse, 
  LikeResponse,
  createTweetResponseSchema,
  timelineResponseSchema,
  likeResponseSchema,
  mediaUploadResponseSchema
} from './types.js'
import { refreshAccessToken } from './oauth-flow.js'
import { TwitterQuotaManager } from './quota-manager.js'

// Security utility to redact sensitive tokens in logs
function redactToken(token: string | undefined): string {
  if (!token) return 'undefined'
  if (token.length <= 8) return '[REDACTED]'
  return `${token.substring(0, 4)}...[REDACTED]...${token.substring(token.length - 4)}`
}

export class TwitterOAuthClient {
  private accessToken: string
  private refreshToken?: string
  private expiresAt: Date
  private clientId: string
  private clientSecret: string
  private userId: string
  private quotaManager: TwitterQuotaManager
  private onTokenRefresh?: (tokens: { accessToken: string; refreshToken?: string; expiresAt: Date }) => Promise<void>
  private onAuthFailure?: (error: Error) => Promise<void>

  constructor(
    credentials: TwitterCredentialsOAuth,
    clientSecret: string,
    credentialsId: string,
    onTokenRefresh?: (tokens: { accessToken: string; refreshToken?: string; expiresAt: Date }) => Promise<void>,
    onAuthFailure?: (error: Error) => Promise<void>
  ) {
    this.accessToken = credentials.oauthData.accessToken
    this.refreshToken = credentials.oauthData.refreshToken
    // Ensure expiresAt is a Date object, not a string
    this.expiresAt = credentials.oauthData.expiresAt instanceof Date 
      ? credentials.oauthData.expiresAt 
      : new Date(credentials.oauthData.expiresAt)
    this.clientId = credentials.oauthData.clientId
    this.clientSecret = clientSecret
    this.userId = credentials.oauthData.userId
    this.quotaManager = new TwitterQuotaManager(credentialsId)
    this.onTokenRefresh = onTokenRefresh
    this.onAuthFailure = onAuthFailure
    
    // Load quota usage from database
    this.quotaManager.loadUsageFromDatabase().catch(error => {
      console.error('Failed to load quota usage from database:', error)
    })
    
    console.log('🔧 OAuth client initialized:', {
      credentialsId,
      hasAccessToken: !!this.accessToken,
      hasRefreshToken: !!this.refreshToken,
      expiresAt: this.expiresAt.toISOString(),
      expiresAtType: typeof this.expiresAt,
      isExpired: this.expiresAt <= new Date()
    })
  }

  async ensureValidToken(): Promise<void> {
    const now = new Date()
    const timeUntilExpiry = this.expiresAt.getTime() - now.getTime()
    
    // Token validation check (debug only)
    if (process.env.NODE_ENV === 'development' && process.env.OAUTH_DEBUG === 'true') {
      console.log('🔍 Token validation check:', {
        expiresAt: this.expiresAt.toISOString(),
        now: now.toISOString(),
        timeUntilExpiryMs: timeUntilExpiry,
        isExpired: timeUntilExpiry <= 0,
        hasRefreshToken: !!this.refreshToken
      })
    }
    
    if (this.expiresAt <= now) {
      if (!this.refreshToken) {
        throw new Error('Token expired and no refresh token available')
      }
      console.log('🔄 Refreshing expired token...')
      await this.refreshAccessTokenInternal()
    } else if (process.env.NODE_ENV === 'development' && process.env.OAUTH_DEBUG === 'true') {
      console.log('✅ Token is still valid')
    }
  }

  private async refreshAccessTokenInternal(): Promise<void> {
    try {
      console.log('🔄 Attempting to refresh token with:', {
        clientId: this.clientId,
        hasRefreshToken: !!this.refreshToken,
        refreshToken: redactToken(this.refreshToken),
        refreshTokenLength: this.refreshToken?.length
      })
      
      const tokens = await refreshAccessToken(this.clientId, this.clientSecret, this.refreshToken!)
      
      console.log('🔄 Token refresh response:', {
        hasAccessToken: !!tokens.access_token,
        hasRefreshToken: !!tokens.refresh_token,
        expiresIn: tokens.expires_in,
        newRefreshToken: redactToken(tokens.refresh_token),
        newRefreshTokenLength: tokens.refresh_token?.length
      })
      
      // Update tokens
      const oldRefreshToken = this.refreshToken
      this.accessToken = tokens.access_token
      if (tokens.refresh_token) {
        this.refreshToken = tokens.refresh_token
        console.log('🔄 Refresh token updated:', {
          oldToken: redactToken(oldRefreshToken),
          newToken: redactToken(this.refreshToken),
          tokensAreDifferent: oldRefreshToken !== this.refreshToken
        })
      } else {
        console.log('⚠️ No new refresh token provided in response')
      }
      this.expiresAt = new Date(Date.now() + tokens.expires_in * 1000)
      
      console.log('✅ Token refresh successful:', {
        newExpiresAt: this.expiresAt.toISOString(),
        timeUntilExpiry: this.expiresAt.getTime() - Date.now()
      })
      
      // Notify caller about token refresh
      if (this.onTokenRefresh) {
        console.log('🔄 Calling token refresh callback...')
        await this.onTokenRefresh({
          accessToken: this.accessToken,
          refreshToken: this.refreshToken,
          expiresAt: this.expiresAt
        })
        console.log('✅ Token refresh callback completed')
      } else {
        console.log('⚠️ No token refresh callback provided')
      }
    } catch (error) {
      console.error('❌ Token refresh failed:', error)
      console.error('❌ Token refresh error details:', {
        message: error instanceof Error ? error.message : 'Unknown error',
        refreshTokenProvided: !!this.refreshToken,
        clientIdProvided: !!this.clientId,
        clientSecretProvided: !!this.clientSecret
      })
      
      // Check if this is an invalid token error that requires re-authentication
      const errorMessage = error instanceof Error ? error.message : ''
      const lowerErrorMessage = errorMessage.toLowerCase()
      
      // Comprehensive OAuth error patterns that require re-authentication
      const oauthFailurePatterns = [
        'invalid',
        'expired', 
        'unauthorized',
        'revoked',
        'authentication failed',
        'token not found',
        'access denied',
        'forbidden',
        'invalid_token',
        'token_expired',
        'authorization_pending',
        'invalid_client',
        'invalid_grant'
      ]
      
      const requiresReauth = oauthFailurePatterns.some(pattern => 
        lowerErrorMessage.includes(pattern)
      )
      
      console.log('🔍 Checking if error requires re-authentication:', {
        errorMessage,
        lowerErrorMessage,
        requiresReauth,
        matchedPatterns: oauthFailurePatterns.filter(pattern => lowerErrorMessage.includes(pattern)),
        hasOnAuthFailure: !!this.onAuthFailure
      })
      
      if (requiresReauth) {
        console.error('🚨 OAuth tokens are completely invalid - re-authentication required')
        if (this.onAuthFailure) {
          console.log('🔄 Calling onAuthFailure callback...')
          try {
            await this.onAuthFailure(error instanceof Error ? error : new Error('OAuth authentication failed'))
            console.log('✅ onAuthFailure callback completed successfully')
          } catch (callbackError) {
            console.error('❌ Failed to handle auth failure:', callbackError)
          }
        } else {
          console.error('❌ No onAuthFailure callback available!')
        }
      } else {
        console.log('ℹ️ Error does not require re-authentication, skipping callback')
      }
      
      throw error
    }
  }

  async createTweet(text: string, mediaIds?: string[], replyToTweetId?: string, quoteTweetId?: string): Promise<CreateTweetResponse> {
    await this.ensureValidToken()
    
    // Check quota before making the request
    const quotaCheck = await this.quotaManager.checkQuota('write')
    if (!quotaCheck.allowed) {
      throw new Error(`Quota exceeded: ${quotaCheck.reason}`)
    }
    
    const tweetData: any = { text }
    
    if (mediaIds && mediaIds.length > 0) {
      tweetData.media = {
        media_ids: mediaIds
      }
    }
    
    if (replyToTweetId) {
      tweetData.reply = {
        in_reply_to_tweet_id: replyToTweetId
      }
    }
    
    if (quoteTweetId) {
      tweetData.quote_tweet_id = quoteTweetId
    }
    
    console.log('🐦 Creating tweet:', {
      endpoint: 'https://api.twitter.com/2/tweets',
      hasText: !!tweetData.text,
      hasMedia: !!(tweetData.media?.media_ids?.length),
      hasReply: !!tweetData.reply,
      hasQuote: !!tweetData.quote,
      token: redactToken(this.accessToken)
    })
    
    const response = await fetch('https://api.twitter.com/2/tweets', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.accessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(tweetData)
    })
    
    const data = await response.json()
    
    console.log('🐦 Tweet creation response:', {
      status: response.status,
      ok: response.ok,
      data: data
    })
    
    // Parse and sync with Twitter's rate limit headers
    const rateLimitInfo = this.quotaManager.parseRateLimitHeaders(response.headers)
    if (rateLimitInfo) {
      this.quotaManager.updateFromRateLimitHeaders(rateLimitInfo)
    }
    
    if (!response.ok) {
      throw new Error(`Create tweet failed: ${response.status} - ${data.detail || data.error || JSON.stringify(data)}`)
    }
    
    // Increment quota after successful request
    await this.quotaManager.incrementQuota('write')
    
    // Validate response schema and return typed data
    return createTweetResponseSchema.parse(data)
  }

  async likeTweet(tweetId: string, retryCount = 0): Promise<LikeResponse> {
    const maxRetries = 2
    
    try {
      await this.ensureValidToken()
      
      // Check quota before making the request
      const quotaCheck = await this.quotaManager.checkQuota('write')
      if (!quotaCheck.allowed) {
        throw new Error(`Quota exceeded: ${quotaCheck.reason}`)
      }
      
      console.log('🤍 Attempting to like tweet:', { tweetId, retryCount, maxRetries })
      
      const response = await fetch(`https://api.twitter.com/2/users/${this.userId}/likes`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.accessToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          tweet_id: tweetId
        })
      })
      
      const data = await response.json()
      
      console.log('🤍 Like tweet response:', {
        status: response.status,
        ok: response.ok,
        data: data,
        retryCount
      })
      
      if (!response.ok) {
        const errorMessage = data.detail || data.error || `HTTP ${response.status}`
        const error = new Error(`Like tweet failed: ${errorMessage}`)
        
        // Check if this is an OAuth error that should trigger re-authentication
        const lowerErrorMessage = errorMessage.toLowerCase()
        const oauthFailurePatterns = [
          'invalid', 'expired', 'unauthorized', 'revoked', 'authentication failed',
          'token not found', 'access denied', 'forbidden', 'invalid_token', 'token_expired'
        ]
        
        const isOAuthError = oauthFailurePatterns.some(pattern => 
          lowerErrorMessage.includes(pattern)
        )
        
        if (isOAuthError) {
          console.error('🚨 OAuth error detected in likeTweet:', { errorMessage, isOAuthError })
          if (this.onAuthFailure) {
            console.log('🔄 Triggering onAuthFailure from likeTweet...')
            try {
              await this.onAuthFailure(error)
              console.log('✅ onAuthFailure completed from likeTweet')
            } catch (callbackError) {
              console.error('❌ onAuthFailure failed in likeTweet:', callbackError)
            }
          }
          throw error // Don't retry OAuth errors
        }
        
        // Retry transient errors
        if (retryCount < maxRetries && (response.status === 429 || response.status >= 500)) {
          const delay = Math.pow(2, retryCount) * 1000 // Exponential backoff
          console.log(`⏳ Retrying like tweet in ${delay}ms (attempt ${retryCount + 1}/${maxRetries})`)
          await new Promise(resolve => setTimeout(resolve, delay))
          return this.likeTweet(tweetId, retryCount + 1)
        }
        
        throw error
      }
      
      // Increment quota after successful request
      await this.quotaManager.incrementQuota('write')
      
      console.log('✅ Successfully liked tweet:', { tweetId, retryCount })
      return likeResponseSchema.parse(data)
      
    } catch (error) {
      console.error('❌ Error in likeTweet:', { 
        tweetId, 
        retryCount, 
        error: error instanceof Error ? error.message : error 
      })
      throw error
    }
  }

  async unlikeTweet(tweetId: string): Promise<LikeResponse> {
    await this.ensureValidToken()
    
    const response = await fetch(`https://api.twitter.com/2/users/${this.userId}/likes/${tweetId}`, {
      method: 'DELETE',
      headers: {
        'Authorization': `Bearer ${this.accessToken}`
      }
    })
    
    const data = await response.json()
    
    if (!response.ok) {
      throw new Error(`Unlike tweet failed: ${data.detail || data.error || 'Unknown error'}`)
    }
    
    return likeResponseSchema.parse(data)
  }

  async retweet(tweetId: string): Promise<any> {
    await this.ensureValidToken()
    
    const response = await fetch(`https://api.twitter.com/2/users/${this.userId}/retweets`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.accessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        tweet_id: tweetId
      })
    })
    
    const data = await response.json()
    
    if (!response.ok) {
      throw new Error(`Retweet failed: ${data.detail || data.error || 'Unknown error'}`)
    }
    
    return data
  }

  async unretweet(tweetId: string): Promise<any> {
    await this.ensureValidToken()
    
    const response = await fetch(`https://api.twitter.com/2/users/${this.userId}/retweets/${tweetId}`, {
      method: 'DELETE',
      headers: {
        'Authorization': `Bearer ${this.accessToken}`
      }
    })
    
    const data = await response.json()
    
    if (!response.ok) {
      throw new Error(`Unretweet failed: ${data.detail || data.error || 'Unknown error'}`)
    }
    
    return data
  }

  async getHomeTimeline(maxResults: number = 10, paginationToken?: string): Promise<TimelineResponse> {
    await this.ensureValidToken()
    
    const params = new URLSearchParams({
      max_results: maxResults.toString(),
      'tweet.fields': 'created_at,author_id,public_metrics,conversation_id',
      'user.fields': 'username,name,profile_image_url',
      expansions: 'author_id'
    })

    if (paginationToken) {
      params.append('pagination_token', paginationToken)
    }
    
    const timelineUrl = `https://api.twitter.com/2/users/${this.userId}/timelines/reverse_chronological?${params}`
    
    // Timeline fetch details (debug only)
    if (process.env.NODE_ENV === 'development' && process.env.OAUTH_DEBUG === 'true') {
      console.log('📱 Fetching home timeline:', {
        userId: this.userId,
        url: timelineUrl,
        token: redactToken(this.accessToken)
      })
    }
    
    const response = await fetch(timelineUrl, {
      headers: {
        'Authorization': `Bearer ${this.accessToken}`
      }
    })
    
    const data = await response.json()
    
    // Timeline fetch response (debug only)
    if (process.env.NODE_ENV === 'development' && process.env.OAUTH_DEBUG === 'true') {
      console.log('📱 Timeline fetch response:', {
        status: response.status,
        ok: response.ok,
        dataKeys: Object.keys(data || {}),
        hasData: !!(data?.data?.length),
        tweetCount: data?.data?.length || 0
      })
    }
    
    // Parse and sync with Twitter's rate limit headers for read operations
    const rateLimitInfo = this.quotaManager.parseRateLimitHeaders(response.headers)
    if (rateLimitInfo) {
      this.quotaManager.updateFromRateLimitHeaders(rateLimitInfo)
    }
    
    if (!response.ok) {
      console.error('📱 Timeline fetch failed:', data)
      throw new Error(`Get home timeline failed: ${response.status} - ${data.detail || data.error || JSON.stringify(data)}`)
    }
    
    return timelineResponseSchema.parse(data)
  }

  async uploadMedia(mediaData: Buffer, mediaType: string): Promise<string> {
    await this.ensureValidToken()
    
    // Note: Media upload still uses v1.1 API
    const formData = new FormData()
    formData.append('media', new Blob([mediaData], { type: mediaType }))
    
    const response = await fetch('https://upload.twitter.com/1.1/media/upload.json', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.accessToken}`
      },
      body: formData
    })
    
    const data = await response.json()
    
    if (!response.ok) {
      throw new Error(`Media upload failed: ${data.error || 'Unknown error'}`)
    }
    
    const parsedData = mediaUploadResponseSchema.parse(data)
    return parsedData.media_id_string
  }

  async uploadMediaFromUrl(imageUrl: string): Promise<string> {
    await this.ensureValidToken()
    
    // Download the image first
    const imageResponse = await fetch(imageUrl)
    if (!imageResponse.ok) {
      throw new Error(`Failed to download image from URL: ${imageResponse.status}`)
    }
    
    const imageBuffer = Buffer.from(await imageResponse.arrayBuffer())
    
    // Determine media type from the response or URL
    let mediaType = imageResponse.headers.get('content-type') || 'image/jpeg'
    if (!mediaType.startsWith('image/')) {
      // Fallback based on URL extension
      if (imageUrl.includes('.png')) {
        mediaType = 'image/png'
      } else if (imageUrl.includes('.gif')) {
        mediaType = 'image/gif'
      } else if (imageUrl.includes('.webp')) {
        mediaType = 'image/webp'
      } else {
        mediaType = 'image/jpeg' // Default fallback
      }
    }
    
    return await this.uploadMedia(imageBuffer, mediaType)
  }

  async uploadMediaFromImageIds(imageIds: string[]): Promise<string[]> {
    if (!imageIds || imageIds.length === 0) {
      return []
    }

    // Note: This method would need database access which requires importing @squib/db
    // For now, we'll return empty array and handle this in the TwitterClient layer
    // TODO: Consider if OAuth client should have database access or if this should be handled elsewhere
    return []
  }

  getCurrentUserId(): string {
    return this.userId
  }

  getCurrentAccessToken(): string {
    return this.accessToken
  }

  getQuotaManager(): TwitterQuotaManager {
    return this.quotaManager
  }

  async getQuotaStats() {
    return this.quotaManager.getUsageStats()
  }

  async getRemainingQuota() {
    return this.quotaManager.getRemainingQuota()
  }
}