# Platform-Agnostic Training System

This directory contains the platform-agnostic training system that supports both Twitter and LinkedIn content training.

## Usage

### Basic Usage

```typescript
import { createTrainingClient, TrainingLoopInput } from './train'

// Create a training client for Twitter
const twitterClient = createTrainingClient('twitter')

// Create a training client for LinkedIn
const linkedinClient = createTrainingClient('linkedin')

// Example training input
const input: TrainingLoopInput = {
  characterId: 'character-uuid',
  userId: 'user-uuid',
  agentId: 'agent-uuid',
  platformContent: {
    username: 'johndoe',
    displayName: 'John Doe',
    bio: 'Software engineer and tech enthusiast',
    selectedContent: [
      'Just shipped a new feature...',
      'Loving the new React updates...',
      // ... more content
    ],
    platform: 'twitter' // or 'linkedin'
  }
}

// Run training
const result = await twitterClient.runTrainingLoop(input)

if (result.success) {
  console.log(`Training completed with ${result.iterations.length} iterations`)
  console.log(`Created ${result.memoriesCreated} memories`)
} else {
  console.error(`Training failed: ${result.error}`)
}
```

### Platform-Specific Features

#### Twitter Training
- Focuses on concise, conversational content
- Emphasizes personality and casual tone
- Optimized for shorter content length
- Considers Twitter-specific engagement patterns

#### LinkedIn Training
- Emphasizes professional tone and industry expertise
- Supports longer-form content generation
- Focuses on professional networking language
- Considers LinkedIn-specific formatting and engagement

### Backward Compatibility

The system maintains backward compatibility with the original Twitter-only API:

```typescript
import { runTwitterTrainingLoop } from './train'

// Legacy format still works
const legacyResult = await runTwitterTrainingLoop({
  characterId: 'character-uuid',
  userId: 'user-uuid',
  agentId: 'agent-uuid',
  realTweets: {
    username: 'johndoe',
    twitterName: 'John Doe',
    bio: 'Software engineer and tech enthusiast',
    selectedTweets: ['tweet1', 'tweet2']
  }
})
```

### Training Process

The training loop follows these steps:

1. **Content Generation**: Generate 10 pieces of content using the current character
2. **Content Classification**: Mix real and generated content, then classify to test accuracy
3. **Character Improvement**: If accuracy is too high, generate improvements to make content more authentic
4. **Memory Creation**: Store successful patterns and improvements in the agent's memory
5. **Iteration**: Repeat until target accuracy is reached or maximum iterations

### Key Components

- **`PlatformTrainingClient`**: Abstract base class for all platform implementations
- **`TwitterTrainingClient`**: Twitter-specific implementation
- **`LinkedInTrainingClient`**: LinkedIn-specific implementation
- **`createTrainingClient()`**: Factory function for creating platform-specific clients

### Configuration

The training system is configured through several constants:

- `MAX_ITERATIONS`: Maximum number of training iterations (default: 5)
- `TARGET_ACCURACY`: Target classification accuracy (default: 0.6)
- Minimum content required for training: 5 pieces

### Memory Integration

The system integrates with the Sigma Engine memory system to:

- Store successful content examples
- Save learned patterns and styles
- Track character improvements over time
- Enable continuous learning and adaptation

### Error Handling

The system includes comprehensive error handling for:

- Insufficient training data
- Character not found
- LLM API failures
- Database connection issues
- Invalid input validation

### Extending for New Platforms

To add support for a new platform:

1. Create a new class extending `PlatformTrainingClient`
2. Implement the required abstract methods
3. Add platform-specific prompts and quality criteria
4. Update the factory function to include the new platform
5. Update the platform enum in the schema
