export const CONFIG = {
  manager: {
    healthCheckInterval: 600000, // 10 minutes (reduced from 2 minutes to prevent excessive token validation)
    crashRetryDelay: [5000, 10000, 20000],
    maxStartRetries: 1,
  },
  lockManager: {
    heartbeatInterval: 30000,
    staleLockThreshold: 120000,
    lockCleanupInterval: 60000,
  },
  linkedin: {
    maxPostsPerProfile: 30,
    createInitialPost: true,
  },
  twitter: {
    // Set to true in development to immediately start actions without startup delay
    skipStartupDelay: process.env.NODE_ENV === "development", // not used rn
    createInitialPost: true, // false for now because of initial post generation - don't spam the api

    // Controls whether the fetch client automatically fetches timelines on an interval
    // When false, timeline fetching only happens when manually triggered (e.g. by interaction client)
    passiveTimelineFetching: true,

    fetchRetryDelay: 5 * 60 * 1000, // 5 minutes
    maxFetchRetries: 1, // Only retry once

    actionThresholds: {
      like: 5, // Reduced from 7 for more consistent actions
      reply: 5, // Reduced from 7 for more consistent actions
      repost: 5, // Reduced from 7 for more consistent actions
      quote: 5, // Reduced from 7 for more consistent actions
    },
  },
  reddit: {
    createInitialPost: false,
    
    // Daily rate limits (hard caps)
    dailyLimits: {
      maxPostsPerDay: 3,
      maxCommentsPerDay: 5,
      maxUpvotesPerDay: 10,
    },
    
    // Weekly rate limits (softer caps for distribution)
    weeklyLimits: {
      maxPostsPerWeek: 21,      // 3 per day × 7 days
      maxCommentsPerWeek: 35,   // 5 per day × 7 days  
      maxUpvotesPerWeek: 70,    // 10 per day × 7 days
    },
    
    // Engagement thresholds
    actionThresholds: {
      comment: 5,  // Minimum score to consider commenting
      upvote: 3,   // Minimum score to consider upvoting
    },
  },
  memory: {
    // Enable/disable temporal learning system
    temporalLearningEnabled: true,

    // How often to run memory maintenance (milliseconds)
    maintenanceInterval: 6 * 60 * 60 * 1000, // 6 hours

    // Memory decay settings (in days for half-life)
    decay: {
      // "post" | "reply" | "like" | "repost" | "quote" | "interaction" | "knowledge"
      // Different decay rates for different memory types
      post: 60, // Generated posts decay slowest
      reply: 14, // Replies are more valuable
      like: 3, // Likes are less important, decay faster
      repost: 7, // Reposts somewhere in between
      quote: 21, // Quotes are most valuable, decay slowest
      interaction: 30, // Agent's own actions decay slower
      knowledge: 90, // Knowledge-type memories persist longest
    },

    // Different decay rates for different action types
    actionDecay: {
      like: 3, // Likes are less important, decay faster
      reply: 14, // Replies are more valuable
      repost: 7, // Reposts somewhere in between
      quote: 21, // Quotes are most valuable, decay slowest
      post: 60, // Original posts are very valuable
    },

    // Access boost configuration
    accessBoost: {
      enabled: true,
      baseBoost: 0.1, // How much each access increases importance
      maxBoost: 2.0, // Maximum total boost from access
      decayFactor: 0.95, // How much access boost decays over time
    },

    // Feedback multiplier settings
    feedbackMultiplier: {
      base: 0.5, // Base multiplier for feedback scores
      approval: 1.2, // Multiplier for approved actions
      rejection: -0.8, // Multiplier for rejected actions
      userFeedback: 1.5, // Multiplier when user provides specific feedback
    },

    // Minimum importance threshold
    minImportance: 0.1,

    // Memory cleanup settings
    cleanup: {
      enabled: true,
      deleteThreshold: 0.05, // Delete memories below this importance
      maxAge: 180, // Delete memories older than this (days)
      batchSize: 100, // Process this many memories at once
    },
  },

  // Action feedback impact settings
  actionFeedback: {
    // How much approval/rejection affects memory importance
    approvalBoost: 0.3, // Adds this much to importance when approved
    rejectionPenalty: -0.4, // Subtracts this much when rejected

    // How much user feedback affects memory importance
    feedbackImpact: {
      // Multipliers for different feedback sentiment
      positive: 0.5, // "good job", "perfect", etc.
      negative: -0.6, // "bad choice", "inappropriate", etc.
      neutral: 0.1, // "okay", "fine", etc.

      // Specific feedback types
      irrelevant: -0.8, // Content not relevant to context
      inappropriate: -1.0, // Content inappropriate for audience
      excellent: 0.8, // Exceptional content
      helpful: 0.4, // Content was helpful/valuable
    },
  },

  // Post generation limits for security
  postGeneration: {
    // Maximum number of posts/replies that can be generated in a single request
    maxPostsPerRequest: 50,
    maxRepliesPerRequest: 50,

    // Parallel generation settings
    parallelGenerations: 3,

    // Request timeout settings
    requestTimeoutMs: 600000, // 10 minutes maximum per request
  },

  // Character evolution settings
  characterEvolution: {
    // Embedding-based similarity thresholds
    similarity: {
      // Threshold for considering two pieces of feedback as semantically similar
      feedbackSimilarityThreshold: 0.75, // 0.0 to 1.0, higher = more strict

      // Threshold for considering feedback relevant to a character property
      propertyRelevanceThreshold: 0.65, // 0.0 to 1.0, higher = more strict

      // Threshold for considering changes as similar during clustering
      changeSimilarityThreshold: 0.7, // 0.0 to 1.0, higher = more strict
    },

    autoApply: {
      minConfidenceScore: 0.7,
      enabled: true,
    },

    // Sentiment-based feedback weighting
    sentimentWeighting: {
      // Category-based importance multipliers
      content_quality: 1.0, // Base weight for content quality feedback
      style_tone: 0.8, // Style/tone feedback is important but not critical
      appropriateness: 1.2, // Appropriateness feedback is very important
      relevance: 0.9, // Relevance feedback is quite important
      timing: 0.6, // Timing feedback is less critical
      format: 0.7, // Format feedback is moderately important
      other: 0.5, // Other/uncategorized feedback has lower weight

      // Severity-based multipliers
      low: 0.6, // Low severity issues get reduced weight
      medium: 1.0, // Medium severity issues get normal weight
      high: 1.5, // High severity issues get amplified weight
    },

    // Rollback validation settings
    rollback: {
      // Maximum number of rollbacks allowed per character
      maxRollbacksPerCharacter: 5,

      // Time window for rollback eligibility (hours)
      rollbackTimeWindowHours: 72,

      // Minimum confidence required for rollback validation
      minRollbackConfidence: 0.8,
    },
  },

  // Development environment protection
  development: {
    skipLLMProcessing:
      process.env.NODE_ENV === "development" && process.env.FORCE_BATCH_PROCESSING !== "true",
    mockLLMResponses: process.env.NODE_ENV === "development",
    devProcessingCooldown: 30 * 60 * 1000, // 30 minutes between processing in dev
  },
}
