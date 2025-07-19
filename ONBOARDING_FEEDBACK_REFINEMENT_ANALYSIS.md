# Onboarding Feedback Refinement Process Analysis

## Overview

This document provides a detailed analysis of the onboarding feedback refinement process, starting from the `startFeedbackRefinement.ts` function and tracing through the entire data flow, database operations, API calls, and user interface interactions.

## Process Flow Summary

The feedback refinement process allows users to provide feedback on generated posts and replies, which is then used to improve the AI agent's persona. The process involves multiple systems working together: Frontend React components, Go API middleware, Sigma Engine (Node.js), and database operations.

## 1. Initial Trigger: `startFeedbackRefinement.ts`

**Location**: `frontend/mutations/onboarding/startFeedbackRefinement.ts`

**Purpose**: Server action that initiates the feedback refinement process

### Function Flow:

1. **User Authentication**: Gets user info with onboarding data using `getUserInfo({ withOnboarding: true })`
2. **Data Validation**: Validates feedback data against `fullFeedbackSchema`
3. **Onboarding Record Lookup**: Finds the appropriate onboarding record for the specific agent
4. **Status Check**: Prevents duplicate refinement if already in "refining" status
5. **API Call**: Makes POST request to `AGENT_START_FEEDBACK_REFINEMENT_URL` (Go API)

### Data Passed to Backend:

```typescript
{
  agentId: currentOnboarding.agentId,
  characterId: currentOnboarding.characterId,
  feedbackItems: validatedData.data
}
```

### Feedback Schema Structure:

```typescript
// Posts
{
  id: string,
  type: "post",
  post: string,
  thought: string,
  selectedAdjective: string,
  topic: string,
  isRejected: boolean | null,
  feedback: string | null
}

// Replies (Twitter only)
{
  id: string,
  type: "reply",
  post: string,
  replyingTo: string,
  thought: string,
  selectedAdjective: string,
  topic: string,
  isRejected: boolean | null,
  feedback: string | null
}
```

## 2. Go API Layer

**Location**: `agent-api/api/eliza-handler.go` → `ProcessOnboardingFeedback`

### Go API Flow:

1. **Authentication**: Validates user via middleware (`middleware.GetAuthUser`)
2. **Request Forwarding**: Forwards request to Sigma Engine at `/onboarding/process-feedback`
3. **Response Handling**: Returns Sigma Engine response to frontend

**API Endpoint**: `/sigma/onboarding/process-feedback` (user-authenticated)

## 3. Sigma Engine Processing

**Location**: `sigma-engine/src/index.ts` → `/onboarding/process-feedback` endpoint

### Main Processing Steps:

#### A. Feedback Processing on Memories

- **Service**: `OnboardingMemoryService.processFeedbackOnMemories()`
- **Purpose**: Updates existing memories with user feedback
- **Process**:
  - Finds existing memories for each feedback item
  - Applies approval/rejection feedback using `TemporalLearningService`
  - Updates memory metadata with feedback status
  - Enables character evolution through feedback

#### B. Post-Feedback Content Generation

After successful feedback processing, generates new display content:

**For All Agents (6 Posts)**:

- **Service**: `OnboardingPostGenerationService.generatePosts()`
- **Count**: 6 posts
- **Storage**:
  - Saved as memories in the memory system
  - Saved to `postFeedbackDisplayTable` for frontend display

**For Twitter Agents Only (4 Replies)**:

- **Service**: `OnboardingReplyGenerationService.generateReplies()`
- **Count**: 4 replies
- **Storage**: Same dual storage as posts
- **Note**: LinkedIn agents skip reply generation

## 4. Database Operations

### Generation Status Updates

**Table**: `onboarding`
**Field**: `generationStatus`
**Values**: `"pending"` → `"running"` → `"completed"` → `"refining"` → `"completed"`

### Content Storage Tables

#### A. `postFeedbackDisplayTable` (temp_post_feedback_display)

**Purpose**: Stores generated posts/replies for frontend feedback UI
**Schema**:

```sql
- id: uuid (primary key)
- userId: uuid (foreign key to users)
- characterId: uuid (foreign key to characters)
- type: post_feedback_type ('post' | 'reply')
- replyingTo: text (nullable, for replies)
- post: text (the generated content)
- thought: text (AI's reasoning)
- selectedAdjective: text
- topic: text
- createdAt: timestamp
```

**Lifecycle**:

- **Created**: When posts/replies are generated (initial or after feedback)
- **Cleared**: Before new generation (clean slate approach)
- **Used**: Frontend loads from this table for feedback UI

#### B. Memory System

**Purpose**: Long-term storage of posts/replies as agent memories
**Features**:

- Hierarchical context organization
- Semantic embeddings for retrieval
- Temporal learning integration
- Feedback metadata tracking

### Refinement Count Tracking

**Table**: `onboarding`
**Field**: `refinementCount` (integer, default 0)
**Purpose**: Tracks how many times user has refined the persona

## 5. Frontend State Management

### Local Storage Management

**File**: `frontend/utils/local-storage.ts`

**Storage Keys**:

- Platform-specific: `feedback-form-data-{platform}` (legacy)
- Agent-specific: `feedback-form-data-{agentId}` (current)

**Data Flow**:

1. **Load**: Feedback UI loads from localStorage if available, otherwise from database
2. **Save**: User feedback changes saved to localStorage immediately
3. **Clear**: localStorage cleared when refinement starts successfully

### React Context Providers

#### A. `FeedbackProvider` (Onboarding)

**Location**: `frontend/features/agent-onboarding/feedback/feedback-provider.tsx`
**State Management**:

- `fullFeedbackState`: Array of feedback items
- `isRefining`: Boolean refinement status
- `formStep`: Current UI step (posts/replies/review)
- `refinementCount`: Number of refinements completed

#### B. `CurationFeedbackProvider` (Build Agent)

**Location**: `frontend/app/build-agent/[agentId]/curation/curation-page-client.tsx`
**Similar functionality but for the build-agent flow**

## 6. User Interface Flow

### Step Navigation

**Steps**:

1. **Posts**: Review and provide feedback on generated posts
2. **Replies**: Review and provide feedback on generated replies (Twitter only)
3. **Review**: Summary and initiate refinement

### Platform Differences

- **Twitter**: Shows both posts and replies steps
- **LinkedIn**: Shows only posts step (replies skipped)

### Refinement Loading States

**Component**: `FeedbackRefiningLoader`
**Process**:

1. **Immediate UI Update**: `setIsRefining(true)` for instant feedback
2. **Progress Simulation**: Fake progress indicators while waiting
3. **Backend Polling**: Checks refinement status every 5 seconds
4. **Completion**: Shows success message and refreshes content

## 7. Post-Refinement Actions

### Content Refresh

**Process**:

1. **15-second delay**: Allows backend to complete generation
2. **localStorage clear**: Removes cached feedback data
3. **Database reload**: Fetches new posts/replies from `postFeedbackDisplayTable`
4. **UI update**: Displays new generated content

### Refinement Completion

**Function**: `moveUserToFinalOnboardingStep()`
**Actions**:

1. **Agent Status**: Sets `isDraft: false` in `agentsTable`
2. **Cleanup**: Deletes onboarding record from `onboardingTable`
3. **User Status**: Updates `pending_access: 3` in Supabase auth metadata
4. **Navigation**: Redirects to dashboard

## 8. Error Handling & Edge Cases

### Validation Errors

- **Frontend**: Schema validation using Zod
- **Backend**: Request validation and error responses
- **UI**: Toast notifications for user feedback

### Concurrent Refinement Prevention

- **Check**: `generationStatus === "refining"`
- **Action**: Early return with no error (idempotent)

### Platform-Specific Logic

- **LinkedIn**: Skips reply generation and UI steps
- **Twitter**: Full posts + replies workflow

### Memory System Integration

- **Success**: Memories updated with feedback
- **Failure**: Logged but doesn't fail the request
- **Character Evolution**: Enabled through characterId parameter

## 9. Current Issues & Limitations

### Known Problems

1. **Async Timing**: 15-second hardcoded delay for backend completion
2. **Error Recovery**: Limited retry mechanisms
3. **Progress Tracking**: Fake progress indicators instead of real status
4. **Memory Failures**: Memory storage failures don't propagate to user

### Missing Features

1. **Real-time Progress**: No WebSocket or SSE for live updates
2. **Granular Feedback**: Limited feedback categories
3. **Batch Operations**: No bulk approval/rejection
4. **Undo Functionality**: No way to revert refinements

## 10. Data Flow Diagram

```
Frontend (startFeedbackRefinement)
    ↓ POST /sigma/onboarding/process-feedback
Go API (eliza-handler.go)
    ↓ Forward to Sigma Engine
Sigma Engine (/onboarding/process-feedback)
    ↓ Process feedback on memories
OnboardingMemoryService
    ↓ Update existing memories
TemporalLearningService
    ↓ Apply feedback to memories
    ↓ Generate new content
OnboardingPostGenerationService (6 posts)
OnboardingReplyGenerationService (4 replies, Twitter only)
    ↓ Save to database
postFeedbackDisplayTable (for UI)
Memory System (for agent behavior)
    ↓ Response back to frontend
Frontend UI refresh (after 15s delay)
```

## 11. Function Names Reference

### Frontend Functions

- `startFeedbackRefinement()` - Main trigger function
- `getUserInfo()` - User data fetching
- `fetchWithAuthServer()` - Authenticated API calls
- `moveUserToFinalOnboardingStep()` - Completion handler
- `clearAllOnboardingData()` - localStorage cleanup
- `refreshPostsAndReplies()` - Content reload

### Backend Services

- `ProcessOnboardingFeedback()` - Go API handler
- `OnboardingMemoryService.processFeedbackOnMemories()` - Memory updates
- `TemporalLearningService.processFeedback()` - Feedback application
- `OnboardingPostGenerationService.generatePosts()` - Post generation
- `OnboardingReplyGenerationService.generateReplies()` - Reply generation

### Database Operations

- `db.query.onboardingTable.findFirst()` - Onboarding lookup
- `db.insert(postFeedbackDisplayTable)` - Content storage
- `db.delete(postFeedbackDisplayTable)` - Content cleanup
- `db.update(agentsTable)` - Agent status updates

## 12. Timing & Performance

### Critical Timing Points

1. **Immediate UI Response**: `setIsRefining(true)` - instant
2. **API Response**: Go API forward - ~1-2 seconds
3. **Memory Processing**: Feedback application - ~5-10 seconds
4. **Content Generation**: New posts/replies - ~10-30 seconds
5. **Frontend Refresh**: Hardcoded 15-second delay
6. **Total Process**: ~30-45 seconds end-to-end

### Performance Considerations

- **Parallel Generation**: Posts and replies generated in batches
- **Memory Optimization**: Selective memory updates vs full regeneration
- **Database Cleanup**: Old display content deleted before new insertion
- **Frontend Caching**: localStorage used to preserve user input

This analysis covers the complete flow of the onboarding feedback refinement process, from user interaction through backend processing to final content generation and display.
