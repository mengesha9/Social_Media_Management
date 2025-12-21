import posthog from "posthog-js"

// ============================================
// ONBOARDING & ACTIVATION EVENTS
// ============================================

// Track each step of agent setup to find drop-off points
export const trackOnboardingStep = (
  step: "research" | "config" | "curation" | "feedback",
  status: "started" | "completed" | "skipped",
  agentId: string,
) => {
  posthog.capture("onboarding_step", {
    step,
    status,
    agent_id: agentId,
    timestamp: new Date().toISOString(),
  })
}

// Track when user first starts an agent (activation moment)
export const trackFirstAgentStarted = (agentId: string, timeFromSignup: number) => {
  posthog.capture("first_agent_started", {
    agent_id: agentId,
    hours_from_signup: timeFromSignup / 3600000, // Convert ms to hours
    timestamp: new Date().toISOString(),
  })
}

// ============================================
// ENGAGEMENT & RETENTION EVENTS
// ============================================

// Track how users interact with generated content
export const trackContentInteraction = (
  action: "approved" | "rejected" | "edited" | "regenerated" | "flagged",
  contentType:
    | "post"
    | "reply"
    | "quote"
    | "repost"
    | "like"
    | "comment"
    | "upvote"
    | "downvote"
    | "dm",
  agentId: string,
  editDetails?: { originalLength: number; editedLength: number; regenerationCount?: number },
) => {
  posthog.capture("content_interaction", {
    action,
    content_type: contentType,
    agent_id: agentId,
    ...editDetails,
    timestamp: new Date().toISOString(),
  })
}

// Track how often users check analytics (engagement indicator)
export const trackAnalyticsViewed = (
  section: "timeline" | "metrics" | "errors" | "knowledge" | "training" | "feedback",
  agentId: string,
  timeSpent: number,
) => {
  posthog.capture("analytics_viewed", {
    section,
    agent_id: agentId,
    time_spent_seconds: timeSpent,
    timestamp: new Date().toISOString(),
  })
}

// ============================================
// FEATURE ADOPTION EVENTS
// ============================================

// Track which advanced features users discover and use
export const trackFeatureDiscovery = (
  feature:
    | "knowledge_base"
    | "custom_personality"
    | "scheduling"
    | "multi_platform"
    | "api_access"
    | "team_collaboration",
  action: "discovered" | "first_use" | "regular_use",
  agentId?: string,
) => {
  posthog.capture("feature_discovery", {
    feature,
    action,
    agent_id: agentId,
    timestamp: new Date().toISOString(),
  })
}

// Track knowledge base usage (key differentiator)
export const trackKnowledgeBaseUsage = (
  action: "file_uploaded" | "file_deleted" | "content_generated_from_knowledge",
  fileType?: string,
  fileSize?: number,
  agentId?: string,
) => {
  posthog.capture("knowledge_base_usage", {
    action,
    file_type: fileType,
    file_size_mb: fileSize ? fileSize / 1048576 : undefined,
    agent_id: agentId,
    timestamp: new Date().toISOString(),
  })
}

// ============================================
// REVENUE & CONVERSION EVENTS
// ============================================

// Track trial conversion indicators
export const trackTrialBehavior = (
  action:
    | "trial_limit_reached"
    | "upgrade_prompt_shown"
    | "pricing_page_viewed"
    | "plan_comparison_viewed",
  context?: Record<string, any>,
) => {
  posthog.capture("trial_behavior", {
    action,
    ...context,
    timestamp: new Date().toISOString(),
  })
}

// ============================================
// USER SATISFACTION EVENTS
// ============================================

// ============================================
// PLATFORM-SPECIFIC EVENTS
// ============================================

// ============================================
// SESSION & BEHAVIORAL TRACKING
// ============================================
