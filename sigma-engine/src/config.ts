export const CONFIG = {
  manager: {
    healthCheckInterval: 120000,
    crashRetryDelay: [5000, 10000, 20000],
    maxStartRetries: 3,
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
    createInitialPost: true,
    fetchRetryDelay: 5 * 60 * 1000, // 5 minutes
    maxFetchRetries: 1, // Only retry once

    actionThresholds: {
      like: 7,
      reply: 7,
      repost: 7,
      quote: 7,
    },
  },
  memory: {
    // Enable/disable temporal learning system
    temporalLearningEnabled: true,

    // How often to run memory maintenance (milliseconds)
    maintenanceInterval: 6 * 60 * 60 * 1000, // 6 hours

    // Memory decay settings (in days for half-life)
    decay: {
      // Different decay rates for different memory types
      message: 7, // Tweets/posts from timeline decay faster
      interaction: 30, // Agent's own actions decay slower
      post: 60, // Generated posts decay slowest
      knowledge: 90, // Knowledge-type memories persist longest
      system: 3, // System messages decay fastest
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
}
