import posthog from 'posthog-js'

// User Authentication Events
export const trackSignIn = (method: 'email' | 'google' | 'github') => {
  posthog.capture('user_signed_in', {
    method,
    timestamp: new Date().toISOString(),
  })
}

export const trackSignUp = (method: 'email' | 'google' | 'github') => {
  posthog.capture('user_signed_up', {
    method,
    timestamp: new Date().toISOString(),
  })
}

export const trackSignOut = () => {
  posthog.capture('user_signed_out', {
    timestamp: new Date().toISOString(),
  })
}

// Agent Events
export const trackAgentCreated = (agentId: string, agentName: string) => {
  posthog.capture('agent_created', {
    agent_id: agentId,
    agent_name: agentName,
    timestamp: new Date().toISOString(),
  })
}

export const trackAgentStarted = (agentId: string, agentName: string) => {
  posthog.capture('agent_started', {
    agent_id: agentId,
    agent_name: agentName,
    timestamp: new Date().toISOString(),
  })
}

export const trackAgentStopped = (agentId: string, agentName: string, reason?: string) => {
  posthog.capture('agent_stopped', {
    agent_id: agentId,
    agent_name: agentName,
    reason,
    timestamp: new Date().toISOString(),
  })
}

// Subscription Events
export const trackSubscriptionStarted = (plan: string, priceId: string) => {
  posthog.capture('subscription_started', {
    plan,
    price_id: priceId,
    timestamp: new Date().toISOString(),
  })
}

export const trackSubscriptionCancelled = (plan: string, reason?: string) => {
  posthog.capture('subscription_cancelled', {
    plan,
    reason,
    timestamp: new Date().toISOString(),
  })
}

export const trackSubscriptionUpgraded = (fromPlan: string, toPlan: string) => {
  posthog.capture('subscription_upgraded', {
    from_plan: fromPlan,
    to_plan: toPlan,
    timestamp: new Date().toISOString(),
  })
}

// Feature Usage Events
export const trackFeatureUsed = (featureName: string, metadata?: Record<string, any>) => {
  posthog.capture('feature_used', {
    feature_name: featureName,
    ...metadata,
    timestamp: new Date().toISOString(),
  })
}

// Error Tracking
export const trackError = (errorType: string, errorMessage: string, context?: Record<string, any>) => {
  posthog.capture('error_occurred', {
    error_type: errorType,
    error_message: errorMessage,
    ...context,
    timestamp: new Date().toISOString(),
  })
}

// User Identification
export const identifyUser = (userId: string, traits?: Record<string, any>) => {
  posthog.identify(userId, traits)
}

// Group Analytics (for company/organization tracking)
export const setUserGroup = (groupType: string, groupId: string, groupProperties?: Record<string, any>) => {
  posthog.group(groupType, groupId, groupProperties)
}

// Feature Flag helpers
export const isFeatureEnabled = (flagKey: string): boolean => {
  return posthog.isFeatureEnabled(flagKey) ?? false
}

export const getFeatureFlagPayload = (flagKey: string): any => {
  return posthog.getFeatureFlagPayload(flagKey)
}

// A/B Test helpers
export const trackExperimentViewed = (experimentName: string, variant: string) => {
  posthog.capture('$experiment_started', {
    experiment: experimentName,
    variant,
    timestamp: new Date().toISOString(),
  })
}