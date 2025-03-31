/**
 * API Types for Squib
 *
 * This file contains all the type definitions for API requests and responses.
 */

// Common response type for all API calls
export interface ApiResponse<T> {
  success?: boolean
  message?: string
  error?: string
  agentId?: string
  data?: T
  id?: string
}

// Twitter Scraper Types
export interface TwitterScraperJobRequest {
  username: string
  websites?: string[]
}

export interface TwitterScraperJobResponse {
  jobId: string
  status?: string
}

export interface TwitterScraperJobStatus {
  state: "processing" | "completed" | "failed"
  progress: number
  result?: {
    data?: {
      character?: CharacterData
    }
  }
  error?: string
}

// User Agent Types
export interface UserAgentCreateRequest {
  name: string
  bio: string[]
  system: string
  lore: string[]
  postExamples: string[]
  messageExamples: Array<
    Array<{
      user: string
      content: string | { text: string }
    }>
  >
  adjectives: string[]
  knowledge: string[]
  topics: string[]
  style: {
    all: string[]
    chat: string[]
    post: string[]
  }
  modelProvider: string
  settings: {
    model: string
    POST_INTERVAL_MIN: string
    POST_INTERVAL_MAX: string
    TWITTER_USERNAME: string
    TWITTER_PASSWORD: string
    TWITTER_EMAIL: string
    TWITTER_DRY_RUN: string
  }
  clients: string[]
  plugins: unknown[]
  linkedin: string
  website: string
}

export interface UserAgentUpdateRequest extends UserAgentCreateRequest {
  // Add specific properties for updates
  agentId?: string
  status?: "active" | "paused" | "archived"
  lastModified?: string
}

export interface UserAgentStatusResponse {
  [agentId: string]: boolean
}

// Agent Types
export interface AgentCreateRequest {
  name: string
  description?: string
  modelProvider?: string
  settings?: Record<string, string>
  clients?: string[]
  plugins?: unknown[]
  linkedin?: string
  website?: string
}

// Tweet Types
export interface TweetActionResponse {
  success: boolean
  message?: string
}

// Character Types
export interface CharacterData {
  name: string
  bio: string[]
  system: string
  lore: string[]
  postExamples: string[]
  messageExamples?: Array<{
    user?: string
    content: string | { text: string }
  }>
  adjectives: string[]
  knowledge: string[]
  topics: string[]
  style?: {
    all?: string[]
    chat?: string[]
    post?: string[]
  }
  websites?: Array<{ url: string }>
}

// Helper type for transforming character data
export interface AgentDataStructure {
  name: string
  bio: string[]
  system: string
  lore: string[]
  postExamples: string[]
  messageExamples: Array<
    Array<{
      user: string
      content: string | { text: string }
    }>
  >
  adjectives: string[]
  knowledge: string[]
  topics: string[]
  style: {
    all: string[]
    chat: string[]
    post: string[]
  }
  modelProvider: string
  settings: {
    model: string
    POST_INTERVAL_MIN: string
    POST_INTERVAL_MAX: string
    TWITTER_USERNAME: string
    TWITTER_PASSWORD: string
    TWITTER_EMAIL: string
    TWITTER_DRY_RUN: string
  }
  clients: string[]
  plugins: unknown[]
  linkedin: string
  website: string
}
