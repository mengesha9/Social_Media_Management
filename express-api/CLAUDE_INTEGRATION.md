# Claude Integration for Fireflies Meeting Processing

This integration uses Claude Sonnet 4 to analyze Fireflies meeting data and extract structured insights about participants and meeting flow stages.

## Features

### 1️⃣ Participant Identification

- Extracts first and last names of all meeting participants
- Matches names to provided emails when possible
- Falls back to email prefix for name extraction when transcript analysis isn't sufficient

### 2️⃣ Meeting Flow Classification

Classifies meetings into predefined stages:

**Primary Stages:**

- **Hiring**: Job interviews, recruitment discussions, candidate evaluation
- **Investors**: Pitch meetings, funding discussions, investor relations
- **Demo**: Product demonstrations, feature showcases, walkthroughs
- **Discovery**: Exploratory calls, needs assessment, requirement gathering
- **Networking**: Relationship building, introductions, general connections
- **Post Conversion**: Every call after a conversion is a post conversion call
- **Quick Chat**: Brief informal discussions, status updates
- **Catch All**: General meetings that don't fit other categories
- **Ignore**: Administrative, internal, or irrelevant meetings

**Stage Pathways (Next Possible Stages):**

- Demo → Next Call to N calls, Not Interested
- Discovery → Quick Chat, Networking, Demo, Convert
- Networking → Demo, Quick Chat, Discovery, Not Interested
- Curation → Support, Curation Step 1, Curation Step 2, Onboarding
- Quick Chat → Demo, Discovery, Networking, Not Interested
- Post Conversion → Support, Digital Twin
- Catch All → (any stage as fallback)

## Setup

### Environment Variables

Add to your `.env` file:

```bash
ANTHROPIC_API_KEY=your_claude_api_key_here
```

### Dependencies

Claude SDK is already included in package.json:

```json
"@anthropic-ai/sdk": "^0.54.0"
```

## Usage

### API Integration

The Claude analysis is automatically integrated into the existing CRM workflow:

```typescript
POST / crm / process - meeting;
```

When processing Fireflies webhook data, Claude analysis runs alongside HubSpot processing and logs results.

### Testing

Test the Claude integration:

```bash
# Test full integration
npm run test:claude full

# Test different meeting scenarios
npm run test:claude scenarios

# Direct execution
tsx src/crm/test-claude.ts full
tsx src/crm/test-claude.ts scenarios
```

## Output Format

Claude returns structured JSON with:

```json
{
  "participants": [
    {
      "email": "user@domain.com",
      "first_name": "FirstName",
      "last_name": "LastName"
    }
  ],
  "flow_stage": "Demo",
  "next_possible_stages": ["Next Call to N calls", "Not Interested"]
}
```

## Integration Flow

1. **Fireflies webhook** → `POST /crm/process-meeting`
2. **Claude analysis** → Participant identification + Flow classification
3. **Console logging** → Structured output displayed
4. **HubSpot processing** → Continues existing workflow
5. **Response** → Includes both Claude and HubSpot results

## Files Structure

```
express-api/src/crm/
├── claude/
│   └── claude-service.ts     # Main Claude integration service
├── crm-router.ts            # Updated with Claude integration
├── test-claude.ts           # Test suite for Claude features
└── hubspot/
    └── hubspot-service.ts   # Existing HubSpot integration
```

## Current Status

✅ **Implemented:**

- Claude service with participant identification
- Meeting flow stage classification
- Integration into existing CRM router
- Console logging of results
- Test suite with multiple scenarios

🚧 **Next Steps:**

- The Claude output is currently logged to console
- Integration with database storage could be added
- Additional flow stages can be configured
- Participant matching algorithm can be refined

## Example Output

```bash
=== CLAUDE ANALYSIS RESULTS ===
{
  "participants": [
    {
      "email": "chuharry8@gmail.com",
      "first_name": "Harry",
      "last_name": "Chu"
    },
    {
      "email": "jack@heysquib.com",
      "first_name": "Jack",
      "last_name": "Haymart"
    }
  ],
  "flow_stage": "Demo",
  "next_possible_stages": ["Next Call to N calls", "Not Interested"]
}
=== END CLAUDE ANALYSIS ===
```
