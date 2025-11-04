# Reddit Integration - Codebase Alignment Guide

## Overview
This document ensures the Reddit integration follows existing Squib codebase patterns, standards, and conventions. All implementations must align with the established patterns from Twitter and LinkedIn integrations.

## Package Structure & Imports

### Core Package Dependencies
```typescript
// Standard imports pattern used across all platform clients
import logger from "@squib/logger"
import { db, eq, and, desc, sql } from "@squib/db"
import callLLM from "@squib/llm"
import { z } from "zod"
```

### Workspace Packages to Use
- **@squib/logger** - Centralized logging with BetterStack integration
- **@squib/db** - Drizzle ORM with all schemas
- **@squib/llm** - LLM integration with Zod validation
- **@squib/encryption** - Token encryption/decryption (for Reddit tokens)

## Database Schema Alignment

### 1. Enum Updates (`packages/db/src/schema/shared/enums-schema.ts`)
```typescript
// Current
export const agentClientEnum = pgEnum("agent_client", ["twitter", "linkedin"])

// Updated for Reddit
export const agentClientEnum = pgEnum("agent_client", ["twitter", "linkedin", "reddit"])
```

### 2. Credentials Schema (`packages/db/src/schema/sigma/sigma-schema.ts`)
Following the pattern of `TwitterCredentialsOAuth` and `LinkedInCredentials`:

```typescript
export type RedditCredentialsOAuth = {
  client: "reddit"
  username: string
  email: string
  oauthData: {
    clientId: string
    userId: string // Reddit user ID
    accessToken: string
    refreshToken: string
    expiresAt: Date
    scope: string
    userAgent: string // Reddit-specific requirement
  }
}
```

### 3. Settings Schema
Following `TwitterAgentSettings` and `LinkedinAgentSettings` patterns:

```typescript
export type RedditAgentSettings = {
  client: "reddit"
  postBehavior: BehaviorEnum    // "auto" | "approval" | "disabled"
  commentBehavior: BehaviorEnum
  upvoteBehavior: BehaviorEnum
  maxPostsPerWeek: number
  maxCommentsPerWeek: number
  maxUpvotesPerWeek: number
  canPostImages: boolean
  
  // Reddit-specific
  targetSubreddits: string[]
  karmaTargets: {
    beginner: string[]
    primary: string[]
  }
  minKarmaToEngage: number
  avoidNSFW: boolean
}
```

### 4. Union Type Updates
```typescript
export const AgentCredentials = z.union([
  TwitterCredentialsOAuth,
  LinkedInCredentials,
  RedditCredentialsOAuth // Add to union
])

export const AgentSettings = z.union([
  TwitterAgentSettings,
  LinkedinAgentSettings,
  RedditAgentSettings // Add to union
])
```

## OAuth Implementation Pattern

### Package Structure (`packages/reddit-oauth/`)
Following `packages/twitter-oauth/` structure:

```typescript
// src/index.ts
export { RedditOAuthClient } from './client'
export { generateAuthorizationUrl, exchangeCodeForTokens, refreshAccessToken } from './oauth-flow'
export type { RedditTokens, RedditUserInfo } from './types'

// src/client.ts
export class RedditOAuthClient {
  constructor(
    credentials: RedditCredentialsOAuth,
    clientSecret: string,
    credentialsId: string,
    onTokenRefresh?: (tokens: RedditTokens) => Promise<void>,
    onAuthFailure?: (error: Error) => Promise<void>
  ) {
    // Follow TwitterOAuthClient pattern
  }
}
```

## Platform Client Architecture

### 1. Client Structure (`sigma-engine/src/platforms/reddit/`)

#### client.ts - Main Client (Following TwitterClient pattern)
```typescript
import logger from "@squib/logger"
import { PlatformClient } from "../PlatformClient"
import {
  actionsTable,
  agentsTable,
  db,
  eq,
  InferSelectModel,
  RedditActionData,
  RedditAgentSettings,
  RedditCredentialsOAuth
} from "@squib/db"
import { FullRedditAgent } from "../../types/agent"
import { RedditOAuthClient } from "@squib/reddit-oauth"

export class RedditClient extends PlatformClient {
  private credentials: RedditCredentialsOAuth
  private settings: RedditAgentSettings
  private agentData: FullRedditAgent
  private oauthClient!: RedditOAuthClient
  private fetchClient: RedditFetchClient
  private interactionClient: RedditInteractionClient
  private postClient!: RedditPostClient
  private runtime?: any

  constructor(
    agentData: FullRedditAgent, 
    runtime?: any, 
    proxyConfig?: AgentProxyConfig,
    databaseScheduler?: any
  ) {
    super()
    this.agentData = agentData
    this.credentials = agentData.credentials.data as RedditCredentialsOAuth
    this.settings = agentData.settings.settings
    this.runtime = runtime
    
    // Initialize clients following Twitter pattern
    this.fetchClient = new RedditFetchClient(agentData, runtime)
    this.interactionClient = new RedditInteractionClient(
      agentData,
      runtime,
      this.fetchClient
    )
  }

  async start(): Promise<void> {
    await this.initializeOAuthClient()
    await this.postClient.initialize()
    await this.interactionClient.initialize()
    
    // Start engagement loop
    await this.interactionClient.startEngagementLoop()
    
    // Setup posting schedule if enabled
    if (this.settings.postBehavior !== "disabled") {
      await this.postClient.setupPostingSchedule()
    }
    
    logger.info(`Reddit agent ${this.agentData.id} started successfully`)
  }
}
```

#### interaction.ts - Engagement Client (Following TwitterInteractionClient pattern)
```typescript
import logger from "@squib/logger"
import { FullRedditAgent } from "../../types/agent"
import {
  RedditAction,
  RedditActionData,
  RedditAgentSettings,
  RedditCredentialsOAuth,
  actionsTable,
  db,
  eq,
  sql
} from "@squib/db"
import { MemoryAdapter } from "../../memory/MemoryAdapter"
import callLLM from "@squib/llm"
import { z } from "zod"
import { ANTHROPIC_KEY } from "../../index"
import { CONFIG } from "../../config"
import { NotificationService } from "../../services/notification-service"

// Zod schemas following Twitter pattern
const redditActionSchema = z.object({
  action: z.enum(["comment", "upvote", "skip"]),
  score: z.number().min(0).max(10),
  reasoning: z.string(),
  content: z.string().max(180).optional(),
  confidence: z.number().min(0).max(10),
  anxiety: z.number().min(0).max(10)
})

export class RedditInteractionClient {
  private agentData: FullRedditAgent
  private agentSettings: RedditAgentSettings
  private memoryAdapter: MemoryAdapter | null = null
  private notificationService: NotificationService
  private runtime: SigmaRuntime
  private engagementInterval: NodeJS.Timeout | null = null

  constructor(
    agentData: FullRedditAgent,
    runtime: SigmaRuntime,
    fetchClient: RedditFetchClient
  ) {
    this.agentData = agentData
    this.agentSettings = agentData.settings.settings
    this.runtime = runtime
    this.notificationService = new NotificationService()
  }

  async initialize(): Promise<void> {
    try {
      this.memoryAdapter = new MemoryAdapter()
      logger.info("Memory system initialized for Reddit interaction client")
    } catch (error) {
      logger.error("Failed to initialize memory system:", error)
    }
  }

  async startEngagementLoop(): Promise<void> {
    // Run every hour based on settings
    const intervalMs = 60 * 60 * 1000 // 1 hour
    
    this.engagementInterval = setInterval(async () => {
      try {
        await this.executeHourlyEngagement()
      } catch (error) {
        logger.error("Reddit engagement error:", error)
      }
    }, intervalMs)
    
    // Run immediately
    await this.executeHourlyEngagement()
  }
}
```

#### post.ts - Post Creation (Following TwitterPostClient pattern)
```typescript
import logger from "@squib/logger"
import {
  actionsTable,
  charactersTable,
  db,
  eq,
  RedditAgentSettings,
  RedditPostContent,
  agentMetricsTable
} from "@squib/db"
import { MemoryAdapter } from "../../memory/MemoryAdapter"
import callLLM from "@squib/llm"
import { z } from "zod"
import { ANTHROPIC_KEY } from "../../index"
import { CONFIG } from "../../config"
import { NotificationService } from "../../services/notification-service"
import { FullRedditAgent } from "../../types/agent"

const redditPostSchema = z.object({
  title: z.string().max(300),
  content: z.string(),
  subreddit: z.string(),
  type: z.enum(["text", "link"]),
  reasoning: z.string()
})

export class RedditPostClient {
  private postingInterval: NodeJS.Timeout | null = null
  private agentData: FullRedditAgent
  private agentSettings: RedditAgentSettings
  private isPosting: boolean = false
  private runtime: SigmaRuntime
  private memoryAdapter: MemoryAdapter | null = null
  private notificationService: NotificationService

  constructor(
    agentData: FullRedditAgent,
    runtime: SigmaRuntime,
    oauthClient: RedditOAuthClient
  ) {
    this.agentData = agentData
    this.agentSettings = agentData.settings.settings
    this.runtime = runtime
    this.notificationService = new NotificationService()
  }

  async initialize(): Promise<void> {
    try {
      this.memoryAdapter = new MemoryAdapter()
      logger.info("Memory system initialized for Reddit post client")
    } catch (error) {
      logger.error("Failed to initialize memory system:", error)
    }
  }

  async createPost(): Promise<RedditPost | null> {
    if (this.isPosting) {
      logger.warn("Skipping Reddit post - already posting")
      return null
    }
    this.isPosting = true

    try {
      logger.info("Creating Reddit post")
      
      // Generate post following Twitter pattern
      const { post, memoryId, thought } = await this.handleCreatePost()
      
      if (this.agentSettings.postBehavior === "auto") {
        const posted = await this.sendPostToReddit(post)
        
        await db.insert(actionsTable).values({
          agentId: this.agentData.id,
          client: "reddit",
          type: "post",
          status: "approved",
          data: {
            client: "reddit",
            type: "post",
            content: post,
            posted: posted,
            thought: thought
          }
        })
        
        await this.updateMetrics()
      }
      
      return post
    } finally {
      this.isPosting = false
    }
  }
}
```

## LLM Integration Pattern

### Using @squib/llm with Zod Validation
All LLM calls must follow this pattern:

```typescript
import callLLM from "@squib/llm"
import { z } from "zod"
import { ANTHROPIC_KEY } from "../../index"

// Define schema
const responseSchema = z.object({
  field1: z.string(),
  field2: z.number(),
  // etc...
})

// Make LLM call
const response = await callLLM<z.infer<typeof responseSchema>>(prompt, {
  apiKey: ANTHROPIC_KEY,
  maxTokens: 1000,
  maxTimeout: 30000,
  zodSchema: responseSchema
})

if (!response) {
  logger.error("LLM call failed")
  return null
}
```

## Memory Integration Pattern

### Following Twitter's Memory Pattern
```typescript
import { MemoryAdapter } from "../../memory/MemoryAdapter"

// Store interaction
await this.memoryAdapter?.createMemory({
  agentId: this.agentData.id,
  content: action.content,
  action: "reddit_comment",
  platform: "reddit",
  platformId: post.id,
  targetUserId: post.author,
  tags: ["subreddit:" + subreddit],
  status: "executed"
})

// Retrieve relevant memories
const memories = await this.memoryAdapter?.searchMemories({
  agentId: this.agentData.id,
  platform: "reddit",
  tags: ["subreddit:" + subreddit],
  limit: 10
})
```

## Logging Standards

### Use @squib/logger Consistently
```typescript
import logger from "@squib/logger"

// Info level for normal operations
logger.info("Reddit agent started", {
  agentId: this.agentData.id,
  userId: this.agentData.userId
})

// Error with context
logger.error("Failed to create post", {
  context: "RedditPostClient.createPost",
  agentId: this.agentData.id,
  error: error instanceof Error ? error.message : String(error),
  stack: error instanceof Error ? error.stack : undefined,
  timestamp: new Date().toISOString()
})

// Warning for non-critical issues
logger.warn("Rate limit approaching", {
  remaining: rateLimitRemaining,
  resetAt: rateLimitReset
})
```

## Frontend Integration Alignment

### 1. Mutations Pattern (`frontend/mutations/agent/`)
Following existing patterns:

```typescript
// frontend/mutations/agent/settings/updateRedditAgentBehavior.ts
"use server"
import { db, eq, agentsTable } from "@squib/db"
import logger from "@squib/logger"

export async function updateRedditAgentBehavior(
  agentId: string,
  settings: RedditAgentSettings
) {
  try {
    const [updated] = await db
      .update(agentsTable)
      .set({ settings: { settings } })
      .where(eq(agentsTable.id, agentId))
      .returning()
    
    return { data: updated, error: null }
  } catch (error) {
    logger.error("Failed to update Reddit settings", error)
    return { data: null, error: "Failed to update settings" }
  }
}
```

### 2. API Routes Pattern (`frontend/app/api/auth/reddit/`)
```typescript
// oauth/route.ts - Following Twitter OAuth pattern
import { NextResponse } from "next/server"
import { cookies } from "next/headers"
import { generateAuthorizationUrl } from "@squib/reddit-oauth"
import crypto from "crypto"

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const credentialsId = searchParams.get("credentialsId")
  
  const state = crypto.randomBytes(32).toString("hex")
  const codeVerifier = crypto.randomBytes(32).toString("base64url")
  
  // Follow Twitter's cookie pattern
  cookies().set("reddit_oauth_state", state, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    maxAge: 60 * 10
  })
  
  const authUrl = await generateAuthorizationUrl({
    clientId: process.env.REDDIT_CLIENT_ID!,
    redirectUri: `${process.env.NEXT_PUBLIC_APP_URL}/api/auth/reddit/callback`,
    scopes: ["identity", "submit", "read", "vote", "subscribe", "mysubreddits"],
    state
  })
  
  return NextResponse.redirect(authUrl)
}
```

## Runtime Integration

### Update SigmaRuntime (`sigma-engine/src/core/SigmaRuntime.ts`)
```typescript
import { RedditClient } from "../platforms/reddit/client"

async initializePlatformClient(agentData: FullAgent): Promise<PlatformClient | null> {
  const proxyConfig = await getAgentProxyConfig(agentData)
  
  switch (agentData.client) {
    case "twitter":
      return new TwitterClient(agentData as FullTwitterAgent, this, proxyConfig, this.databaseScheduler)
    case "linkedin":
      return new LinkedInClient(agentData as FullLinkedinAgent, this)
    case "reddit":
      return new RedditClient(agentData as FullRedditAgent, this, proxyConfig, this.databaseScheduler)
    default:
      throw new Error(`Unsupported client: ${agentData.client}`)
  }
}
```

## Type Definitions

### Add to `sigma-engine/src/types/agent.ts`
```typescript
export interface FullRedditAgent extends FullAgent {
  client: "reddit"
  credentials: {
    id: string
    data: RedditCredentialsOAuth
  }
  settings: {
    id: string
    settings: RedditAgentSettings
  }
}
```

## Error Handling Pattern

### Consistent Error Handling
```typescript
try {
  // Operation
} catch (error) {
  logger.error("Operation failed", {
    context: "ClassName.methodName",
    agentId: this.agentData.id,
    userId: this.agentData.userId,
    error: error instanceof Error ? error.message : String(error),
    stack: error instanceof Error ? error.stack : undefined,
    timestamp: new Date().toISOString()
  })
  
  // Re-throw if critical
  if (this.isCriticalError(error)) {
    throw error
  }
  
  // Otherwise return null/default
  return null
}
```

## Rate Limiting Pattern

### Following Twitter's Rate Limiter
```typescript
class RedditRateLimiter {
  private queue: Task[] = []
  private processing = false
  private requestsThisMinute = 0
  private minuteReset = Date.now() + 60000
  
  async execute<T>(fn: () => Promise<T>): Promise<T> {
    // Check rate limit
    if (Date.now() > this.minuteReset) {
      this.requestsThisMinute = 0
      this.minuteReset = Date.now() + 60000
    }
    
    if (this.requestsThisMinute >= 60) {
      const waitTime = this.minuteReset - Date.now()
      logger.warn(`Rate limit reached, waiting ${waitTime}ms`)
      await new Promise(resolve => setTimeout(resolve, waitTime))
    }
    
    this.requestsThisMinute++
    return fn()
  }
}
```

## Testing Patterns

### Unit Tests Structure
```typescript
// __tests__/platforms/reddit/client.test.ts
import { describe, test, expect, beforeEach, jest } from "@jest/globals"
import { RedditClient } from "../../../src/platforms/reddit/client"
import { mockRedditAgent } from "../../fixtures/reddit-agent"

describe("RedditClient", () => {
  let client: RedditClient
  
  beforeEach(() => {
    client = new RedditClient(mockRedditAgent)
  })
  
  test("initializes OAuth client", async () => {
    await client.start()
    expect(client.isAuthenticated).toBe(true)
  })
})
```

## Configuration

### Environment Variables
Add to `.env`:
```bash
# Reddit OAuth
REDDIT_CLIENT_ID=your_client_id
REDDIT_CLIENT_SECRET=your_client_secret
REDDIT_REDIRECT_URI=http://localhost:3000/api/auth/reddit/callback

# Reddit API
REDDIT_API_BASE_URL=https://oauth.reddit.com
REDDIT_USER_AGENT=Squib/1.0
```

## Migration Scripts

### Database Migration
```sql
-- Add reddit to agent_client enum
ALTER TYPE agent_client ADD VALUE 'reddit';

-- Add reddit-specific columns if needed
ALTER TABLE agents ADD COLUMN IF NOT EXISTS reddit_karma INTEGER DEFAULT 0;
```

## Deployment Checklist

- [ ] Database migrations applied
- [ ] Environment variables configured
- [ ] OAuth app registered on Reddit
- [ ] Package dependencies updated
- [ ] Types generated (`npm run db:generate`)
- [ ] Tests passing
- [ ] Logger configured for production
- [ ] Rate limiting tested
- [ ] Error handling verified
- [ ] Memory integration tested

## Key Principles to Follow

1. **Use existing packages** - Never create duplicate functionality
2. **Follow naming conventions** - camelCase for functions, PascalCase for types
3. **Consistent error handling** - Always use logger, include context
4. **Type safety** - No `any` types, use Zod schemas
5. **Memory integration** - Store all interactions for learning
6. **Rate limiting** - Respect API limits (60 req/min)
7. **Notification pattern** - Use NotificationService for user updates
8. **Database as source of truth** - OAuth tokens in oauthTokensTable
9. **Modular architecture** - Separate concerns into distinct clients
10. **Test coverage** - Unit tests for all critical paths

## Common Pitfalls to Avoid

1. **Don't hardcode values** - Use environment variables
2. **Don't skip error logging** - Always log with context
3. **Don't bypass rate limits** - Will result in IP bans
4. **Don't ignore memory system** - Critical for agent learning
5. **Don't create new patterns** - Follow existing conventions
6. **Don't use console.log** - Always use @squib/logger
7. **Don't store sensitive data** - Use @squib/encryption
8. **Don't skip type validation** - Always use Zod schemas
9. **Don't create tight coupling** - Keep clients modular
10. **Don't forget cleanup** - Clear intervals/timeouts on stop