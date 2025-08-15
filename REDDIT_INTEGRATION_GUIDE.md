# Reddit Integration Guide for Squib

## Overview
This document outlines the complete integration plan for adding Reddit as a new platform to the Squib AI agent system. Reddit's API structure differs significantly from Twitter/LinkedIn, requiring special considerations for authentication, content creation, and engagement patterns.

## Table of Contents
1. [Reddit API Overview](#reddit-api-overview)
2. [Authentication Strategy](#authentication-strategy)
3. [Database Schema Updates](#database-schema-updates)
4. [Implementation Steps](#implementation-steps)
5. [Platform-Specific Considerations](#platform-specific-considerations)
6. [Content Strategy](#content-strategy)

## Reddit API Overview

### Key Differences from Twitter/LinkedIn
- **Subreddit-based**: Content is organized into communities (subreddits)
- **Karma System**: Users have karma scores that affect posting privileges
- **Rate Limiting**: Strict rate limits, especially for new accounts
- **Content Types**: Posts (links/text), comments, and live threads
- **Voting System**: Upvotes/downvotes instead of likes

### Essential API Endpoints
```
POST /api/submit          - Create posts
POST /api/comment         - Create comments
POST /api/vote           - Upvote/downvote content
GET  /r/{subreddit}/hot  - Fetch trending posts
GET  /r/{subreddit}/new  - Fetch new posts
POST /api/subscribe      - Join subreddits
```

## Authentication Strategy

### OAuth 2.0 Implementation
Reddit uses OAuth 2.0 with specific requirements:

1. **Application Types**:
   - Script apps (personal use)
   - Web apps (production)
   - Installed apps (mobile/desktop)

2. **Required Scopes**:
   ```
   identity     - Access account info
   submit       - Submit posts/comments
   read         - Read content
   vote         - Vote on content
   subscribe    - Manage subscriptions
   mysubreddits - Access subscribed subreddits
   ```

3. **Token Management**:
   - Access tokens expire in 1 hour
   - Refresh tokens for long-term access
   - Rate limit: 60 requests per minute

## Database Schema Updates

### 1. Update Enums (`packages/db/src/schema/shared/enums-schema.ts`)
```typescript
export const agentClientEnum = pgEnum("agent_client", [
  "twitter",
  "linkedin",
  "reddit"  // Add reddit
]);
```

### 2. Create Reddit Credentials Type (`packages/db/src/schema/sigma/sigma-schema.ts`)
```typescript
export const RedditCredentials = z.object({
  client: z.literal("reddit"),
  clientId: z.string(),
  clientSecret: z.string(),
  accessToken: z.string(),
  refreshToken: z.string(),
  username: z.string(),
  tokenExpiry: z.number(),
  userAgent: z.string() // Reddit requires unique user agent
});
```

### 3. Create Reddit Settings Type
```typescript
export const RedditAgentSettings = z.object({
  client: z.literal("reddit"),
  targetSubreddits: z.array(z.string()),
  postFrequency: z.object({
    postsPerWeek: z.number().min(1).max(50),
    commentsPerWeek: z.number().min(1).max(100)
  }),
  engagementSettings: z.object({
    autoUpvote: z.enum(["auto", "approval", "disabled"]),
    autoComment: z.enum(["auto", "approval", "disabled"]),
    minKarmaToEngage: z.number().default(10)
  }),
  contentRules: z.object({
    allowNSFW: z.boolean().default(false),
    minAccountAge: z.number().default(30), // days
    respectSubredditRules: z.boolean().default(true)
  })
});
```

### 4. Update Union Types
```typescript
export const AgentCredentials = z.union([
  TwitterCredentialsOAuth,
  LinkedInCredentials,
  RedditCredentials // Add to union
]);

export const AgentSettings = z.union([
  TwitterAgentSettings,
  LinkedinAgentSettings,
  RedditAgentSettings // Add to union
]);
```

## Implementation Steps

### Step 1: OAuth Package (`packages/reddit-oauth/`)

#### File Structure:
```
/packages/reddit-oauth/
  /src/
    - oauth-flow.ts
    - types.ts
    - client.ts
    - index.ts
  - package.json
```

#### `oauth-flow.ts` Core Functions:
```typescript
export async function generateAuthorizationUrl(params: {
  clientId: string;
  redirectUri: string;
  scopes: string[];
  state: string;
}): Promise<string> {
  const scope = params.scopes.join(" ");
  const authUrl = new URL("https://www.reddit.com/api/v1/authorize");
  authUrl.searchParams.set("client_id", params.clientId);
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("state", params.state);
  authUrl.searchParams.set("redirect_uri", params.redirectUri);
  authUrl.searchParams.set("duration", "permanent");
  authUrl.searchParams.set("scope", scope);
  return authUrl.toString();
}

export async function exchangeCodeForTokens(params: {
  code: string;
  clientId: string;
  clientSecret: string;
  redirectUri: string;
}): Promise<RedditTokens> {
  const auth = Buffer.from(`${params.clientId}:${params.clientSecret}`).toString("base64");
  
  const response = await fetch("https://www.reddit.com/api/v1/access_token", {
    method: "POST",
    headers: {
      "Authorization": `Basic ${auth}`,
      "Content-Type": "application/x-www-form-urlencoded",
      "User-Agent": "Squib/1.0"
    },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code: params.code,
      redirect_uri: params.redirectUri
    })
  });
  
  return response.json();
}
```

### Step 2: Frontend OAuth Routes (`frontend/app/api/auth/reddit/`)

#### `/oauth/route.ts`:
```typescript
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const credentialsId = searchParams.get("credentialsId");
  const forceLogin = searchParams.get("forceLogin");
  
  const state = crypto.randomBytes(32).toString("hex");
  const redirectUri = `${process.env.NEXT_PUBLIC_APP_URL}/api/auth/reddit/callback`;
  
  const authUrl = await generateAuthorizationUrl({
    clientId: process.env.REDDIT_CLIENT_ID!,
    redirectUri,
    scopes: ["identity", "submit", "read", "vote", "subscribe", "mysubreddits"],
    state
  });
  
  // Store state in cookies for verification
  cookies().set("reddit_oauth_state", state, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    maxAge: 60 * 10 // 10 minutes
  });
  
  return NextResponse.redirect(authUrl);
}
```

### Step 3: Platform Clients (`sigma-engine/src/platforms/reddit/`)

#### File Structure:
```
/sigma-engine/src/platforms/reddit/
  - client.ts       # Main Reddit client
  - post.ts        # Posting functionality
  - interaction.ts # Comment/vote functionality
  - fetch.ts       # Fetch subreddit content
  - utils.ts       # Helper functions
  - types.ts       # Type definitions
```

#### `client.ts` - Main Reddit Client:
```typescript
export class RedditClient extends BaseClient {
  private api: RedditAPI;
  private rateLimiter: RateLimiter;
  
  constructor(config: RedditConfig) {
    super(config);
    this.api = new RedditAPI(config.credentials);
    this.rateLimiter = new RateLimiter({
      maxRequests: 60,
      windowMs: 60000 // 1 minute
    });
  }
  
  async start(): Promise<void> {
    await this.validateCredentials();
    await this.joinTargetSubreddits();
    this.startPostingSchedule();
    this.startEngagementLoop();
  }
  
  private async joinTargetSubreddits(): Promise<void> {
    for (const subreddit of this.settings.targetSubreddits) {
      await this.api.subscribe(subreddit);
    }
  }
}
```

#### `post.ts` - Content Creation:
```typescript
export class RedditPostClient {
  async createPost(params: {
    subreddit: string;
    title: string;
    content?: string;
    url?: string;
    flair?: string;
  }): Promise<RedditPost> {
    // Check subreddit rules
    const rules = await this.getSubredditRules(params.subreddit);
    this.validatePost(params, rules);
    
    // Submit post
    const response = await this.api.submit({
      sr: params.subreddit,
      kind: params.url ? "link" : "self",
      title: params.title,
      text: params.content,
      url: params.url,
      flair_text: params.flair
    });
    
    return response;
  }
  
  private async getSubredditRules(subreddit: string): Promise<SubredditRules> {
    return this.api.getPostRequirements(subreddit);
  }
}
```

#### `interaction.ts` - Engagement:
```typescript
export class RedditInteractionClient {
  async processSubredditPosts(subreddit: string): Promise<void> {
    const posts = await this.fetchPosts(subreddit, "hot", 25);
    
    for (const post of posts) {
      const action = await this.determineAction(post);
      
      switch (action.type) {
        case "comment":
          await this.createComment(post.id, action.content);
          break;
        case "upvote":
          await this.vote(post.id, 1);
          break;
        case "skip":
          continue;
      }
      
      await this.rateLimiter.wait();
    }
  }
  
  private async determineAction(post: RedditPost): Promise<Action> {
    // Use LLM to determine appropriate action
    const context = this.buildContext(post);
    const response = await this.llm.analyze(context);
    return response.action;
  }
}
```

### Step 4: Frontend Integration

#### Update Create Button (`frontend/features/navigation/right-side-menu/create-button.tsx`):
```typescript
const platformOptions = [
  { value: "twitter", label: "Twitter/X", icon: TwitterIcon },
  { value: "linkedin", label: "LinkedIn", icon: LinkedInIcon },
  { value: "reddit", label: "Reddit", icon: RedditIcon } // Add Reddit
];
```

#### Add Reddit Icon (`frontend/components/interface/brand-icons/reddit-icon.tsx`):
```typescript
export const RedditIcon = ({ className }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24">
    {/* Reddit logo SVG path */}
  </svg>
);
```

### Step 5: Character Generation Updates

#### Modify Training Process (`frontend/mutations/agent/startTrainingNewCharacter.ts`):
```typescript
// Add Reddit-specific training steps
if (agent.client === "reddit") {
  progressStructure.characterCreation.steps.push({
    id: "reddit-community-analysis",
    label: "Analyze target subreddits",
    status: "pending"
  });
  
  progressStructure.characterCreation.steps.push({
    id: "reddit-karma-strategy",
    label: "Develop karma building strategy",
    status: "pending"
  });
}
```

### Step 6: Analytics Integration

#### Reddit-Specific Metrics:
```typescript
interface RedditAnalytics {
  karma: {
    post: number;
    comment: number;
    total: number;
  };
  engagement: {
    upvotes: number;
    downvotes: number;
    comments: number;
    awards: number;
  };
  subredditPerformance: {
    [subreddit: string]: {
      posts: number;
      avgScore: number;
      topPost: RedditPost;
    };
  };
}
```

## Platform-Specific Considerations

### 1. Karma Requirements
Many subreddits have minimum karma requirements:
- Track account karma
- Build karma gradually in smaller subreddits
- Avoid spam detection

### 2. Subreddit Rules
Each subreddit has unique rules:
- Auto-fetch and parse rules
- Validate content before posting
- Respect posting schedules

### 3. Rate Limiting Strategy
```typescript
class RedditRateLimiter {
  private queue: Task[] = [];
  private processing = false;
  
  async execute<T>(fn: () => Promise<T>): Promise<T> {
    return new Promise((resolve, reject) => {
      this.queue.push({ fn, resolve, reject });
      this.process();
    });
  }
  
  private async process(): Promise<void> {
    if (this.processing) return;
    this.processing = true;
    
    while (this.queue.length > 0) {
      const task = this.queue.shift()!;
      
      try {
        const result = await task.fn();
        task.resolve(result);
      } catch (error) {
        task.reject(error);
      }
      
      // Wait 1 second between requests
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
    
    this.processing = false;
  }
}
```

### 4. Content Formatting
Reddit uses Markdown with specific extensions:
- Tables support
- Spoiler tags: `>!spoiler text!<`
- Superscript: `^superscript`
- Special linking: `/r/subreddit`, `/u/username`

## Content Strategy

### 1. Subreddit Selection
Choose subreddits based on:
- Relevance to agent's expertise
- Activity level
- Karma requirements
- Moderation style

### 2. Content Types
```typescript
enum RedditContentType {
  TEXT_POST = "self",      // Text-only posts
  LINK_POST = "link",      // External links
  IMAGE_POST = "image",    // Image uploads
  VIDEO_POST = "video",    // Video content
  POLL_POST = "poll",      // Polls (if enabled)
  COMMENT = "comment"      // Comments on posts
}
```

### 3. Engagement Strategy
- **Early Stage**: Focus on comments to build karma
- **Growth Stage**: Mix of posts and comments
- **Mature Stage**: Regular posting with community engagement

### 4. Timing Optimization
```typescript
interface OptimalPostingTimes {
  [subreddit: string]: {
    bestDays: string[];
    bestHours: number[]; // 0-23 UTC
    timezone: string;
  };
}
```

## Error Handling

### Common Reddit API Errors:
```typescript
enum RedditAPIError {
  RATE_LIMITED = 429,
  FORBIDDEN = 403,      // Banned or no access
  NOT_FOUND = 404,      // Subreddit/user not found
  CONFLICT = 409,       // Duplicate post
  SERVICE_UNAVAILABLE = 503
}

class RedditErrorHandler {
  handle(error: RedditAPIError): void {
    switch (error) {
      case RedditAPIError.RATE_LIMITED:
        // Implement exponential backoff
        break;
      case RedditAPIError.FORBIDDEN:
        // Check if banned, notify user
        break;
      case RedditAPIError.CONFLICT:
        // Handle duplicate content
        break;
    }
  }
}
```

## Testing Strategy

### 1. Sandbox Testing
- Use `/r/test` subreddit for initial testing
- Create test accounts for development
- Monitor rate limits carefully

### 2. Integration Tests
```typescript
describe("Reddit Integration", () => {
  test("OAuth flow", async () => {
    // Test authorization URL generation
    // Test token exchange
    // Test token refresh
  });
  
  test("Content creation", async () => {
    // Test post creation
    // Test comment creation
    // Test voting
  });
  
  test("Rate limiting", async () => {
    // Test rate limiter
    // Test queue processing
    // Test error recovery
  });
});
```

## Deployment Checklist

- [ ] Database migrations for Reddit schema
- [ ] OAuth app registered on Reddit
- [ ] Environment variables configured
- [ ] Rate limiting implemented
- [ ] Error handling in place
- [ ] Analytics tracking setup
- [ ] Character generation updated
- [ ] Frontend components added
- [ ] Documentation updated
- [ ] Integration tests passing

## Security Considerations

1. **API Credentials**: Store securely, never in code
2. **User Agent**: Use unique, descriptive user agent
3. **Token Storage**: Encrypt tokens at rest
4. **Rate Limits**: Respect to avoid IP bans
5. **Content Validation**: Sanitize all user input

## Monitoring & Maintenance

### Key Metrics to Track:
- API rate limit usage
- Karma growth rate
- Post/comment success rate
- Subreddit ban status
- Token refresh failures

### Automated Monitoring:
```typescript
class RedditMonitor {
  async checkHealth(): Promise<HealthStatus> {
    return {
      apiStatus: await this.checkAPIConnection(),
      karmaLevel: await this.checkKarma(),
      rateLimitStatus: this.getRateLimitStatus(),
      bannedSubreddits: await this.checkBans()
    };
  }
}
```

## Future Enhancements

1. **Advanced Features**:
   - Reddit Live thread support
   - Award giving/receiving
   - Mod actions (if moderator)
   - Chat integration

2. **AI Improvements**:
   - Subreddit-specific language models
   - Meme generation for image posts
   - Trend detection and response

3. **Analytics Expansion**:
   - Sentiment analysis of responses
   - Optimal posting time prediction
   - Karma growth optimization

## Conclusion

Reddit integration requires careful consideration of its unique community-driven structure, karma system, and strict rate limiting. By following this guide and implementing proper safeguards, Squib can successfully expand to Reddit while maintaining the quality and authenticity that users expect.

The modular architecture allows for gradual feature rollout, starting with basic posting and commenting, then expanding to more sophisticated engagement strategies as the system learns each subreddit's culture and rules.