# Post Variations System - Complete Analysis

## Overview

The variations system allows users to generate multiple AI-created versions of their social media posts (posts, replies, and quotes) for Twitter and LinkedIn. Users can select from different variations that offer different tones, lengths, and approaches while maintaining the core message.

## Data Architecture

### Core Data Structure

The variations system uses a unified `PostVariation` type across the entire application:

```typescript
type PostVariation = {
  content: string          // The actual post text
  thought: string          // AI's reasoning for this variation
  style?: string           // Style descriptor (e.g., "casual", "professional")
  objectives?: string[]    // Goals this variation achieves
  lengthType?: "shorter" | "standard" | "longer"
  isOriginal?: boolean     // Marks the original/primary version
}
```

### Database Schema (packages/db/src/schema/actions/action-types.ts)

#### Twitter Actions
- **TwitterPostData**: `selectedIndex: number`, `variations: PostVariation[]`
- **TwitterReplyData**: `selectedIndex: number`, `variations: PostVariation[]` 
- **TwitterQuoteData**: `selectedIndex: number`, `variations: PostVariation[]`

#### LinkedIn Actions
- **LinkedInPostData**: `selectedIndex: number`, `variations: PostVariation[]`

### Key Principles
1. **Single Source of Truth**: All variations (including original) stored in one `variations` array
2. **0-based Indexing**: `selectedIndex` where 0 = original, 1-4 = AI variations
3. **Consistent Structure**: Same `PostVariation` type across all platforms and action types

## Core Functions

### 1. Variation Generation

#### Frontend API (`frontend/mutations/agent/generateVariations.ts`)
```typescript
generateVariations(agentId: string, content: string, actionType: "post" | "reply" | "quote")
```
- **Purpose**: Frontend mutation to request variation generation
- **Flow**: Frontend → Agent API → Sigma Engine → LLM → Database
- **Returns**: Array of `Variation` objects with AI-generated alternatives

#### Backend Implementation Chain

**Agent API** (`agent-api/services/eliza-service.go:CreatePost`)
- Receives `generateVariations: bool` parameter
- Forwards request to Sigma Engine

**Sigma Engine** (`sigma-engine/src/core/SigmaRuntime.ts:createPost`)
- Orchestrates the entire creation process
- Calls platform-specific clients (Twitter/LinkedIn)

**Platform Clients** (`sigma-engine/src/platforms/twitter/post.ts`, `linkedin/post.ts`)
- `handleCreatePost(generateVariations: boolean)`
- `buildVariationsPrompt()` - Creates AI prompts for variation generation
- Uses `callLLM()` with structured Zod schemas for reliable output

### 2. Content Storage and Updates

#### Update Action Content (`frontend/mutations/agent/updateActionContent.ts`)
```typescript
updateActionContent(actionId: string, content: string, actionType: string, selectedIndex: number, onlyUpdateSelection?: boolean)
```

**Key behaviors:**
- **Variation Management**: Ensures variations array exists, initializes if missing
- **Content Sync**: Updates both variation content and main action content field
- **Selection Persistence**: Tracks which variation is currently selected
- **Platform Handling**: Different logic for Twitter vs LinkedIn content structures

#### Database Operations
- Updates `actionsTable.data` field with new variations array
- Maintains backward compatibility with existing content structure
- Handles both content updates and selection changes

### 3. UI Components

#### Main Component (`frontend/features/NEW_analytics/body/timeline/feed/feed-item-content-with-variations.tsx`)

**State Management:**
```typescript
const [selectedIndex, setSelectedIndex] = useState<number>(currentSelectedIndex)
const [localVariations, setLocalVariations] = useState<PostVariation[]>(currentVariations)
const [isGenerating, setIsGenerating] = useState(false)
```

**Key Features:**
- **On-demand Generation**: Variations only created when user clicks "Generate Variations"
- **Dropdown Selection**: Shows all variations with metadata (style, objectives, character count)
- **Real-time Updates**: UI reflects changes immediately
- **Edit Capability**: Users can edit any variation, changes persist to database
- **Status Awareness**: Different behavior for pending vs approved posts

#### Reusable Component (`frontend/components/custom/editable-text-with-variations.tsx`)
- Generic component for variation handling across different contexts
- Handles generation, selection, and editing workflows
- Provides consistent UI/UX patterns

## Data Flow

### 1. Initial Post Creation
```
User creates post → Action created with:
{
  variations: [{
    content: "Original text",
    thought: "Original version", 
    isOriginal: true
  }],
  selectedIndex: 0
}
```

### 2. Variation Generation Flow
```
User clicks "Generate Variations" →
Frontend: generateVariations() →
Agent API: /create-post →
Sigma Engine: createPost() →
Platform Client: handleCreatePost(generateVariations=true) →
LLM: Generate 4 variations →
Database: Update action.data.variations →
Frontend: Display dropdown with 5 options (original + 4 variations)
```

### 3. Variation Selection Flow
```
User selects variation from dropdown →
Frontend: updateActionContent(onlyUpdateSelection=true) →
Database: Update selectedIndex →
UI: Content display updates immediately
```

### 4. Content Editing Flow
```
User edits variation content →
Frontend: updateActionContent() →
Backend: Update variations[selectedIndex].content →
Database: Persist changes →
UI: Reflect changes in display
```

### 5. Approval Flow
```
Post approved →
System uses variations[selectedIndex].content as final content →
Platform API posts the selected variation
```

## Technical Implementation Details

### LLM Integration

#### Variation Schema (Zod-validated)
```typescript
const variationsSchema = z.object({
  original: z.object({
    post: z.string(),
    thought: z.string(),
    style: z.string().optional(),
    objectives: z.array(z.string()).optional(),
  }),
  variations: z.array(z.object({
    post: z.string(),
    thought: z.string(), 
    style: z.string().optional(),
    objectives: z.array(z.string()).optional(),
    lengthType: z.enum(["shorter", "standard", "longer"]).optional(),
  }))
})
```

### Error Handling

**Generation Failures:**
- Graceful degradation: continues with original post if variations fail
- Logging and monitoring for debugging
- User feedback with retry options

**Validation:**
- Zod schema validation ensures response structure
- Content length validation (5000 char max)
- Authorization checks (user owns the action)

### Performance Considerations

**On-demand Generation:**
- Variations only generated when explicitly requested
- Saves API costs and reduces latency for regular posts
- "Generate Variations" button appears when no variations exist

**Caching:**
- Generated variations persisted in database
- No re-generation unless user explicitly requests new ones
- Local state management for immediate UI responsiveness

## Platform Differences

### Twitter
- Handles posts, replies, and quotes
- Content structure: `{ type: "text", text: string }` for posts
- Character limits and platform-specific constraints

### LinkedIn  
- Currently supports posts only
- Simpler content structure: direct string content
- Professional tone and length considerations

## Migration and Backward Compatibility

Need this for already generated posts/replies/quotes for existing users.

The current system maintains compatibility with older data structures:
- Actions without `variations` array get initialized with original content
- Old `selectedVariationIndex: -1` maps to `selectedIndex: 0`
- Old `originalVersion` field content moved to `variations[0]`

## Key Files Reference

- **Database Schema**: `packages/db/src/schema/actions/action-types.ts:78-85`
- **Generation API**: `frontend/mutations/agent/generateVariations.ts:17-21`
- **Update Logic**: `frontend/mutations/agent/updateActionContent.ts:5-11`
- **Main UI Component**: `frontend/features/NEW_analytics/body/timeline/feed/feed-item-content-with-variations.tsx:68-76`
- **Reusable Component**: `frontend/components/custom/editable-text-with-variations.tsx:28-37`
- **Twitter Backend**: `sigma-engine/src/platforms/twitter/post.ts:443-476`
- **LinkedIn Backend**: `sigma-engine/src/platforms/linkedin/post.ts`
- **Core Runtime**: `sigma-engine/src/core/SigmaRuntime.ts:createPost`