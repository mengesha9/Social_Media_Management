# Squib System Architecture - Complete Integration Guide

## Table of Contents
1. [System Overview](#system-overview)
2. [Platform Selection and Account Creation](#1-platform-selection-and-account-creation)
3. [OAuth Authentication Flow](#2-oauth-authentication-flow)
4. [Onboarding Dashboard and Research](#3-onboarding-dashboard-and-research)
5. [Digital Twin Creation](#4-digital-twin-creation)
6. [Runtime Management](#5-runtime-management)
7. [Analytics and Platform-Specific Views](#6-analytics-and-platform-specific-views)
8. [Database Architecture](#7-database-architecture)
9. [Integration Guide for New Platforms](#8-integration-guide-for-new-platforms)

## System Overview

Squib is a multi-platform AI agent system that creates and manages digital twins for social media platforms. Currently supporting Twitter/X and LinkedIn, the system uses a modular architecture that facilitates adding new platforms.

### Core Architecture Components:
- **Frontend**: Next.js 15 App Router (`/frontend`)
- **Express API**: REST API for utilities (`/express-api`)
- **Sigma Engine**: AI Agent orchestration layer (`/sigma-engine`)
- **Agent API**: GoLang middleware for authentication (`/agent-api`)
- **Shared Packages**: Workspace packages (`/packages/*`)

## 1. Platform Selection and Account Creation

### Entry Points
The user journey begins through multiple possible entry points:

#### A. Onboarding Steps Card (`frontend/features/overview/components/onboarding-steps-card.tsx`)
- Lines 105-154: Defines the 4-step process
  1. Build Agent - Choose X or LinkedIn
  2. Refine - Perfect your agent
  3. Credentials - Connect platform
  4. Deploy - Start your agent

#### B. Create Button Component (`frontend/features/navigation/right-side-menu/create-button.tsx`)
- Lines 13-50: Handles platform selection
- Triggers `createNewAgent(client)` mutation
- Routes to `/build-agent/${agentId}/setup`

### Key Files:
- `frontend/features/overview/components/onboarding-steps-card.tsx`
- `frontend/features/navigation/right-side-menu/create-button.tsx`
- `frontend/mutations/agent/createNewAgent.ts`

## 2. OAuth Authentication Flow

### Twitter OAuth Implementation

#### OAuth Initiation (`frontend/app/api/auth/twitter/oauth/route.ts`)
```typescript
// Lines 14-96: OAuth flow initiation
- Generates PKCE parameters (codeVerifier, codeChallenge, state)
- Creates authorization URL
- Stores parameters in secure HTTP-only cookies
- Supports re-authentication via forceLogin parameter
```

#### OAuth Package (`packages/twitter-oauth/src/oauth-flow.ts`)
```typescript
// Lines 28-52: generateAuthorizationUrl
- Constructs Twitter OAuth2 authorization URL
- Implements PKCE flow with S256 challenge method
- Required scopes: tweet.read, tweet.write, users.read, follows.read, follows.write, offline.access

// Lines 54-91: exchangeCodeForTokens
- Exchanges authorization code for access/refresh tokens
- Implements secure error handling with sanitized messages

// Lines 93-126: refreshAccessToken
- Handles token refresh when access token expires
```

#### Re-authentication Trigger (`frontend/features/agent/start-stop-button.tsx`)
```typescript
// Lines 30-62: OAuth re-authentication handling
- Detects when OAuth re-auth is required
- Initiates OAuth flow with credentials ID
- Preserves return URL for post-auth redirect
```

### LinkedIn OAuth Implementation
Similar structure but uses different OAuth endpoints and token management:
- Stores tokens with expiration tracking
- Uses access token encryption via `@squib/encryption`

### Key Files:
- `frontend/app/api/auth/twitter/oauth/route.ts`
- `packages/twitter-oauth/src/oauth-flow.ts`
- `frontend/features/agent/start-stop-button.tsx`

## 3. Onboarding Dashboard and Research

### Research Flow (`frontend/features/agent-onboarding/research/`)

#### Research Client (`research-client.tsx`)
```typescript
// Lines 19-105: Main research UI container
- Wraps content in ResearchProvider
- Handles mobile/desktop layouts
- Navigation between research steps
```

#### Research Provider (`research-provider.tsx`)
- Manages form state across all research steps
- Handles data persistence and validation
- Orchestrates step navigation

#### Research Steps (`steps/`)
1. `basic-information-research.tsx` - Name, personal/brand selection
2. `goals-research.tsx` - Overall objectives
3. `personality-sliders.tsx` - Voice customization
4. `voice-research.tsx` - Tone and style
5. `references-research.tsx` - Social media accounts
6. `research-file-upload.tsx` - Document uploads
7. `review-research.tsx` - Final review
8. `review-modal.tsx` - Submission confirmation

### Key Files:
- `frontend/features/agent-onboarding/research/research-client.tsx`
- `frontend/features/agent-onboarding/research/research-provider.tsx`
- `frontend/features/agent-onboarding/research/steps/`

## 4. Digital Twin Creation

### Character Generation Process (`frontend/mutations/agent/startTrainingNewCharacter.ts`)

#### Initiation (Lines 11-199)
```typescript
// Lines 34-41: Updates agent with name
// Lines 43-133: Creates progress tracking structure
// Lines 147-168: Inserts onboarding record
// Lines 171-181: Triggers character generation API
```

#### Progress Tracking Structure
```typescript
// Lines 43-89: Data gathering phase
- Twitter scraping (main + other accounts)
- LinkedIn scraping

// Lines 69-89: Character creation phase
- Generate initial persona
- Validate persona integrity
- Clean up redundancies

// Lines 91-133: Training phase (Twitter only)
- Create simulation environment
- Validate environment
- Create and evaluate actions
- Refine and validate persona

// Lines 135-145: Example generation
- Create example posts for the persona
```

### Backend Processing (`sigma-engine/src/creation/client.ts`)
- Handles the actual AI processing
- Scrapes social media profiles
- Generates character data using LLMs
- Refines through iterative simulation

### Key Files:
- `frontend/mutations/agent/startTrainingNewCharacter.ts`
- `sigma-engine/src/creation/client.ts`
- `express-api/src/character/generateCharacterFile.ts`

## 5. Runtime Management

### Start/Stop Mechanism (`frontend/context/agent-status/agent-status-provider.tsx`)

#### Agent Status Provider (Lines 35-252)
```typescript
// Lines 48-88: Fetches agent status every 5 seconds
// Lines 101-150: Enforces agent limits based on plan
// Lines 198-233: handleStartAgent function
// Lines 235-252: handleStopAgent function
```

#### Start Button Component (`frontend/features/agent/start-stop-button.tsx`)
```typescript
// Lines 131-217: handleStart function
- Checks OAuth re-authentication needs
- Validates agent start eligibility
- Handles upgrade prompts for plan limits
- Tracks analytics events

// Lines 219-222: handleStop function
- Triggers agent stop
- Tracks stop events
```

### Platform-Specific Clients

#### Twitter Interaction (`sigma-engine/src/platforms/twitter/interaction.ts`)
```typescript
// Lines 271-325: start() method
- Sets up processing intervals
- Initiates timeline fetching
- Schedules action execution

// Lines 440-732: processUnprocessedTweets()
- Fetches tweets from timeline
- Scores actions using LLM
- Queues interactions
```

#### Twitter Posting (`sigma-engine/src/platforms/twitter/post.ts`)
```typescript
// Lines 1012-1097: setupPostingInterval()
- Calculates posting frequency
- Sets up automated posting schedule
- Handles initial post creation
```

### Key Files:
- `frontend/context/agent-status/agent-status-provider.tsx`
- `frontend/features/agent/start-stop-button.tsx`
- `sigma-engine/src/platforms/twitter/interaction.ts`
- `sigma-engine/src/platforms/twitter/post.ts`
- `sigma-engine/src/platforms/linkedin/interaction.ts`
- `sigma-engine/src/platforms/linkedin/post.ts`

## 6. Analytics and Platform-Specific Views

### Analytics Dashboard (`frontend/app/dashboard/(withNav)/agents/[agent_id]/analytics/`)

#### Page Component (`page.tsx`)
```typescript
// Lines 14-69: Analytics page setup
- Fetches user, agent, and chart data in parallel
- Wraps in AnalyticsProvider
- Renders AnalyticsHeader and TabSelector
```

### Agent Card Component (`frontend/features/agent/agent-card/agent-card.tsx`)
```typescript
// Lines 120-243: Agent card rendering
- Shows platform icon (Twitter/LinkedIn)
- Displays agent status badge
- Links to analytics page: /dashboard/agents/${agent.id}/analytics
- Handles draft/active state differentiation
```

### Platform Detection
The system determines platform type through:
1. `agent.client` field ("twitter" or "linkedin")
2. Platform-specific icons and branding
3. Platform-specific interaction/post clients

### Key Files:
- `frontend/app/dashboard/(withNav)/agents/[agent_id]/analytics/page.tsx`
- `frontend/features/agent/agent-card/agent-card.tsx`
- `frontend/features/NEW_analytics/body/timeline/feed/feed-item-content-with-variations-linkedin.tsx`

## 7. Database Architecture

### Core Tables (`packages/db/src/schema/`)

#### Agents Table (`sigma/sigma-schema.ts`)
```typescript
// Lines 176-194: agentsTable
- id: UUID primary key
- name: Agent name
- userId: Reference to user
- characterId: Reference to character
- client: Platform type (twitter/linkedin)
- status: Agent status (running/stopped/starting)
- credentialsId: Reference to credentials
- isDraft: Draft/active state
```

#### Credentials Types
```typescript
// Lines 32-39: TwitterCredentials (legacy)
// Lines 41-53: TwitterCredentialsOAuth
// Lines 55-66: LinkedInCredentials
```

#### Settings Types
```typescript
// Lines 103-124: TwitterAgentSettings
- Behavior settings (auto/approval/disabled)
- Rate limits (posts/replies/likes per week)
- Timeline configurations
- Community engagement settings

// Lines 137-152: LinkedinAgentSettings
- Similar structure adapted for LinkedIn
```

#### Actions Table (`actions/action-schema.ts`)
- Stores pending/approved/rejected actions
- Links to agent and platform
- Contains content and variations

#### Characters Table (`character/character-schema.ts`)
- Stores generated character data
- Bio, topics, adjectives, style
- Post examples and message templates

### Key Files:
- `packages/db/src/schema/sigma/sigma-schema.ts`
- `packages/db/src/schema/actions/action-schema.ts`
- `packages/db/src/schema/character/character-schema.ts`

## 8. Integration Guide for New Platforms

To integrate a new platform (e.g., Instagram, TikTok), follow these steps:

### Step 1: Database Schema Updates
1. Add new platform to `agentClientEnum` in `packages/db/src/schema/shared/enums-schema.ts`
2. Create platform-specific credentials type in `sigma-schema.ts`
3. Create platform-specific settings type
4. Update union types (`AgentCredentials`, `AgentSettings`)

### Step 2: OAuth Implementation
1. Create OAuth package: `packages/[platform]-oauth/`
2. Implement OAuth flow following Twitter pattern:
   - `src/oauth-flow.ts` - Core OAuth functions
   - `src/types.ts` - Type definitions
   - `src/client.ts` - API client wrapper
3. Create API routes in `frontend/app/api/auth/[platform]/`

### Step 3: Platform Clients in Sigma Engine
1. Create directory: `sigma-engine/src/platforms/[platform]/`
2. Implement required files:
   - `client.ts` - Main platform client
   - `post.ts` - Posting functionality
   - `interaction.ts` - Engagement functionality
   - `fetch.ts` - Timeline fetching
   - `utils.ts` - Helper functions

### Step 4: Frontend Integration
1. Add platform icon component in `frontend/components/interface/brand-icons/`
2. Update `CreateButton` component to include new platform
3. Add platform case in `agent-card.tsx` for icon display
4. Create platform-specific analytics components if needed

### Step 5: Onboarding Updates
1. Add platform-specific research questions if needed
2. Update character generation to handle platform nuances
3. Add platform-specific training data collection

### Step 6: Runtime Integration
1. Update `SigmaRuntime` to instantiate platform client
2. Add platform case in agent start/stop logic
3. Implement platform-specific rate limiting

### Example File Structure for New Platform:
```
/packages/instagram-oauth/
  /src/
    - oauth-flow.ts
    - types.ts
    - client.ts
    - index.ts
  - package.json

/sigma-engine/src/platforms/instagram/
  - client.ts
  - post.ts
  - interaction.ts
  - fetch.ts
  - utils.ts
  - types.ts

/frontend/app/api/auth/instagram/
  /oauth/
    - route.ts
  /callback/
    - route.ts
```

## Key Patterns and Conventions

### Error Handling
- All OAuth errors are sanitized before client exposure
- Platform API errors logged server-side only
- User-friendly error messages via toast notifications

### State Management
- Agent status polled every 5 seconds
- Real-time updates via Supabase channels
- Local state synced with database state

### Security
- OAuth tokens encrypted at rest
- PKCE flow for OAuth 2.0
- HTTP-only cookies for sensitive data
- Credential validation before agent start

### Rate Limiting
- Per-platform rate limits configured in settings
- Weekly quotas with daily distribution
- Automatic enforcement via agent status provider

### Memory System
- Semantic search with vector embeddings
- Context-aware memory retrieval
- Feedback incorporation for learning

## Conclusion

This architecture enables seamless multi-platform agent management with clear separation of concerns. The modular design facilitates adding new platforms while maintaining consistent user experience and security standards. Each component is designed to be independently scalable and maintainable.

For questions or clarifications about specific implementation details, refer to the noted file paths and line numbers in each section.