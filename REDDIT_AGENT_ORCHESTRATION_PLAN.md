# Reddit Agent Orchestration Plan

## Overview
This document outlines the implementation plan for the Reddit agent, following the established patterns from Twitter and LinkedIn integrations while adapting to Reddit's unique ecosystem. The approach maintains simplicity while ensuring effective community engagement.

## Core Architecture

### 1. Client Structure (Following Twitter/LinkedIn Pattern)
```
/sigma-engine/src/platforms/reddit/
  ├── client.ts        # Main Reddit client orchestrator
  ├── post.ts         # Post creation and submission
  ├── interaction.ts  # Comment, upvote, and engagement
  ├── fetch.ts        # Subreddit content fetching
  ├── utils.ts        # Helper functions
  └── types.ts        # Reddit-specific types
```

## Digital Twin Enhancement

### Research Flow Updates
During the onboarding process (`frontend/features/agent-onboarding/research/`), we need to add Reddit-specific questions:

```typescript
// New research step: reddit-targeting.tsx
interface RedditTargetingData {
  primaryGoal: string           // What they want to achieve on Reddit
  targetAudience: string        // Who they want to reach
  expertiseAreas: string[]      // Topics they can speak about
  interests: string[]           // Personal interests (for authenticity)
  contentStyle: string          // Educational, humorous, casual, professional
}
```

### Metadata Extraction
From the research data, extract metadata tags for subreddit targeting:

```typescript
interface RedditMetadata {
  interestCategories: string[]    // ["technology", "startups", "AI"]
  targetKeywords: string[]        // ["machine learning", "automation"]
  communityTypes: string[]        // ["tech", "business", "hobby"]
  contentPreferences: string[]    // ["discussions", "advice", "news"]
  karmaTargets: {
    beginner: string[]           // Easy subreddits for initial karma
    primary: string[]            // Main target subreddits
  }
}
```

## Agent Behavior System

### 1. Subreddit Analysis Pipeline

```typescript
class RedditInteractionClient {
  /**
   * Main engagement flow - runs hourly based on user settings
   */
  async processEngagements(): Promise<void> {
    // Step 1: Fetch subreddit rules
    const targetSubreddits = await this.getTargetSubreddits()
    
    for (const subreddit of targetSubreddits) {
      const rules = await this.fetchSubredditRules(subreddit)
      
      // Step 2: Fetch top 8 posts to understand context
      const topPosts = await this.fetchTopPosts(subreddit, 8)
      const context = await this.analyzeSubredditCulture(topPosts)
      
      // Step 3: Fetch feed for potential engagement
      const feed = await this.fetchSubredditFeed(subreddit, "hot", 25)
      
      // Step 4: Score and engage
      for (const post of feed) {
        const action = await this.determineAction(post, rules, context)
        await this.executeAction(action)
      }
    }
  }
}
```

### 2. Context Building

```typescript
interface SubredditContext {
  rules: SubredditRules           // Fetched from API
  culturalMarkers: {
    averageCommentLength: number  // Derived from top posts
    formalityLevel: string        // casual/professional/mixed
    humorStyle: string            // memes/puns/dry/none
    commonPhrases: string[]       // Subreddit-specific language
  }
  engagementPatterns: {
    typicalResponseTime: number   // Minutes
    threadDepth: number           // How deep conversations go
  }
}
```

### 3. Action Decision Engine

```typescript
async determineAction(
  post: RedditPost,
  rules: SubredditRules,
  context: SubredditContext
): Promise<RedditAction> {
  // Build comprehensive prompt
  const prompt = `
    SUBREDDIT RULES (MUST FOLLOW):
    ${JSON.stringify(rules)}
    
    SUBREDDIT CULTURE:
    - Average comment length: ${context.culturalMarkers.averageCommentLength} chars
    - Tone: ${context.culturalMarkers.formalityLevel}
    - Common phrases: ${context.culturalMarkers.commonPhrases.join(", ")}
    
    CHARACTER PROFILE:
    ${this.agentData.character}
    
    MEMORIES AND INTERESTS:
    ${await this.getRelevantMemories(post)}
    
    POST TO EVALUATE:
    ${formatPostForPrompt(post)}
    
    Determine if you should engage with this post. Consider:
    1. Does it align with your interests/expertise?
    2. Can you add value to the discussion?
    3. Is it safe (non-controversial)?
    
    Response should be 80-180 characters, plain text only.
  `
  
  const response = await callLLM<RedditActionResponse>(prompt, {
    apiKey: ANTHROPIC_KEY,
    zodSchema: redditActionSchema
  })
  
  return response
}
```

### 4. Action Schemas

```typescript
const redditActionSchema = z.object({
  action: z.enum(["comment", "upvote", "skip"]),
  confidence: z.number().min(0).max(10),
  reasoning: z.string(),
  content: z.string().max(180).optional(), // For comments
  anxiety: z.number().min(0).max(10),     // New subreddit anxiety
})

const redditPostSchema = z.object({
  title: z.string().max(300),
  content: z.string(),
  subreddit: z.string(),
  type: z.enum(["text", "link"]),
  reasoning: z.string(),
})
```

## Engagement Strategy

### 1. Karma Building Phase (First 30 days)
```typescript
interface KarmaBuildingStrategy {
  phase: "beginner" | "intermediate" | "established"
  
  beginner: {
    targetSubreddits: string[]  // From metadata.karmaTargets.beginner
    actionsPerHour: 2-3
    commentOnly: true
    avoidControversial: true
    responseLength: "short"     // 80-120 chars
  }
  
  intermediate: {
    targetSubreddits: string[]  // Mix of beginner and primary
    actionsPerHour: 3-5
    postingEnabled: true
    postFrequency: "1 per day"
    responseLength: "medium"    // 120-180 chars
  }
  
  established: {
    targetSubreddits: string[]  // Primary targets
    actionsPerHour: 5-8
    postingEnabled: true
    postFrequency: "2-3 per day"
    responseLength: "adaptive"  // Based on context
  }
}
```

### 2. Content Generation Pipeline

```typescript
class RedditPostClient {
  async createPost(): Promise<RedditPost> {
    // Select subreddit based on rotation and performance
    const subreddit = await this.selectTargetSubreddit()
    const rules = await this.fetchSubredditRules(subreddit)
    
    // Analyze recent successful posts
    const topPosts = await this.fetchTopPosts(subreddit, 10)
    const successPatterns = this.analyzeSuccessPatterns(topPosts)
    
    // Generate post with context
    const prompt = `
      STRICT RULES:
      ${JSON.stringify(rules)}
      
      SUCCESSFUL POST PATTERNS IN r/${subreddit}:
      ${JSON.stringify(successPatterns)}
      
      YOUR EXPERTISE AND MEMORIES:
      ${await this.getRelevantMemories(subreddit)}
      
      Create a valuable post for this community.
      Balance your knowledge with community interests.
      Keep it authentic and helpful.
    `
    
    const post = await callLLM<RedditPost>(prompt, {
      apiKey: ANTHROPIC_KEY,
      zodSchema: redditPostSchema
    })
    
    return post
  }
}
```

### 3. Interaction Flow

```typescript
class RedditInteractionFlow {
  // Main interaction loop (runs hourly)
  async executeHourlyEngagement(): Promise<void> {
    const settings = this.agentSettings
    const frequency = this.getFrequencyMultiplier(settings.engagementLevel)
    
    // Determine action count for this hour
    const actionCount = Math.floor(Math.random() * 3 + 2) * frequency
    
    for (let i = 0; i < actionCount; i++) {
      await this.performSingleEngagement()
      
      // Random delay between actions (2-5 minutes)
      await this.sleep(120000 + Math.random() * 180000)
    }
  }
  
  async performSingleEngagement(): Promise<void> {
    // 1. Choose subreddit (70% targeted, 30% general interest)
    const useTargeted = Math.random() > 0.3
    const subreddit = useTargeted 
      ? this.selectFromTargeted()
      : this.selectFromGeneral()
    
    // 2. Fetch and analyze
    const context = await this.buildSubredditContext(subreddit)
    const posts = await this.fetchPosts(subreddit)
    
    // 3. Score all posts
    const scoredPosts = await this.scorePosts(posts, context)
    
    // 4. Execute best action
    const bestPost = scoredPosts[0]
    if (bestPost.score > 5) {
      await this.executeAction(bestPost)
    }
  }
}
```

## Safety and Compliance

### 1. Content Filtering
```typescript
const FORBIDDEN_TOPICS = [
  "politics", "religion", "mental_health", 
  "financial_advice", "medical_advice", "controversial"
]

const SAFE_ENGAGEMENT_RULES = {
  maxThreadDepth: 2,          // Don't go deeper than 2 replies
  controversialThreshold: 7,   // Skip if controversy score > 7
  minAccountAge: 30,          // Days before engaging heavily
  responseToCallouts: "ignore" // Never respond to bot accusations
}
```

### 2. Subreddit Rules Parser
```typescript
async parseSubredditRules(subreddit: string): Promise<ParsedRules> {
  const rules = await this.api.getSubredditRules(subreddit)
  
  return {
    postingRestrictions: this.extractRestrictions(rules),
    bannedContent: this.extractBannedContent(rules),
    karmaRequirements: this.extractKarmaRequirements(rules),
    formattingRules: this.extractFormattingRules(rules),
    // Auto-inject into every LLM prompt
    formatted: this.formatRulesForPrompt(rules)
  }
}
```

## Memory Integration

### 1. Memory Storage (Following Twitter Pattern)
```typescript
interface RedditMemory extends Memory {
  platform: "reddit"
  subreddit: string
  interactionType: "post" | "comment" | "upvote"
  karmaGained: number
  communityReception: "positive" | "neutral" | "negative"
}

// Store all interactions
async storeInteraction(action: RedditAction): Promise<void> {
  const memory: RedditMemory = {
    id: generateId(),
    platform: "reddit",
    subreddit: action.subreddit,
    content: action.content,
    timestamp: new Date(),
    interactionType: action.type,
    karmaGained: 0, // Updated later via webhook
    communityReception: "neutral"
  }
  
  await this.memoryAdapter.store(memory)
}
```

### 2. Learning from Feedback
```typescript
// Uses existing approval/denial system from Twitter
async processUserFeedback(
  actionId: string, 
  approved: boolean,
  feedback?: string
): Promise<void> {
  const action = await this.getAction(actionId)
  
  // Update memory with feedback
  await this.memoryAdapter.updateScore(
    action.memoryId,
    approved ? 1 : -1,
    feedback
  )
  
  // Adjust future behavior
  if (!approved) {
    await this.addNegativePattern({
      subreddit: action.subreddit,
      pattern: action.content,
      reason: feedback
    })
  }
}
```

## Frequency and Scheduling

### 1. Hourly Execution (Following Twitter/LinkedIn Pattern)
```typescript
class RedditScheduler {
  private scheduler: DatabaseScheduler
  
  async scheduleEngagements(): Promise<void> {
    // Run every hour based on user settings
    const frequency = this.agentSettings.engagementFrequency
    
    await this.scheduler.schedule({
      agentId: this.agentId,
      type: "reddit_engagement",
      frequency: "hourly",
      handler: async () => {
        await this.interactionClient.executeHourlyEngagement()
      }
    })
  }
}
```

### 2. Frequency Settings (Matching Twitter/LinkedIn)
```typescript
enum EngagementLevel {
  LOW = "low",        // 2-3 actions per hour
  MEDIUM = "medium",  // 4-6 actions per hour  
  HIGH = "high"       // 7-10 actions per hour
}
```

## Quick Response System

### 1. Monitor Own Posts
```typescript
async monitorOwnPosts(): Promise<void> {
  const recentPosts = await this.getRecentPosts(24) // Last 24 hours
  
  for (const post of recentPosts) {
    const comments = await this.fetchNewComments(post.id)
    
    for (const comment of comments) {
      // Respond within 5 minutes
      if (this.shouldRespond(comment)) {
        await this.quickReply(comment)
      }
    }
  }
}
```

## Platform-Specific Utilities

### 1. Reddit API Wrapper
```typescript
class RedditAPIWrapper {
  private rateLimiter: RateLimiter
  
  constructor(credentials: RedditCredentials) {
    this.rateLimiter = new RateLimiter({
      maxRequests: 60,
      windowMs: 60000 // 1 minute
    })
  }
  
  async makeRequest<T>(
    endpoint: string,
    options: RequestOptions
  ): Promise<T> {
    await this.rateLimiter.wait()
    
    // Add required headers
    options.headers = {
      ...options.headers,
      "User-Agent": `Squib/1.0 by ${this.credentials.username}`,
      "Authorization": `Bearer ${this.credentials.accessToken}`
    }
    
    return this.executeRequest(endpoint, options)
  }
}
```

### 2. Content Formatter
```typescript
class RedditContentFormatter {
  // All content in plain text, no markdown
  format(content: string): string {
    return content
      .replace(/[*_~`]/g, "")     // Remove markdown
      .replace(/\[.*?\]\(.*?\)/g, (match) => {
        // Convert links to plain text
        const text = match.match(/\[(.*?)\]/)?.[1]
        return text || match
      })
      .trim()
      .substring(0, 180)          // Enforce length limit
  }
}
```

## Integration Points

### 1. Frontend Components
- Add Reddit option to platform selector
- Create Reddit-specific settings component
- Add Reddit icon to agent cards
- Display karma in analytics

### 2. Database Updates
- Add `reddit` to `agentClientEnum`
- Create `RedditCredentials` type
- Create `RedditAgentSettings` type
- Update union types

### 3. Analytics Integration
```typescript
interface RedditAnalytics {
  karma: {
    post: number
    comment: number
    total: number
    growth: number // Daily growth rate
  }
  subredditPerformance: Map<string, {
    posts: number
    comments: number
    avgScore: number
    karmaEarned: number
  }>
  engagementRate: number
  topPerformingContent: RedditPost[]
}
```

## Default Agent Fallback

For users with minimal data during digital twinning:

```typescript
const DEFAULT_REDDIT_PERSONALITY = {
  style: "helpful and curious",
  interests: ["learning", "technology", "general discussion"],
  approach: "asking thoughtful questions and sharing experiences",
  tone: "friendly but not overly casual",
  values: ["being helpful", "adding value", "respectful discussion"]
}

// If character generation fails or is minimal
if (!character.hasSubstantialData) {
  character = {
    ...character,
    ...DEFAULT_REDDIT_PERSONALITY,
    bio: `Interested in ${metadata.interests.join(", ")}. Here to learn and share.`
  }
}
```

## Implementation Timeline

### Phase 1: Core Infrastructure (Week 1)
- [ ] Database schema updates
- [ ] OAuth implementation
- [ ] Basic API wrapper
- [ ] Subreddit rules fetcher

### Phase 2: Agent Logic (Week 2)
- [ ] Interaction client
- [ ] Post client
- [ ] Memory integration
- [ ] Context builder

### Phase 3: Frontend Integration (Week 3)
- [ ] Research flow updates
- [ ] Settings components
- [ ] Analytics display
- [ ] Testing and refinement

### Phase 4: Optimization (Week 4)
- [ ] Performance tuning
- [ ] Error handling improvements
- [ ] Advanced engagement strategies
- [ ] Monitoring setup

## Success Metrics

Track via existing metrics system:
- Karma growth rate
- Engagement quality (upvote/downvote ratio)
- Response rate to posts
- Subreddit diversity
- Account health (no bans/shadowbans)

## Conclusion

This plan maintains the simplicity and patterns established in Twitter and LinkedIn integrations while adapting to Reddit's unique requirements. The focus is on:

1. **Community-first approach** - Understanding and respecting each subreddit's culture
2. **Value-driven content** - Always adding to discussions, not just promoting
3. **Natural engagement** - Short, authentic responses that fit the context
4. **Safety first** - Avoiding controversial topics and respecting rules

The system uses existing infrastructure (memory, scheduling, approval/denial) while adding Reddit-specific features like subreddit analysis and karma tracking.