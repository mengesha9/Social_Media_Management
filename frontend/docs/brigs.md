# Brigs (MBTI) Feature Documentation

## Overview
The Brigs feature generates and displays MBTI (Myers-Briggs Type Indicator) personality assessments for AI agents using Claude AI analysis.

## Database Schema

### `brigs` Table
- **id**: UUID primary key
- **agent_id**: UUID foreign key to `eliza.agents` table
- **created_at**: Timestamp of assessment
- **result**: 4-letter MBTI type (e.g., "ENFP")
- **extroversion**: Score 0-100
- **introversion**: Score 0-100
- **sensing**: Score 0-100
- **intuition**: Score 0-100
- **thinking**: Score 0-100
- **feeling**: Score 0-100
- **judging**: Score 0-100
- **perceiving**: Score 0-100
- **responses**: JSONB field storing metadata

### Relations
- `brigs` belongs to `elizaAgentTable` (many-to-one)
- `elizaAgentTable` has many `brigs` (one-to-many)

## API Endpoints

### 1. Generate MBTI Assessment
- **URL**: `${GO_API_URL}/delta/generate-mbti`
- **Method**: POST
- **Body**: `{ userId: string, characterId: string }`
- **Response**: `{ data: MBTIResult | null, error: string | null }`

### 2. Get Agent's MBTI Results
- **URL**: `/api/agent/[agent_id]/brigs`
- **Method**: GET
- **Response**: `{ data: BrigsData[], error: string | null }`

## Data Flow

### MBTI Generation Flow
1. **Frontend Trigger**: User clicks "Generate MBTI Assessment" button
2. **Frontend Mutation**: `generateMBTI(agentId)` called
3. **User Authorization**: Verify user owns the agent
4. **Express API Call**: POST to `/delta/generate-mbti`
5. **Express Router**: Validates request and calls service
6. **MBTI Service**: 
   - Fetches agent data from database
   - Prepares agent context for Claude
   - Calls Anthropic Claude API
   - Parses MBTI scores from response
   - Calculates 4-letter MBTI type
   - Stores result in `brigs` table
7. **Response Chain**: Success/error propagated back to frontend
8. **UI Update**: Component refreshes to show new assessment

### MBTI Display Flow
1. **Component Mount**: `AgentBrigs` component loads
2. **Data Fetch**: `getBrigs(agentId)` called
3. **Next.js API Route**: `/api/agent/[agent_id]/brigs`
4. **Database Query**: Fetch all MBTI results for agent
5. **Data Processing**: Get most recent result
6. **Radar Chart**: Transform scores for visualization
7. **UI Render**: Display chart and metadata

## Files Structure

### Frontend Files
- `features/NEW_analytics/body/brigs/brigs.tsx` - Main component
- `features/NEW_analytics/body/analytics-tab-selector.tsx` - Tab integration
- `fetches/agent/getBrigs.ts` - Data fetching
- `mutations/agent/generateMBTI.ts` - MBTI generation
- `app/api/agent/[agent_id]/brigs/route.ts` - Next.js API route

### Backend Files
- `express-api/src/character/character-router.ts` - Express router
- `express-api/src/character/brigs/generateMBTI.ts` - MBTI service

### Database Files
- `packages/db/src/schema/brigs/brigs-schema.ts` - Table schema
- `packages/db/src/schema/brigs/brigs-relations.ts` - Relations

### Migration Files
- `frontend/supabase/migrations/20250705004411_slim_warbird.sql` - Initial table
- `frontend/supabase/migrations/20250705014301_update_brigs_to_use_agent_id.sql` - Agent migration

## Component Features

### AgentBrigs Component
- **Loading State**: Spinner while fetching data
- **Error State**: Error message display
- **Empty State**: Generate assessment button
- **Data State**: Radar chart with scores
- **Generate Button**: Trigger new assessment
- **Historical Data**: Shows assessment count and dates

### Radar Chart
- 8 dimensions plotted on radar
- Scores scaled 0-100
- Interactive tooltips
- Color-coded visualization

## Authentication & Authorization
- User must be authenticated
- User must own the agent
- Verified at both frontend and backend layers

## External Dependencies
- **Anthropic Claude API**: For MBTI analysis
- **Recharts**: For radar chart visualization
- **Drizzle ORM**: Database operations

## Error Handling
- Database connection errors
- API key validation
- Claude API response parsing
- User authorization failures
- Network request failures

## Data Types
```typescript
type BrigsData = {
  id: string
  agentId: string
  createdAt: Date
  result: string
  extroversion: number | null
  introversion: number | null
  sensing: number | null
  intuition: number | null
  thinking: number | null
  feeling: number | null
  judging: number | null
  perceiving: number | null
  responses: Record<string, string>
}
```

## Migration History
- Originally used `character_id` reference
- Migrated to `agent_id` to work with agent system
- Data migration handled existing records