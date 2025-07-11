# 🧠 Memory System Reference

The Sigma Engine memory system provides AI agents with persistent, searchable memory capabilities that enable learning from interactions, temporal importance adjustment, and user feedback integration.

## Overview

The memory system consists of several interconnected components that work together to store, retrieve, and learn from agent experiences:

- **MemoryAdapter**: Core CRUD operations with vector embeddings
- **TemporalDecayEngine**: Time-based importance adjustment and cleanup
- **EmbeddingService**: Semantic similarity using multilingual embeddings
- **ContextManager**: Hierarchical context organization
- **TemporalLearningService**: Automated memory maintenance and feedback processing

## Core Concepts

### Memory Types

| Type          | Purpose                            | Typical Content                  | Decay Rate |
| ------------- | ---------------------------------- | -------------------------------- | ---------- |
| `message`     | Incoming social media posts/tweets | Tweet text, user interactions    | 7 days     |
| `interaction` | Agent's own actions and decisions  | Replies, likes, posts, decisions | 30 days    |
| `post`        | Generated original content         | AI-generated posts               | 60 days    |
| `knowledge`   | Factual information and learnings  | Facts, patterns, insights        | 90 days    |
| `system`      | System messages and status         | Logs, errors, metadata           | 3 days     |

### Memory Structure

```typescript
interface Memory {
  id: string
  agentId: string
  type: MemoryType
  content: {
    text: string
    metadata?: Record<string, any>
  }
  embedding?: number[] // 1024-dimension vector
  similarity?: number // Computed during search

  // Context scoping
  contextId?: string // Thread, conversation, or topic ID
  contextType?: string // "thread", "conversation", "user_interaction", etc.
  userId?: string // User this memory relates to

  // Temporal and feedback
  importance: number // 0.1 to 5.0, affects retrieval priority
  feedback?: MemoryFeedback // User feedback on memory usefulness
  accessCount: number // How often memory has been retrieved
  lastAccessed?: Date

  // Rich metadata
  metadata?: Record<string, any>
  platformId?: string // Tweet ID, post ID, etc.
  parentId?: string // For threaded conversations

  createdAt: Date
  updatedAt: Date
}
```

### Context Hierarchy

Memories are organized in a hierarchical context system:

```
Platform (twitter/linkedin)
├── User Interactions (user_123_twitter)
├── Topics (topic_ai_ethics_twitter)
├── Threads (thread_456_twitter)
├── Post Chains (post_chain_789_twitter)
└── Events (event_live_session_twitter)
```

## Configuration

Memory system behavior is controlled through `CONFIG.memory`:

```typescript
const CONFIG = {
  memory: {
    // Enable/disable temporal learning
    temporalLearningEnabled: true,

    // Maintenance frequency (6 hours)
    maintenanceInterval: 6 * 60 * 60 * 1000,

    // Type-specific decay rates (days for half-life)
    decay: {
      message: 7, // Timeline tweets
      interaction: 30, // Agent actions
      post: 60, // Generated content
      knowledge: 90, // Facts and insights
      system: 3, // System messages
    },

    // Action-specific decay rates
    actionDecay: {
      like: 3, // Likes decay quickly
      reply: 14, // Replies more valuable
      repost: 7, // Reposts medium value
      quote: 21, // Quotes most valuable
      post: 60, // Original posts very valuable
    },

    // Access boost configuration
    accessBoost: {
      enabled: true,
      baseBoost: 0.1, // Importance boost per access
      maxBoost: 2.0, // Maximum cumulative boost
      decayFactor: 0.95, // Access boost decay over time
    },

    // Feedback impact multipliers
    feedbackMultiplier: {
      base: 0.5, // Base feedback impact
      approval: 1.2, // User approval boost
      rejection: -0.8, // User rejection penalty
      userFeedback: 1.5, // Specific feedback multiplier
    },

    // Cleanup settings
    cleanup: {
      enabled: true,
      deleteThreshold: 0.05, // Delete below this importance
      maxAge: 180, // Max age in days
      batchSize: 100, // Memories to process per batch
    },
  },
}
```

## Core Components

### MemoryAdapter

Central memory management with vector search capabilities.

```typescript
const memoryAdapter = new MemoryAdapter()

// Create memory with automatic embedding generation
const memoryId = await memoryAdapter.createMemory({
  agentId: "agent-123",
  type: "interaction",
  content: {
    text: "Replied to tweet about AI ethics",
    metadata: {
      platform: "twitter",
      actionType: "reply",
      originalTweetId: "tweet-456",
    },
  },
  context: {
    platform: "twitter",
    id: "thread_789",
    type: "thread",
    metadata: { topic: "ai_ethics" },
  },
  importance: 1.2,
  generateEmbedding: true,
})

// Semantic search with filtering
const results = await memoryAdapter.searchMemories({
  agentId: "agent-123",
  query: "artificial intelligence ethics discussion",
  type: "interaction",
  orderBy: "relevance",
  limit: 10,
  minImportance: 0.5,
})

// Update memory with feedback
await memoryAdapter.updateMemory(memoryId, "agent-123", {
  feedback: {
    score: 0.8,
    type: "helpful",
    reason: "Led to meaningful engagement",
    userId: "user-456",
    timestamp: new Date(),
  },
})
```

### TemporalLearningService

Automated memory maintenance and feedback processing.

```typescript
const temporalService = new TemporalLearningService()

// Start automatic maintenance (runs every 6 hours)
temporalService.start()

// Process user feedback
await temporalService.processFeedback(memoryId, agentId, {
  type: "approval", // "approval" | "rejection" | "user_feedback"
  feedbackText: "Great response, very helpful",
  userId: "user-123",
})

// Manual maintenance for specific agent
await temporalService.runAgentMaintenance("agent-123")

// Get service status
const status = temporalService.getStatus()
console.log(`Running: ${status.isRunning}`)
```

### EmbeddingService

Vector embedding generation for semantic search.

```typescript
const embeddingService = new EmbeddingService()

// Generate embedding with context
const response = await embeddingService.generateMemoryEmbedding(
  "Discussion about AI safety measures",
  {
    type: "interaction",
    platform: "twitter",
    userContext: "technical discussion",
  },
)

// Calculate similarity between embeddings
const similarity = EmbeddingService.cosineSimilarity(embedding1, embedding2)

// Find most similar from candidates
const matches = EmbeddingService.findMostSimilar(queryEmbedding, candidateEmbeddings)
```

### ContextManager

Hierarchical context organization and management.

```typescript
// Create different context types
const threadContext = ContextManager.createTwitterThreadContext("thread-123", {
  topic: "ai_development",
  participants: ["user1", "user2"],
})

const userContext = ContextManager.createUserInteractionContext("user-456", "linkedin", {
  relationship: "follower",
  engagement_level: "high",
})

const topicContext = ContextManager.createTopicContext("machine_learning", "twitter", {
  expertise_level: "advanced",
  trend_score: 0.8,
})

// Get context hierarchy for better retrieval
const hierarchy = ContextManager.getContextHierarchy(threadContext)
// Returns: ["thread-123", "user_456_twitter", "platform_twitter"]

// Merge overlapping contexts
const merged = ContextManager.mergeContexts([threadContext, userContext])

// Check context similarity
const similarity = ContextManager.getContextSimilarity(context1, context2)
```

## Action-Memory Integration

### Automatic Action Storage

When agents make decisions (like, reply, repost), they automatically store:

1. **Decision Memory**: The reasoning and score for the action
2. **Execution Memory**: The actual performed action and its outcome
3. **Feedback Integration**: User approval/rejection affects memory importance

```typescript
// Automatically stored when TwitterInteractionClient queues an action
const actionMemory = {
  type: "interaction",
  content: {
    text: "Decided to reply to tweet about AI safety",
    metadata: {
      actionType: "reply",
      score: 8.5,
      reasoning: "Relevant to agent expertise and high engagement potential",
      originalTweet: {
        /* tweet data */
      },
      executed: false, // Updated when action executes
    },
  },
  importance: 0.85, // score/10
  context: {
    platform: "twitter",
    type: "user_interaction",
    id: "action_decision_reply_tweet123",
  },
}
```

### Feedback Processing

User feedback automatically updates memory importance:

```typescript
// Approval increases importance
POST /actions/approve/action-123
// → Memory importance += CONFIG.actionFeedback.approvalBoost (0.3)

// Rejection decreases importance
POST /actions/reject/action-123
Content-Type: application/json
{
  "feedback": "Response was too aggressive for the context"
}
// → Memory importance += CONFIG.actionFeedback.rejectionPenalty (-0.4)
// → Feedback sentiment analysis applied
```

## Temporal Learning

### Automatic Decay

Memories automatically lose importance over time based on their type:

```javascript
// Exponential decay formula
decayedImportance = originalImportance * Math.exp(-ln(2) * ageInDays / halfLife)

// Example: Like action after 6 days (halfLife = 3 days)
decayedImportance = 1.0 * Math.exp(-ln(2) * 6 / 3) = 0.25
```

### Access Reinforcement

Frequently accessed memories gain importance:

```javascript
// Access boost calculation
accessBoost = Math.min(accessCount * 0.1, 2.0)
finalImportance = decayedImportance + accessBoost
```

### Feedback Learning

User feedback creates learning patterns:

- **Positive feedback** (`score > 0`): Increases importance, marks as "helpful"
- **Negative feedback** (`score < 0`): Decreases importance, marks as "irrelevant"
- **Specific feedback text**: Analyzed for sentiment and specific improvements

## Usage Patterns

### Content Generation

```typescript
// Get relevant context for post generation
const contextMemories = await memoryAdapter.searchMemories({
  agentId: "agent-123",
  query: "recent AI developments machine learning",
  type: "knowledge",
  orderBy: "relevance",
  limit: 5,
  minImportance: 0.7,
})

// Use memories to inform content generation
const prompt = buildPrompt(character, contextMemories)
const generatedContent = await callLLM(prompt)

// Store generated content as memory
await memoryAdapter.createMemory({
  agentId: "agent-123",
  type: "post",
  content: { text: generatedContent },
  context: topicContext,
  importance: 1.0,
  metadata: {
    sourceMemories: contextMemories.map((m) => m.id),
    generationStrategy: "knowledge_informed",
  },
})
```

### Action Decision Making

```typescript
// Get relevant context for interaction decision
const relevantMemories = await memoryAdapter.searchMemories({
  agentId: "agent-123",
  query: `@${tweet.username} ${tweet.text}`,
  orderBy: "relevance",
  limit: 5,
})

// Use context to inform LLM action scoring
const actionScores = await scoreActionsForTweet(tweet, character, relevantMemories)

// Store action decision as memory (done automatically by TwitterInteractionClient)
```

### Learning from Feedback

```typescript
// Process user feedback on agent behavior
await temporalService.processFeedback(memoryId, agentId, {
  type: "user_feedback",
  feedbackText: "Great response but too formal for this context",
  score: 0.3, // Partially positive
  userId: "user-123",
})

// Automatic sentiment analysis adjusts memory importance:
// "great" = positive signal → +0.1 importance
// "too formal" = negative signal → -0.2 importance
// Net effect: -0.1 importance adjustment
```

## Best Practices

### Memory Creation

1. **Use appropriate types**: Match memory type to content purpose
2. **Provide rich context**: Include platform, user, and topic information
3. **Set reasonable importance**: Use 0.1-2.0 for most memories, 2.0+ for critical information
4. **Include metadata**: Store actionable information for future reference

### Search Optimization

1. **Use semantic search**: Leverage embeddings for meaning-based retrieval
2. **Filter by importance**: Set `minImportance` to avoid low-quality results
3. **Scope by context**: Use `contextId` and `contextType` for focused searches
4. **Order appropriately**: Use "relevance" for semantic search, "recency" for temporal queries

### Feedback Integration

1. **Process all user feedback**: Both positive and negative feedback improve learning
2. **Provide context**: Include specific reasons in feedback text
3. **Monitor patterns**: Use feedback analytics to identify system improvements
4. **Balance automation**: Use approval/rejection for critical actions, auto-execution for routine ones

### Performance Considerations

1. **Limit search results**: Use appropriate `limit` values (typically 5-20)
2. **Clean up regularly**: Enable automatic cleanup to remove low-importance memories
3. **Monitor embedding usage**: Vector operations can be expensive at scale
4. **Batch operations**: Use batch processing for maintenance tasks

## Troubleshooting

### Common Issues

**Memory not found in search results:**

- Check if importance has decayed below search threshold
- Verify embedding generation succeeded
- Ensure correct agentId in search parameters

**Slow search performance:**

- Reduce search limit
- Add more specific filters (type, context, date range)
- Check if database vector indexes are optimized

**Feedback not affecting behavior:**

- Verify TemporalLearningService is running
- Check feedback processing logs
- Ensure memory ID is correctly linked to actions

**Memory system consuming too much storage:**

- Lower cleanup threshold in config
- Reduce maximum memory age
- Increase maintenance frequency

### Debugging

```typescript
// Check memory system status
const status = temporalService.getStatus()
console.log("Temporal learning enabled:", status.isRunning)

// Analyze memory distribution
const insights = await memoryAdapter.getMemoryInsights(agentId)
console.log("Total memories:", insights.metrics.totalMemories)
console.log("Average importance:", insights.metrics.avgImportance)

// Review recent memories
const recent = await memoryAdapter.searchMemories({
  agentId,
  orderBy: "recency",
  limit: 10,
})
recent.memories.forEach((m) => {
  console.log(`${m.type}: ${m.importance} - ${m.content.text.slice(0, 50)}`)
})
```

## API Reference

### Memory Search Options

```typescript
interface MemorySearchOptions {
  agentId: string // Required: Agent to search for
  type?: MemoryType // Filter by memory type
  query?: string // Semantic search query
  embedding?: number[] // Pre-computed query embedding
  contextId?: string // Filter by context ID
  contextType?: string // Filter by context type
  userId?: string // Filter by user ID

  // Temporal filters
  createdAfter?: Date // Only memories after this date
  createdBefore?: Date // Only memories before this date
  lastAccessedAfter?: Date // Recently accessed memories

  // Importance filters
  minImportance?: number // Minimum importance threshold
  maxImportance?: number // Maximum importance threshold

  // Feedback filters
  feedbackType?: "helpful" | "irrelevant" | "excellent" | "inaccurate" | "outdated"
  minFeedbackScore?: number // Minimum feedback score

  // Result options
  limit?: number // Max results (default: 50)
  offset?: number // Pagination offset
  includeEmbeddings?: boolean // Include vector data
  orderBy?: "relevance" | "recency" | "importance" | "access_count"
}
```

### Feedback Types

```typescript
interface MemoryFeedback {
  score?: number // -1 to 1 sentiment score
  type: "helpful" | "irrelevant" | "excellent" | "inaccurate" | "outdated"
  reason?: string // Human-readable explanation
  userId?: string // User who provided feedback
  timestamp?: Date // When feedback was given
}
```

### Action Feedback API

```bash
# Approve pending action (adds positive feedback to memory)
POST /actions/approve/:actionId
X-USER-ID: user-123

# Reject pending action with optional feedback
POST /actions/reject/:actionId
Content-Type: application/json
X-USER-ID: user-123
{
  "feedback": "Response tone was inappropriate for professional context"
}
```

## Future Enhancements

The memory system is designed to be extensible. Planned improvements include:

1. **Cross-Agent Learning**: Share successful patterns between agents
2. **Advanced Analytics**: Detailed performance metrics and insights
3. **Personalized Decay**: User-specific temporal decay patterns
4. **Semantic Clustering**: Automatic topic discovery and organization
5. **Real-time Feedback**: Live engagement tracking and importance adjustment

---

This memory system enables AI agents to learn from experience, adapt to user preferences, and improve performance over time through sophisticated temporal and feedback-based learning mechanisms.
