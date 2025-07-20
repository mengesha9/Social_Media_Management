# 🧠 Advanced Memory System Reference

The Sigma Engine memory system provides AI agents with sophisticated, learning-capable memory that enables pattern recognition, character evolution, and intelligent content generation through persistent storage, semantic search, temporal learning, and feedback-driven adaptation.

## Overview

The memory system consists of several interconnected components that work together to store, retrieve, learn from, and adapt based on agent experiences:

- **MemoryAdapter**: Core CRUD operations with vector embeddings and semantic search
- **TemporalLearningService**: Main orchestration service for learning and feedback processing
- **MemoryClusteringService**: Pattern detection and rule generation from feedback
- **CharacterEvolutionService**: Character adaptation based on consistent feedback patterns
- **ContextWeightingService**: Advanced context-aware memory retrieval and scoring
- **EmbeddingService**: Semantic similarity using multilingual embeddings
- **ContextManager**: Hierarchical context organization and scoping
- **TemporalDecayEngine**: Time-based importance adjustment and cleanup
- **FeedbackLearningEngine**: User feedback processing and pattern analysis

## Core Concepts

### Memory Types and Decay Rates

| Type          | Purpose                            | Typical Content                  | Half-Life (Days) |
| ------------- | ---------------------------------- | -------------------------------- | ---------------- |
| `message`     | Incoming social media posts/tweets | Tweet text, user interactions    | 7                |
| `interaction` | Agent's own actions and decisions  | Replies, likes, posts, decisions | 30               |
| `post`        | Generated original content         | AI-generated posts               | 60               |
| `knowledge`   | Factual information and learnings  | Facts, patterns, insights        | 90               |
| `system`      | System messages and status         | Logs, errors, metadata           | 3                |

### Action-Specific Decay Rates

| Action Type | Half-Life (Days) | Reasoning                      |
| ----------- | ---------------- | ------------------------------ |
| `like`      | 3                | Low-effort actions decay fast  |
| `reply`     | 14               | Conversations are valuable     |
| `repost`    | 7                | Medium engagement value        |
| `quote`     | 21               | High-value content creation    |
| `post`      | 60               | Original content most valuable |

### Enhanced Memory Structure

```typescript
interface Memory {
  id: string
  agentId: string
  type: MemoryType
  content: MemoryContent
  embedding?: number[] // 1024-dimension vector
  similarity?: number // Computed during search

  // Platform and context
  platformId?: string // Tweet ID, post ID, etc.
  parentId?: string // For threaded conversations
  contextId?: string // Thread, conversation, or topic ID
  contextType?: string // "thread", "conversation", "user_interaction", etc.
  userId?: string // User this memory relates to

  // Temporal and feedback
  importance: number // 0.1 to 5.0, affects retrieval priority
  feedback?: MemoryFeedback // User feedback on memory usefulness
  accessCount: number // How often memory has been retrieved
  lastAccessed?: Date

  // NEW: Clustering and pattern recognition
  clusterId?: string // ID of the cluster this memory belongs to
  clusterMetadata?: {
    actionSignature?: string // Embedding-based signature for clustering
    contextFeatures?: Record<string, any> // Features used for clustering
    patternTags?: string[] // Tags for pattern matching
  }

  // NEW: Context weighting metadata
  contextWeight?: {
    recencyWeight: number // How recent this memory is
    relevanceWeight: number // How relevant to current context
    feedbackWeight: number // Weight based on feedback history
    engagementWeight: number // Weight based on user engagement
    finalWeight: number // Combined weight score
  }

  // Rich metadata
  metadata?: Record<string, any>
  createdAt: Date
  updatedAt: Date
}
```

### Context Hierarchy

Memories are organized in a hierarchical context system that enables intelligent scoping:

```
Platform (twitter/linkedin)
├── User Interactions (user_123_twitter)
├── Topics (topic_ai_ethics_twitter)
├── Threads (thread_456_twitter)
├── Post Chains (post_chain_789_twitter)
└── Events (event_live_session_twitter)
```

## Configuration

The memory system behavior is controlled through `CONFIG.memory`:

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

  // Action feedback impact settings
  actionFeedback: {
    approvalBoost: 0.3, // Adds to importance when approved
    rejectionPenalty: -0.4, // Subtracts when rejected
    feedbackImpact: {
      positive: 0.5, // "good job", "perfect", etc.
      negative: -0.6, // "bad choice", "inappropriate", etc.
      neutral: 0.1, // "okay", "fine", etc.
      irrelevant: -0.8, // Content not relevant to context
      inappropriate: -1.0, // Content inappropriate for audience
      excellent: 0.8, // Exceptional content
      helpful: 0.4, // Content was helpful/valuable
    },
  },
}
```

## Core Components

### TemporalLearningService - Main Orchestrator

The primary service that coordinates all memory learning capabilities.

```typescript
const temporalService = new TemporalLearningService()

// Start automatic maintenance and learning
temporalService.start()

// Get context-aware memories for content generation
const contextMemories = await temporalService.getContextAwareMemories(
  agentId,
  {
    platform: "twitter",
    actionType: "post",
    topic: "artificial intelligence",
    adjective: "informative",
    query: "recent AI developments",
  },
  {
    limit: 15,
    includeRules: true,
    includeStructuredContext: true,
  },
)

// Process user feedback with advanced sentiment analysis
await temporalService.processFeedback(memoryId, agentId, {
  type: "user_feedback",
  feedbackText: "Great post but too technical for general audience",
  score: 0.3,
  userId: "user-123",
  characterId: "char-456",
})

// Get comprehensive insights
const insights = await temporalService.getEnhancedMemoryInsights(agentId)
```

### MemoryAdapter - Core Storage and Retrieval

Central memory management with advanced semantic search capabilities.

```typescript
const memoryAdapter = new MemoryAdapter()

// Create memory with automatic embedding generation
const memoryId = await memoryAdapter.createMemory({
  agentId: "agent-123",
  type: "interaction",
  content: {
    text: "Replied to tweet about AI ethics with thoughtful perspective",
    metadata: {
      platform: "twitter",
      actionType: "reply",
      originalTweetId: "tweet-456",
      thought: "This user seems interested in ethical AI, engaging professionally",
      selectedTopic: "AI ethics",
      selectedAdjective: "thoughtful",
    },
  },
  context: {
    platform: "twitter",
    id: "thread_789",
    type: "thread",
    metadata: { topic: "ai_ethics", participants: ["user1", "user2"] },
  },
  importance: 1.2,
  generateEmbedding: true,
})

// Advanced semantic search with multiple filters
const results = await memoryAdapter.searchMemories({
  agentId: "agent-123",
  query: "artificial intelligence ethics discussion thoughtful response",
  type: "interaction",
  contextType: "thread",
  minImportance: 0.7,
  feedbackType: "helpful",
  createdAfter: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
  orderBy: "relevance",
  limit: 10,
})
```

### MemoryClusteringService - Pattern Detection

Automatically discovers patterns in feedback and generates actionable rules.

```typescript
const clusteringService = new MemoryClusteringService(memoryAdapter)

// Get applicable rules for new content
const applicableRules = await clusteringService.getApplicableRules(agentId, {
  platform: "twitter",
  actionType: "post",
  topic: "machine learning",
  content: "Exploring the latest developments in neural networks...",
})

// Get clustering insights
const insights = await clusteringService.getClusterInsights(agentId)
console.log(`Found ${insights.totalClusters} behavior clusters`)
console.log(`${insights.mostEffectiveRules.length} effective rules generated`)
console.log(`Feedback consistency: ${insights.consistencyScore}`)
```

### CharacterEvolutionService - Adaptive Personality

Evolves character based on consistent feedback patterns.

```typescript
const evolutionService = new CharacterEvolutionService(memoryAdapter, clusteringService)

// Get evolution insights
const evolutionInsights = await evolutionService.getEvolutionInsights(agentId)
console.log(`${evolutionInsights.pendingChanges.length} pending character changes`)
console.log(`Readiness score: ${evolutionInsights.readinessScore}`)

// Apply approved changes
const result = await evolutionService.applyCharacterChanges(
  agentId,
  ["change-id-1", "change-id-2"],
  "admin-user-123",
)

if (result.success) {
  console.log(`Applied ${result.appliedChanges.length} character changes`)
}
```

### ContextWeightingService - Smart Retrieval

Provides context-aware memory scoring and retrieval.

```typescript
const contextWeightingService = new ContextWeightingService(memoryAdapter)

// Get context-weighted memories
const { memories, weightingInsights } = await contextWeightingService.getContextWeightedMemories(
  agentId,
  {
    platform: "twitter",
    actionType: "post",
    topic: "AI development",
    userPreferences: { favoriteTopics: ["AI", "tech"], preferredTone: ["professional"] },
  },
  { limit: 20, minImportance: 0.5 },
)

// Build structured context for LLM prompts
const structuredContext = contextWeightingService.buildStructuredContext(memories, {
  platform: "twitter",
  actionType: "post",
  topic: "AI development",
})
```

### EmbeddingService - Semantic Understanding

Vector embedding generation for semantic similarity.

```typescript
const embeddingService = new EmbeddingService()

// Generate context-aware embeddings
const response = await embeddingService.generateMemoryEmbedding(
  "Discussion about responsible AI development",
  {
    type: "interaction",
    platform: "twitter",
    userContext: "technical discussion about AI safety measures",
  },
)

// Calculate similarity between memories
const similarity = EmbeddingService.cosineSimilarity(embedding1, embedding2)

// Find most similar from candidates
const matches = EmbeddingService.findMostSimilar(queryEmbedding, candidateEmbeddings)
```

### ContextManager - Hierarchical Organization

Advanced context creation and management for different platforms and scenarios.

```typescript
// Create different context types
const threadContext = ContextManager.createTwitterThreadContext("thread-123", {
  topic: "ai_development",
  participants: ["user1", "user2"],
  sentiment: "positive",
})

const userContext = ContextManager.createUserInteractionContext("user-456", "linkedin", {
  relationship: "follower",
  engagement_level: "high",
  interaction_history: ["comment", "like", "share"],
})

const topicContext = ContextManager.createTopicContext("machine_learning", "twitter", {
  expertise_level: "advanced",
  trend_score: 0.8,
  related_topics: ["deep_learning", "neural_networks"],
})

// Get context hierarchy for better retrieval
const hierarchy = ContextManager.getContextHierarchy(threadContext)
// Returns: ["thread-123", "user_456_twitter", "platform_twitter"]

// Smart context merging
const merged = ContextManager.mergeContexts([threadContext, userContext])

// Context similarity scoring
const similarity = ContextManager.getContextSimilarity(context1, context2)
```

## Advanced Features

### Memory Clustering and Pattern Recognition

The system automatically clusters similar memories and extracts behavioral patterns:

```typescript
// Patterns are automatically discovered from feedback
const patterns = [
  {
    type: "avoid_hashtags_linkedin",
    description: "Avoid using hashtags in LinkedIn posts about professional topics",
    consistency: 0.85,
    confidence: 0.92,
    occurrences: 12,
  },
  {
    type: "use_formal_tone_technical",
    description: "Use formal tone when discussing technical subjects",
    consistency: 0.78,
    confidence: 0.88,
    occurrences: 8,
  },
]

// Rules are generated from patterns
const rules = [
  {
    condition: "When posting to LinkedIn about professional topics",
    action: "Avoid using hashtags in the content",
    priority: 8,
    successRate: 0.85,
    applicableContexts: ["linkedin professional"],
  },
]
```

### Character Evolution

Characters automatically evolve based on consistent feedback:

```typescript
// Pending changes are suggested based on feedback patterns
const pendingChanges = [
  {
    property: "style",
    currentValue: { post: ["casual", "friendly"] },
    suggestedValue: { post: ["casual", "friendly", "avoid hashtags"] },
    changeType: "modify",
    consistencyScore: 0.82,
    supportingFeedbackCount: 15,
  },
]

// Changes are applied when consistency threshold is met
// New character versions are created with rollback capability
```

### Context-Aware Memory Retrieval

Advanced scoring system considers multiple factors:

```typescript
const contextWeight = {
  recencyWeight: 0.85, // How recent the memory is
  relevanceWeight: 0.92, // Semantic relevance to query
  feedbackWeight: 0.78, // Based on user feedback
  engagementWeight: 0.65, // User engagement level
  finalWeight: 1.34, // Combined weighted score
}
```

## Real-World Usage Examples

### Content Generation with Memory Context

```typescript
// From actual Twitter post generation (sigma-engine/src/platforms/twitter/post.ts)
const temporalService = agentManager.getTemporalLearningService()

const contextMemories = await temporalService.getContextAwareMemories(
  this.agentData.id,
  {
    platform: "twitter",
    actionType: "post",
    topic: character.topics?.[Math.floor(Math.random() * character.topics.length)],
    adjective: character.adjectives?.[Math.floor(Math.random() * character.adjectives.length)],
    query: userContent?.content || "recent successful posts",
  },
  {
    limit: 15,
    includeRules: true,
    includeStructuredContext: true,
  },
)

// Build enhanced prompt with clustering insights
const prompt = this.buildEnhancedPostGenerationPrompt(
  character,
  contextMemories,
  selectedTopic,
  selectedAdjective,
  useAllTopicsAndAdjectives,
  userContent?.content,
  minLength,
  maxLength,
)
```

### Automatic Feedback Processing

```typescript
// Process approval/rejection with detailed analysis
await temporalService.processFeedback(memoryId, agentId, {
  type: "user_feedback",
  feedbackText: "Great response but too formal for this casual conversation",
  score: 0.3, // Partially positive
  userId: "user-123",
  characterId: "char-456", // Triggers character evolution analysis
})

// Automatic sentiment analysis adjusts memory importance:
// "great" = positive signal → +0.1 importance
// "too formal" = negative style signal → -0.2 importance
// "casual conversation" = context insight → pattern learned
```

### Memory Storage for Learning

```typescript
// Store action decisions for learning (from post.ts)
const memoryId = await this.storePostDecisionMemory(content)

// Later, when action is executed:
await this.updatePostMemoryAsExecuted(memoryId, actionId, true, postData)

// When feedback is received:
await this.memoryAdapter.updateMemory(memoryId, agentId, {
  feedback: {
    score: 0.8,
    type: "helpful",
    reason: "Post generated good engagement and positive responses",
    analysis: {
      sentiment: "positive",
      confidence: 0.9,
      category: "content_quality",
      suggestions: ["Continue this style of content"],
    },
  },
})
```

## Best Practices

### Memory Creation

1. **Use appropriate types**: Match memory type to content purpose for correct decay rates
2. **Provide rich context**: Include platform, user, topic, and metadata for better clustering
3. **Set reasonable importance**: Use 0.1-2.0 for most memories, 2.0+ for critical information
4. **Include detailed metadata**: Store actionable information for pattern recognition

### Content Generation Integration

1. **Always use context-aware memories**: `getContextAwareMemories()` provides the best results
2. **Include structured context**: Use `includeStructuredContext: true` for LLM prompts
3. **Apply generated rules**: Include applicable rules in generation prompts
4. **Store generation metadata**: Track what memories and rules were used

### Feedback Integration

1. **Process all feedback**: Both positive and negative feedback improve learning
2. **Provide specific reasons**: Detailed feedback text enables better pattern recognition
3. **Use character evolution**: Include `characterId` to trigger character adaptation
4. **Monitor clustering insights**: Review generated patterns and rules periodically

### Performance Optimization

1. **Use appropriate limits**: 15-20 memories for content generation, 5-10 for simple queries
2. **Enable cleanup**: Automatic cleanup prevents memory bloat
3. **Monitor clustering**: Too many clusters may indicate overfitting
4. **Balance decay rates**: Adjust based on content performance

## Monitoring and Analytics

### Memory System Health

```typescript
// Get comprehensive system insights
const insights = await temporalService.getEnhancedMemoryInsights(agentId)

console.log("Basic metrics:", insights.basicInsights.metrics)
console.log("Clustering:", insights.clusteringInsights.totalClusters)
console.log("Evolution readiness:", insights.evolutionInsights.readinessScore)
console.log("Recommendations:", insights.recommendedActions)
```

### Performance Metrics

```typescript
// Check memory adapter performance
const searchResult = await memoryAdapter.searchMemories({
  agentId,
  query: "test query",
  limit: 10,
})

console.log("Query time:", searchResult.searchMetadata?.queryTime)
console.log("Similarity scores:", searchResult.searchMetadata?.similarityScores)
```

### Clustering Analysis

```typescript
const clusterInsights = await clusteringService.getClusterInsights(agentId)

console.log("Total clusters:", clusterInsights.totalClusters)
console.log("Strongest patterns:", clusterInsights.strongestPatterns.length)
console.log("Most effective rules:", clusterInsights.mostEffectiveRules.length)
console.log("Feedback consistency:", clusterInsights.consistencyScore)
```

## API Reference

### TemporalLearningService Methods

```typescript
interface TemporalLearningService {
  // Main orchestration
  start(): void
  stop(): void

  // Context-aware retrieval
  getContextAwareMemories(
    agentId: string,
    context: {
      platform: string
      actionType: string
      topic?: string
      adjective?: string
      query?: string
    },
    options?: {
      limit?: number
      includeRules?: boolean
      includeStructuredContext?: boolean
    },
  ): Promise<{
    memories: Memory[]
    applicableRules: ActionRule[]
    structuredContext?: StructuredContext
    weightingInsights: WeightingInsights
  }>

  // Feedback processing
  processFeedback(
    memoryId: string,
    agentId: string,
    feedback: {
      type: "approval" | "rejection" | "user_feedback"
      score?: number // -1 to 1
      feedbackText?: string
      userId?: string
      characterId?: string
    },
  ): Promise<void>

  // Insights and analytics
  getEnhancedMemoryInsights(agentId: string): Promise<EnhancedInsights>

  // Service access
  getClusteringService(): MemoryClusteringService
  getEvolutionService(): CharacterEvolutionService
  getContextWeightingService(): ContextWeightingService
}
```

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

  // Importance and feedback filters
  minImportance?: number // Minimum importance threshold
  maxImportance?: number // Maximum importance threshold
  feedbackType?: "helpful" | "irrelevant" | "excellent" | "inaccurate" | "outdated"
  minFeedbackScore?: number // Minimum feedback score

  // Result options
  limit?: number // Max results (default: 50)
  offset?: number // Pagination offset
  includeEmbeddings?: boolean // Include vector data
  orderBy?: "relevance" | "recency" | "importance" | "access_count"
}
```

### Feedback Types and Processing

```typescript
interface MemoryFeedback {
  score?: number // -1 to 1 sentiment score
  type: "helpful" | "irrelevant" | "excellent" | "inaccurate" | "outdated"
  reason?: string // Human-readable explanation
  userId?: string // User who provided feedback
  timestamp?: Date // When feedback was given

  // NEW: Enhanced analysis from LLM
  analysis?: {
    sentiment: "positive" | "negative" | "neutral"
    confidence: number // 0-1
    specificIssues?: string[]
    suggestions?: string[]
    severity?: "low" | "medium" | "high"
    category?:
      | "content_quality"
      | "style_tone"
      | "appropriateness"
      | "relevance"
      | "timing"
      | "format"
      | "other"
    reasoning: string
  }
}
```

## Future Enhancements

The memory system is designed to be extensible. Planned improvements include:

1. **Cross-Agent Learning**: Share successful patterns between agents
2. **Advanced Analytics Dashboard**: Real-time insights and performance metrics
3. **Personalized Decay Rates**: User-specific temporal decay patterns
4. **Multi-Modal Memory**: Support for images, videos, and audio content
5. **Real-Time Adaptation**: Live character adjustment based on immediate feedback
6. **A/B Testing Integration**: Automatic testing of character variations
7. **Predictive Analytics**: Forecast content performance before posting

---

This advanced memory system enables AI agents to learn continuously from experience, adapt their personality based on user feedback, recognize behavioral patterns, and generate increasingly relevant content through sophisticated temporal and feedback-based learning mechanisms combined with intelligent clustering and character evolution capabilities.
