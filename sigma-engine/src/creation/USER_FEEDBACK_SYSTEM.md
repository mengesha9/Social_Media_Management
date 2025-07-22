# User Feedback System for AI Agent Creation

This document describes the user feedback system implemented for AI agent creation in the Sigma Engine.

## Overview

The feedback system allows users to review and provide feedback on AI-generated posts during the agent creation process. The system learns from this feedback to improve the agent's character file and generate better content.

## Components

### 1. CreationPostGenerationService
- Generates initial posts (12 for Twitter, 3 for LinkedIn) after character creation
- Integrates with the memory system to track generated posts
- Saves posts to `postFeedbackDisplayTable` for user review

### 2. CharacterFeedbackService
- Analyzes user feedback on posts (approved/rejected with reasons)
- Identifies patterns and themes in feedback
- Generates specific improvement instructions for the character file

### 3. CharacterEvolutionEngine
- Applies improvement instructions to the character file
- Supports add/remove/modify/replace actions on all character properties
- Validates the evolved character file
- Saves changes to the database

### 4. FeedbackValidationService
- Validates evolved character against previous feedback
- Ensures new changes don't violate past user preferences
- Generates test posts to check compliance
- Applies corrections if validation fails

## Workflow

1. **Initial Generation**: When a character is created, 12 posts (Twitter) or 3 posts (LinkedIn) are automatically generated
2. **User Review**: Posts are displayed to the user for approval/rejection with feedback
3. **Feedback Processing**: The `/creation/post-feedback` endpoint processes the feedback
4. **Character Evolution**: The character file is updated based on feedback analysis
5. **Validation**: Changes are validated against all previous feedback
6. **New Generation**: New posts are generated with the improved character
7. **Iteration**: Process can repeat up to 3 times per agent

## API Endpoint

### POST `/creation/post-feedback`
```json
{
  "feedbackData": [
    {
      "rowId": "uuid",
      "approved": false,
      "feedback": "Too formal for casual audience"
    }
  ]
}
```

## Memory Integration

The system uses the Sigma Engine's memory system throughout:
- Stores generated posts as memories with metadata
- Processes feedback through the temporal learning service
- Enables pattern recognition across feedback iterations
- Supports character evolution based on consistent patterns

## Key Features

- **Iterative Improvement**: Up to 3 refinement cycles per agent
- **Pattern Recognition**: Identifies recurring themes in feedback
- **Validation**: Ensures improvements don't contradict previous feedback
- **Memory-Based Learning**: Uses the full memory system for context and learning
- **Platform-Specific**: Different post counts for Twitter vs LinkedIn

## Database Tables

- `postFeedbackDisplayTable`: Stores posts for user review
- `onboardingTable`: Tracks refinement count and status
- `charactersTable`: Stores the evolving character file