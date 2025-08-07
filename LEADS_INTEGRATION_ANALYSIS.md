# Squib Leads Integration Architecture Analysis

## Executive Summary

After comprehensive analysis of the Squib codebase, I've found that the current architecture provides an excellent foundation for implementing the leads functionality. The system already captures rich user interaction data through the memory system and has most of the infrastructure needed. The main work involves creating the enrichment service, extending the database schema, and building the frontend components.

## Current Architecture Overview

### Database & Data Flow

#### Action Data Structure
The actions system captures comprehensive user interaction data:

```typescript
// Actions Table stores all agent interactions
actionsTable {
  type: "post" | "quote" | "reply" | "like" | "repost"
  data: Action // JSONB containing full tweet and user data
}

// Tweet objects contain rich user information:
Tweet {
  userId: string           // Twitter user ID (unique identifier)
  username: string         // Twitter handle
  userAvatar: string       // Profile image URL
  userFollowers: number    // Follower count
  text: string            // Tweet content
  likes: number           // Engagement metrics
  retweets: number
  replies: number
  // ... plus hashtags, mentions, urls, etc.
}
```

#### Memory System Integration
The memory system already tracks all user interactions with `targetUserId`:

```typescript
memoriesTable {
  targetUserId: string     // Perfect for lead identification
  content: string          // Rich interaction context
  tags: string[]          // Searchable metadata
  embedding: number[]     // Semantic search capability
  platform: "twitter"    // Source platform
  action: "like" | "reply" | "quote" | "fetch"
}
```

**Key Finding**: Every interaction (like, reply, quote) already stores the target user's complete profile data and is trackable via `targetUserId`.

### Current Capabilities

#### ✅ What Works Today
1. **User Data Capture**: Rich user profiles captured for every interaction
2. **Deduplication**: Memory system naturally deduplicates via `targetUserId`
3. **Interaction History**: Complete history of agent interactions with each user
4. **Semantic Search**: Embeddings allow finding users by topics/interests
5. **Real-time Updates**: Supabase realtime for live data updates
6. **Character Creation**: Robust system for creating AI personalities from Twitter data
7. **Direct Chat**: Existing DirectClient for conversing with AI characters

#### ❌ What's Missing
1. **Lead Enrichment Service**: No automated profile enhancement
2. **Frontend Interface**: No leads tab or management UI
3. **Lead Database Schema**: No dedicated lead storage/status tracking
4. **External Data Integration**: No connection to enrichment APIs
5. **Lead Scoring**: No qualification or prioritization system

## Recommended Implementation Approach

### Phase 1: Backend Foundation

#### 1. Database Schema Extensions

```sql
-- Add lead tracking table
CREATE TABLE leads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id UUID REFERENCES agents(id) ON DELETE CASCADE,
  twitter_user_id TEXT NOT NULL,
  twitter_username TEXT NOT NULL,
  enrichment_status TEXT DEFAULT 'pending', -- 'pending', 'enriching', 'enriched', 'failed'
  enrichment_data JSONB,
  character_id UUID REFERENCES characters(id) ON DELETE SET NULL,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(agent_id, twitter_user_id)
);

-- Add enrichment progress tracking
CREATE TABLE lead_enrichments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id UUID REFERENCES leads(id) ON DELETE CASCADE,
  status TEXT DEFAULT 'running', -- 'running', 'completed', 'failed'
  progress_data JSONB,
  started_at TIMESTAMP DEFAULT NOW(),
  completed_at TIMESTAMP
);
```

#### 2. Lead Enrichment Service

Create `sigma-engine/src/creation/LeadEnrichmentService.ts`:

```typescript
export class LeadEnrichmentService {
  async enrichLead(username: string, agentId: string): Promise<LeadEnrichmentResult> {
    // 1. Scrape Twitter profile using existing TwitterScrapingFetchClient
    // 2. Generate lightweight character profile (bio, interests, style)
    // 3. Store as lead character (not full agent)
    // 4. Update lead status and enrichment data
    // 5. Return enriched lead data
  }
  
  private async generateLeadCharacter(twitterData: ScrapeResult[]): Promise<LeadCharacterFile> {
    // Adapted from CreationClient but focused on lead-specific insights
    // Generate: bio, interests, engagement patterns, conversation starters
  }
}
```

#### 3. API Endpoints

Add to `sigma-engine/src/index.ts`:

```typescript
// Enrich individual lead
app.post("/leads/enrich", async (req, res) => {
  const { username, agentId } = req.body
  const enrichmentService = new LeadEnrichmentService()
  const result = await enrichmentService.enrichLead(username, agentId)
  res.json(result)
})

// Get lead enrichment status
app.get("/leads/status/:leadId", async (req, res) => {
  // Return enrichment progress similar to agent creation status
})
```

### Phase 2: Frontend Implementation

#### 1. Extend Analytics Provider

Add to `frontend/features/NEW_analytics/analytics-provider.tsx`:

```typescript
// Add to AgentTab type
export type AgentTab = 
  | "actions" | "settings" | "errors" | "training" 
  | "knowledge" | "calendar" | "analytics" | "leads"

// Add leads state
type LeadsData = {
  leads: LeadInfo[]
  leadFilters: LeadFilters
  isLeadsLoading: boolean
  enrichingLeads: Set<string>
}

// Add leads functions
const fetchLeads = async (filters: LeadFilters) => {
  // Extract unique users from actions and memory data
  // Combine with enrichment status from leads table
}

const enrichLead = async (username: string) => {
  // Trigger lead enrichment via API
  // Update loading state optimistically
}
```

#### 2. Create Leads Components

```
frontend/features/NEW_analytics/body/leads/
├── agent-leads.tsx              # Main leads tab component
├── leads-table.tsx              # Table showing all leads
├── lead-row.tsx                 # Individual lead display
├── enrich-button.tsx            # Enrichment trigger
├── lead-profile-dialog.tsx      # Detailed lead view
└── bulk-enrich-dialog.tsx       # Batch processing
```

#### 3. Leads Table Component

```typescript
interface LeadInfo {
  id: string
  twitterUserId: string
  username: string
  displayName?: string
  avatar?: string
  followers?: number
  lastInteraction: Date
  interactionType: 'like' | 'reply' | 'quote'
  enrichmentStatus: 'pending' | 'enriching' | 'enriched' | 'failed'
  enrichedData?: LeadEnrichmentData
}

// Table columns:
// 1. Profile (avatar + name + @username)
// 2. Last Post (truncated content)
// 3. Followers (social proof)
// 4. Interaction (how agent engaged)
// 5. Status (enrichment status badge)
// 6. Actions (enrich button + chat button if enriched)
```

### Phase 3: Direct Chat Integration

#### 1. Extend DirectClient

The existing DirectClient can handle lead conversations with minimal changes:

```typescript
// Add lead character support to DirectClient constructor
constructor(agentData: FullAgent | EnrichedLead, runtime: SigmaRuntime)

// Modify character retrieval to support lead characters
private async getCharacterData(): Promise<Character> {
  // Support both full agent characters and lightweight lead characters
}
```

#### 2. Lead Chat Interface

```typescript
// New endpoint for starting lead chat
app.post("/direct/start-lead/:leadId", async (req, res) => {
  // Similar to agent chat but with lead context
  // Use lead's enriched character data
  // Provide lead-specific conversation context
})
```

### Phase 4: Advanced Features

#### 1. Lead Analytics
- Lead source attribution (which posts generated most leads)
- Conversion funnel (lead → enriched → contacted → converted)
- Engagement scoring based on follower count, interaction frequency
- ROI tracking for lead generation efforts

#### 2. Automated Lead Qualification
- AI-powered lead scoring based on profile analysis
- Company vs individual detection (already partially implemented)
- Interest matching with agent's target market
- Engagement likelihood prediction

#### 3. Nurturing Workflows
- Automated conversation starters based on lead's interests
- Follow-up reminders and sequences
- CRM integration for lead handoff

## Technical Considerations

### Data Architecture

#### Lead Identification Strategy
```typescript
// Extract unique users from agent actions
const extractLeadsFromActions = async (agentId: string): Promise<Lead[]> => {
  // Query actions table for like/reply/quote actions
  // Extract unique targetUserId values
  // Combine with user profile data from Tweet objects
  // Filter out duplicates and known conversions
  // Return deduplicated lead list
}
```

#### Memory System Integration
The existing memory system is perfect for leads:
- `targetUserId` serves as lead identifier
- `tags` can include lead qualification status
- `embedding` enables semantic lead search
- Rich interaction context stored in `content`

### Performance Considerations

#### Batch Processing
- Process lead enrichment in batches to avoid API rate limits
- Queue system for handling multiple enrichment requests
- Progress tracking similar to agent creation system

#### Data Deduplication
- Use `targetUserId` as primary deduplication key
- Handle username changes via Twitter API user lookups
- Merge duplicate leads from different time periods

### Integration Points

#### Twitter Scraping
Reuse existing infrastructure:
- `TwitterScrapingFetchClient` for profile data
- `CreationClient` patterns for character generation
- Progress tracking system for enrichment status

#### Character System
- Create lightweight "lead characters" (subset of full agent characters)
- Focus on conversation starters, interests, and engagement patterns
- Store as separate character type or flag in existing character table

## Questions for Clarification

1. **Agent Type Enum**: Should we add a new agent type enum for enriched leads, or handle them as a special case of existing agents?

2. **Character Scope**: How detailed should lead characters be? Full personality profiles or just conversation context?

3. **Enrichment Triggers**: Should enrichment be:
   - Manual (user clicks enrich button)
   - Automatic (enrich all new leads above certain thresholds)
   - Batch (enrich leads in groups)

4. **Direct Chat Access**: Should lead chat be:
   - Available immediately after enrichment
   - Require additional setup/approval
   - Limited to certain user plan levels

5. **Lead Scoring**: What criteria should determine lead quality/priority?
   - Follower count thresholds
   - Engagement rates
   - Content relevance to agent's industry
   - Company vs individual classification

6. **Data Retention**: How long should we keep:
   - Unenriched lead data
   - Enriched profiles of non-converted leads
   - Chat history with leads

## Next Steps

1. **Review this analysis** and confirm the approach aligns with your vision
2. **Answer the clarification questions** to finalize implementation details
3. **Prioritize phases** - which features are most critical for initial release
4. **Begin implementation** starting with backend database schema and enrichment service

The architecture is well-positioned for this enhancement, and the implementation should integrate seamlessly with existing patterns and infrastructure.