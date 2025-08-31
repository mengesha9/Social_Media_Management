# Reddit Integration - Implementation TODO List

## Overview
This document provides a focused, practical task list for integrating Reddit into the Squib platform. The implementation follows existing Twitter and LinkedIn patterns while avoiding over-engineering.

## Architecture Approach
- **OAuth Package**: Handles all Reddit API authentication and requests
- **Sigma Engine**: Contains platform client for Reddit operations  
- **Frontend**: Full UI implementation for Reddit agents
- **Agent API**: Simple routing updates (minimal changes needed)
- **Database**: Schema updates for Reddit support

---

## Phase 1: Database Foundation (6 tasks)
**Must complete first - everything depends on these schemas**

### Database Schema Updates
- [ ] **Task 1**: Add 'reddit' to agentClientEnum
  - File: `packages/db/src/schema/shared/enums-schema.ts`
  - Add "reddit" to the enum values

- [ ] **Task 2**: Create RedditCredentialsOAuth type
  - File: `packages/db/src/schema/sigma/sigma-schema.ts`
  ```typescript
  export type RedditCredentialsOAuth = {
    client: "reddit"
    username: string
    userId: string
    oauthData: {
      accessToken: string
      refreshToken: string
      expiresAt: Date
      scope: string
    }
  }
  ```

- [ ] **Task 3**: Create RedditAgentSettings type
  - File: `packages/db/src/schema/sigma/sigma-schema.ts`
  ```typescript
  export type RedditAgentSettings = {
    client: "reddit"
    postBehavior: BehaviorEnum
    commentBehavior: BehaviorEnum
    upvoteBehavior: BehaviorEnum
    maxPostsPerWeek: number
    maxCommentsPerWeek: number
    maxUpvotesPerWeek: number
    targetSubreddits: string[]
    karmaTargets: {
      beginner: string[]
      primary: string[]
    }
    minKarmaToEngage: number
    avoidNSFW: boolean
    engagementLevel: "low" | "medium" | "high"
  }
  ```

- [ ] **Task 4**: Update union types
  - Add to `AgentCredentials` and `AgentSettings` unions

- [ ] **Task 5**: Create RedditActionData type
  - File: `packages/db/src/schema/actions/action-schema.ts`
  ```typescript
  export type RedditActionData = {
    client: "reddit"
    type: "post" | "comment" | "upvote"
    subreddit: string
    content?: string
    title?: string
    parentId?: string
    url?: string
  }
  ```

- [ ] **Task 6**: Generate types
  - Run: `npx drizzle-kit generate` in `packages/db`

---

## Phase 2: OAuth Package (8 tasks)
**Handles all Reddit API authentication and communication**

### Create `packages/reddit-oauth/`

- [ ] **Task 7**: Create package structure
  ```
  packages/reddit-oauth/
  ├── src/
  │   ├── types.ts
  │   ├── oauth-flow.ts
  │   ├── client.ts
  │   ├── api-client.ts
  │   └── index.ts
  └── package.json
  ```

- [ ] **Task 8**: Define types (`src/types.ts`)
  ```typescript
  export interface RedditTokens {
    accessToken: string
    refreshToken: string
    expiresAt: Date
    scope: string
  }
  
  export interface RedditUserInfo {
    id: string
    name: string
    linkKarma: number
    commentKarma: number
    created: number
  }
  ```

- [ ] **Tasks 9-11**: OAuth flow (`src/oauth-flow.ts`)
  - `generateAuthorizationUrl()` - Create Reddit OAuth URL
  - `exchangeCodeForTokens()` - Exchange code for tokens
  - `refreshAccessToken()` - Refresh expired tokens

- [ ] **Task 12**: RedditOAuthClient (`src/client.ts`)
  - Handle token refresh automatically
  - Provide authenticated request methods

- [ ] **Task 13**: API client (`src/api-client.ts`)
  - Wrapper for all Reddit API endpoints
  - Rate limiting (60 req/min)
  - Error handling

- [ ] **Task 14**: Export modules (`src/index.ts`)

---

## Phase 3: Frontend Implementation (30 tasks)
**Complete UI for Reddit agents**

### OAuth Routes (3 tasks)
- [ ] **Task 15**: OAuth initiation
  - File: `frontend/app/api/auth/reddit/oauth/route.ts`
  - Generate auth URL, set cookies

- [ ] **Task 16**: OAuth callback
  - File: `frontend/app/api/auth/reddit/callback/route.ts`
  - Exchange code for tokens, store in DB

- [ ] **Task 17**: Cookie management
  - Secure state parameter handling

### UI Components (3 tasks)
- [ ] **Task 18**: Reddit icon
  - File: `frontend/components/interface/brand-icons/RedditIcon.tsx`

- [ ] **Task 19**: Update CreateButton
  - File: `frontend/features/navigation/right-side-menu/create-button.tsx`
  - Add Reddit to platform options

- [ ] **Task 20**: Update agent card
  - File: `frontend/features/agent/agent-card/agent-card.tsx`
  - Display Reddit icon for Reddit agents

### Onboarding Flow (4 tasks)
- [ ] **Task 21**: Reddit research questions
  - Create new step component for Reddit-specific data

- [ ] **Task 22**: Target subreddits input
  - Multi-select or comma-separated input

- [ ] **Task 23**: Expertise areas selection
  - Topics the agent can discuss

- [ ] **Task 24**: Update research provider
  - Handle Reddit metadata in form state

### Settings UI (6 tasks)
- [ ] **Task 25**: Main settings card
  - File: `frontend/features/agent/settings/RedditSettingsCard.tsx`

- [ ] **Task 26**: Subreddit targeting UI
  - Add/remove subreddits dynamically

- [ ] **Task 27**: Karma thresholds
  - Minimum karma requirements

- [ ] **Task 28**: Behavior toggles
  - Post/comment/upvote on/off switches

- [ ] **Task 29**: Engagement frequency
  - Slider: low/medium/high

- [ ] **Task 30**: NSFW toggle
  - Avoid NSFW content option

### Mutations (4 tasks)
- [ ] **Task 31**: Update settings mutation
  - File: `frontend/mutations/agent/settings/updateRedditAgentSettings.ts`

- [ ] **Task 32**: Update subreddits mutation
  - File: `frontend/mutations/agent/settings/updateRedditTargetSubreddits.ts`

- [ ] **Task 33**: Support Reddit in createNewAgent
  - Update existing mutation

- [ ] **Task 34**: Support Reddit in character training
  - Update startTrainingNewCharacter.ts

### Analytics (4 tasks)
- [ ] **Task 35**: Karma metrics card
  - Display post/comment/total karma

- [ ] **Task 36**: Subreddit performance table
  - Show performance by subreddit

- [ ] **Task 37**: Engagement metrics
  - Add to main analytics page

- [ ] **Task 38**: Reddit feed item
  - Timeline display component

### Actions UI (3 tasks)
- [ ] **Task 39**: Handle Reddit actions
  - Update action-card.tsx

- [ ] **Task 40**: Action preview
  - Reddit-specific preview component

- [ ] **Task 41**: Subreddit context
  - Show which subreddit in action cards

### Navigation & Dashboard (3 tasks)
- [ ] **Task 42**: Platform selector
  - Add Reddit option

- [ ] **Task 43**: Status indicators
  - Reddit agent status display

- [ ] **Task 44**: Quick stats widget
  - Karma and engagement summary

---

## Phase 4: Sigma Engine Platform Client (18 tasks)
**Core Reddit functionality**

### Create `sigma-engine/src/platforms/reddit/`

- [ ] **Tasks 45-51**: Core structure
  - Create directory and base files
  - `client.ts` - Main RedditClient class
  - `fetch.ts` - API fetching logic
  - `interaction.ts` - Engagement logic
  - `post.ts` - Post creation
  - `utils.ts` - Helper functions
  - `types.ts` - Type definitions

- [ ] **Tasks 52-56**: API functionality
  - Fetch subreddit rules
  - Fetch subreddit feeds
  - Post comments
  - Upvote/downvote
  - Create posts

- [ ] **Tasks 57-60**: Engagement logic
  - Subreddit context analysis
  - LLM scoring for actions
  - Memory integration
  - Hourly engagement loop

- [ ] **Tasks 61-62**: Runtime integration
  - Add FullRedditAgent type
  - Update SigmaRuntime for Reddit

---

## Phase 5: Express API Updates (4 tasks)
**Character generation support**

- [ ] **Task 63**: Reddit profile scraping
  - Endpoint to fetch Reddit user data

- [ ] **Task 64**: Subreddit metadata
  - Extract subreddit information

- [ ] **Task 65**: Character generation
  - Handle Reddit profiles in generation

- [ ] **Task 66**: Persona traits
  - Extract Reddit-specific traits

---

## Phase 6: Agent API Updates (3 tasks)
**Minimal routing changes**

- [ ] **Task 67**: Platform routing
  - Add Reddit to platform switch in main.go

- [ ] **Task 68**: OAuth validation
  - Simple validation endpoint

- [ ] **Task 69**: Authentication
  - Ensure proper auth for Reddit

---

## Phase 7: Configuration & Polish (16 tasks)

### Environment (4 tasks)
- [ ] **Tasks 70-73**: Add to .env
  ```
  REDDIT_CLIENT_ID=
  REDDIT_CLIENT_SECRET=
  REDDIT_REDIRECT_URI=
  REDDIT_USER_AGENT=Squib/1.0
  ```

### Rate Limiting (2 tasks)
- [ ] **Task 74**: API rate limit (60/min)
- [ ] **Task 75**: Subreddit cooldowns

### Error Handling (3 tasks)
- [ ] **Tasks 76-78**: 
  - API error handling
  - Shadowban detection
  - Ban recovery

### Memory & Notifications (4 tasks)
- [ ] **Tasks 79-80**: Memory system
- [ ] **Tasks 81-82**: Notifications

### Database Migration (2 tasks)
- [ ] **Task 83**: Create migration
- [ ] **Task 84**: Run migration

### Documentation (1 task)
- [ ] **Task 85**: Setup guide

---

## Implementation Order

### Week 1: Foundation
1. Database schemas (Tasks 1-6)
2. OAuth package (Tasks 7-14)
3. Frontend OAuth routes (Tasks 15-17)

### Week 2: Frontend
1. Basic components (Tasks 18-20)
2. Onboarding (Tasks 21-24)
3. Settings UI (Tasks 25-30)
4. Mutations (Tasks 31-34)

### Week 3: Core Logic
1. Sigma Engine setup (Tasks 45-51)
2. API functionality (Tasks 52-56)
3. Engagement logic (Tasks 57-62)

### Week 4: Integration
1. Analytics UI (Tasks 35-38)
2. Actions UI (Tasks 39-41)
3. Express API (Tasks 63-66)
4. Agent API (Tasks 67-69)

### Week 5: Polish
1. Navigation (Tasks 42-44)
2. Environment (Tasks 70-73)
3. Rate limiting (Tasks 74-75)
4. Error handling (Tasks 76-78)

### Week 6: Final
1. Memory/Notifications (Tasks 79-82)
2. Migration (Tasks 83-84)
3. Documentation (Task 85)

---

## Key Implementation Notes

### Frontend Focus
- Complete UI implementation with all settings and analytics
- Reddit-specific onboarding questions
- Full action approval/denial flow
- Karma tracking and subreddit performance

### OAuth Package Responsibility
- ALL Reddit API calls go through the OAuth package
- Built-in rate limiting and error handling
- Token refresh handled automatically
- No direct API calls from other packages

### Sigma Engine Pattern
- Follow Twitter/LinkedIn client structure exactly
- Use existing memory and notification systems
- LLM integration for scoring and content generation
- Hourly engagement loops

### Simple Agent API Changes
- Just add Reddit to existing routing
- Use existing authentication middleware
- Minimal new endpoints needed

### Database First
- Everything depends on proper schema setup
- Use existing patterns from Twitter/LinkedIn
- Proper typing with Zod schemas

---

## Reddit-Specific Requirements

### Content Rules
- Plain text only (no markdown)
- 180 character limit for comments
- 300 character limit for titles
- Must include User-Agent header

### Rate Limits
- 60 requests per minute
- Subreddit posting cooldowns
- Karma-based throttling

### Safety
- Parse and follow subreddit rules
- Avoid controversial topics
- Detect shadowbans and bans
- NSFW content filtering

### Karma Strategy
- Start with beginner-friendly subreddits
- Build karma gradually
- Track performance by subreddit
- Adjust strategy based on results

---

## Success Metrics

1. **OAuth Flow**: Complete authentication working
2. **Agent Creation**: Can create Reddit agents
3. **Settings UI**: Full configuration options
4. **Engagement**: Comments and upvotes working
5. **Posting**: Can create posts in subreddits
6. **Analytics**: Karma and performance tracking
7. **Approval Flow**: Actions queued for approval
8. **Memory**: Learning from interactions

---

## Files to Reference

### OAuth Implementation
- `packages/twitter-oauth/src/oauth-flow.ts`
- `frontend/app/api/auth/twitter/oauth/route.ts`

### Platform Clients
- `sigma-engine/src/platforms/twitter/client.ts`
- `sigma-engine/src/platforms/linkedin/client.ts`

### Frontend Components
- `frontend/features/agent/settings/TwitterSettingsCard.tsx`
- `frontend/features/NEW_analytics/body/timeline/feed/feed-item-content-with-variations-linkedin.tsx`

### Database Patterns
- `packages/db/src/schema/sigma/sigma-schema.ts`
- `packages/db/src/schema/actions/action-schema.ts`

---

This focused TODO list provides a practical implementation path with heavy emphasis on frontend implementation, using the OAuth package for all API communication, and minimal changes to the agent-api routing layer.