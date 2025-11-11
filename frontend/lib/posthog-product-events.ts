import posthog from 'posthog-js'

// ============================================
// ONBOARDING & ACTIVATION EVENTS
// ============================================

// Track each step of agent setup to find drop-off points
export const trackOnboardingStep = (step: 'research' | 'config' | 'curation' | 'feedback', status: 'started' | 'completed' | 'skipped', agentId: string) => {
  posthog.capture('onboarding_step', {
    step,
    status,
    agent_id: agentId,
    timestamp: new Date().toISOString(),
  })
}

// Time to first value - when user sees their first AI-generated content
export const trackFirstContentGenerated = (agentId: string, contentType: 'post' | 'reply', timeToGenerate: number) => {
  posthog.capture('first_content_generated', {
    agent_id: agentId,
    content_type: contentType,
    time_to_generate_seconds: timeToGenerate,
    timestamp: new Date().toISOString(),
  })
}

// Track when user first starts an agent (activation moment)
export const trackFirstAgentStarted = (agentId: string, timeFromSignup: number) => {
  posthog.capture('first_agent_started', {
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
  action: 'approved' | 'rejected' | 'edited' | 'regenerated' | 'flagged',
  contentType: 'post' | 'reply' | 'quote' | 'repost' | 'like' | 'comment' | 'upvote' | 'downvote',
  agentId: string,
  editDetails?: { originalLength: number; editedLength: number; regenerationCount?: number }
) => {
  posthog.capture('content_interaction', {
    action,
    content_type: contentType,
    agent_id: agentId,
    ...editDetails,
    timestamp: new Date().toISOString(),
  })
}

// Track agent performance issues that might cause churn
export const trackAgentIssue = (
  issueType: 'credential_expired' | '2fa_required' | 'rate_limited' | 'generation_failed' | 'api_error',
  agentId: string,
  severity: 'low' | 'medium' | 'high',
  resolved: boolean
) => {
  posthog.capture('agent_issue', {
    issue_type: issueType,
    agent_id: agentId,
    severity,
    resolved,
    timestamp: new Date().toISOString(),
  })
}

// Track how often users check analytics (engagement indicator)
export const trackAnalyticsViewed = (
  section: 'timeline' | 'metrics' | 'errors' | 'knowledge' | 'training' | 'feedback',
  agentId: string,
  timeSpent: number
) => {
  posthog.capture('analytics_viewed', {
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
  feature: 'knowledge_base' | 'custom_personality' | 'scheduling' | 'multi_platform' | 'api_access' | 'team_collaboration',
  action: 'discovered' | 'first_use' | 'regular_use',
  agentId?: string
) => {
  posthog.capture('feature_discovery', {
    feature,
    action,
    agent_id: agentId,
    timestamp: new Date().toISOString(),
  })
}

// Track knowledge base usage (key differentiator)
export const trackKnowledgeBaseUsage = (
  action: 'file_uploaded' | 'file_deleted' | 'content_generated_from_knowledge',
  fileType?: string,
  fileSize?: number,
  agentId?: string
) => {
  posthog.capture('knowledge_base_usage', {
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
  action: 'trial_limit_reached' | 'upgrade_prompt_shown' | 'pricing_page_viewed' | 'plan_comparison_viewed',
  context?: Record<string, any>
) => {
  posthog.capture('trial_behavior', {
    action,
    ...context,
    timestamp: new Date().toISOString(),
  })
}

// Track what drives upgrades
export const trackUpgradeReason = (
  trigger: 'agent_limit' | 'feature_locked' | 'trial_expired' | 'voluntary',
  fromPlan: string,
  toPlan: string,
  monthlyValue: number
) => {
  posthog.capture('upgrade_reason', {
    trigger,
    from_plan: fromPlan,
    to_plan: toPlan,
    monthly_recurring_revenue: monthlyValue,
    timestamp: new Date().toISOString(),
  })
}

// Track churn risk indicators
export const trackChurnRisk = (
  indicator: 'agent_stopped_long_time' | 'low_content_approval_rate' | 'frequent_errors' | 'no_login_days',
  severity: 'low' | 'medium' | 'high',
  details?: Record<string, any>
) => {
  posthog.capture('churn_risk_indicator', {
    indicator,
    severity,
    ...details,
    timestamp: new Date().toISOString(),
  })
}

// ============================================
// USER SATISFACTION EVENTS
// ============================================

// Track content quality perception
export const trackContentQualityFeedback = (
  rating: 1 | 2 | 3 | 4 | 5,
  contentType: 'post' | 'reply',
  agentId: string,
  feedback?: string
) => {
  posthog.capture('content_quality_feedback', {
    rating,
    content_type: contentType,
    agent_id: agentId,
    feedback,
    timestamp: new Date().toISOString(),
  })
}

// Track support interactions
export const trackSupportInteraction = (
  type: 'documentation_viewed' | 'support_ticket_created' | 'chat_initiated' | 'faq_searched',
  topic?: string,
  resolved?: boolean
) => {
  posthog.capture('support_interaction', {
    type,
    topic,
    resolved,
    timestamp: new Date().toISOString(),
  })
}

// ============================================
// PLATFORM-SPECIFIC EVENTS
// ============================================

// Track platform performance differences
export const trackPlatformMetrics = (
  platform: 'twitter' | 'linkedin',
  metric: 'post_success_rate' | 'engagement_rate' | 'follower_growth',
  value: number,
  agentId: string
) => {
  posthog.capture('platform_metric', {
    platform,
    metric,
    value,
    agent_id: agentId,
    timestamp: new Date().toISOString(),
  })
}

// ============================================
// SESSION & BEHAVIORAL TRACKING
// ============================================

// Track user session depth
export const trackSessionDepth = (
  pagesViewed: number,
  actionsPerformed: number,
  sessionDuration: number
) => {
  posthog.capture('session_depth', {
    pages_viewed: pagesViewed,
    actions_performed: actionsPerformed,
    session_duration_minutes: sessionDuration / 60000,
    timestamp: new Date().toISOString(),
  })
}

// Track feature stickiness
export const trackFeatureStickiness = (
  feature: string,
  daysUsedInLastWeek: number,
  totalUsageCount: number
) => {
  posthog.capture('feature_stickiness', {
    feature,
    days_used_in_last_week: daysUsedInLastWeek,
    total_usage_count: totalUsageCount,
    timestamp: new Date().toISOString(),
  })
}