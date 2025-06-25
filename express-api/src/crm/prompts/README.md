# CRM Prompt System

This directory contains the modular prompt system for analyzing meeting transcripts with Claude AI.

## Overview

The prompt system allows for hot-swapping different prompts based on meeting characteristics, enabling more accurate and context-aware analysis.

## Structure

- `base-prompt.ts` - Base class and interfaces for all prompts
- `general-prompt.ts` - Default prompt for general meeting analysis
- `demo-prompt.ts` - Specialized prompt for demo meetings
- `prompt-factory.ts` - Factory for selecting appropriate prompts
- `index.ts` - Barrel export for clean imports

## Adding New Prompt Types

To add a new specialized prompt:

1. **Create a new prompt file** (e.g., `discovery-prompt.ts`):

```typescript
import { BasePrompt, FirefliesData } from "./base-prompt";

export class DiscoveryPrompt extends BasePrompt {
  buildPrompt(data: FirefliesData): string {
    // Your specialized prompt logic here
    const emails = this.extractEmailsFromFirefliesData(data);

    return `Your specialized prompt for discovery calls...
    
    ${this.getResponseFormat()}`;
  }
}
```

2. **Update the prompt factory** in `prompt-factory.ts`:

```typescript
import { DiscoveryPrompt } from "./discovery-prompt";

// In the getPrompt method:
if (title.includes("discovery")) {
  console.log("🔍 Detected Discovery meeting from title");
  return new DiscoveryPrompt();
}
```

3. **Export from index** in `index.ts`:

```typescript
export { DiscoveryPrompt } from "./discovery-prompt";
```

## Meeting Detection

The system can detect meeting types through:

1. **Title keywords** - e.g., "demo", "discovery", "interview"
2. **Participant domains** - e.g., internal vs external emails
3. **Meeting metadata** - duration, participants count, etc.

## Available Prompts

### General Prompt

- Used for meetings without specific type indicators
- Comprehensive analysis of all possible meeting stages
- Flexible classification

### Demo Prompt

- Triggered when "demo" appears in the title
- Focuses on demo success indicators
- Streamlined next-stage options relevant to demos

## Meeting Flow Stages

Current supported stages:

- **Demo** - Product demonstrations
- **Discovery** - Needs assessment
- **Networking** - Relationship building
- **Quick Chat** - Brief check-ins
- **Hiring** - Recruitment processes
- **Customer** - Post-sale meetings
- **Future** - Interested but not ready
- **Internal** - Company meetings (routed to Slack)
- **Lost/Do Not Contact** - No opportunity
- **Catch All** - Ambiguous meetings

## Internal Meeting Handling

Internal meetings are detected by:

- All participants from internal domains (@heysquib.com, @squiblabs.ai)
- Title keywords like "internal", "standup"

These are automatically routed to Slack instead of HubSpot.
