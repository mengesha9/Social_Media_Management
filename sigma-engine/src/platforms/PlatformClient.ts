export interface PlatformCredentials {
  [key: string]: any
}

export interface PostContent {
  text: string
  mediaUrls?: string[]
  metadata?: Record<string, any>
}

export interface PlatformPost {
  id: string
  text: string
  authorId: string
  createdAt: Date
  likes?: number
  shares?: number
  replies?: number
  url?: string
  metadata?: Record<string, any>
}

export interface PlatformUser {
  id: string
  username: string
  displayName: string
  bio?: string
  followersCount?: number
  followingCount?: number
  verified?: boolean
  metadata?: Record<string, any>
}

export interface TimelineOptions {
  count?: number
  sinceId?: string
  maxId?: string
  includeReplies?: boolean
}

export interface SearchOptions {
  query: string
  count?: number
  resultType?: "recent" | "popular" | "mixed"
  since?: Date
  until?: Date
}

export abstract class PlatformClient {
  protected isAuthenticated: boolean = false

  // Authentication
  abstract authenticate(): Promise<boolean>
  abstract isValid(): Promise<boolean>

  // Lifecycle methods
  abstract start(): Promise<void>
  abstract stop(): Promise<void>

  isAuthenticatedStatus(): boolean {
    return this.isAuthenticated
  }
}
