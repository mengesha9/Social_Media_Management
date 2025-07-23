# PostHog Tracking Implementation Guide

## Critical Metrics to Track for Product Improvement

### 1. **Activation Metrics** (Most Important!)
Track these to understand what makes users successful:

```typescript
// In your onboarding flow
trackOnboardingStep('research', 'started', agentId)
trackOnboardingStep('research', 'completed', agentId)

// When first content is generated
trackFirstContentGenerated(agentId, 'post', timeToGenerate)

// When user starts their first agent
trackFirstAgentStarted(agentId, Date.now() - userCreatedAt)
```

**Why this matters**: Users who complete onboarding and see value quickly (first generated content) are 3x more likely to convert to paid plans.

### 2. **Content Quality Signals**
Track how users interact with AI-generated content:

```typescript
// In your content approval flow
trackContentInteraction('approved', 'post', agentId)
trackContentInteraction('edited', 'post', agentId, {
  originalLength: 280,
  editedLength: 250,
})
trackContentInteraction('rejected', 'reply', agentId)
```

**Key insights**: 
- High edit rates = content needs improvement
- High rejection rates = personality/voice mismatch
- Quick approvals = good content quality

### 3. **Retention Indicators**
Monitor what keeps users engaged:

```typescript
// Track analytics usage (engaged users check analytics)
trackAnalyticsViewed('timeline', agentId, timeSpent)

// Track knowledge base usage (power feature)
trackKnowledgeBaseUsage('file_uploaded', 'pdf', fileSize, agentId)

// Track issues that might cause churn
trackAgentIssue('credential_expired', agentId, 'high', false)
```

### 4. **Revenue Drivers**
Understand what drives upgrades:

```typescript
// When users hit limits
trackTrialBehavior('trial_limit_reached', {
  current_agents: 3,
  limit: 3
})

// Track upgrade triggers
trackUpgradeReason('agent_limit', 'trial', 'pro', 49)
```

## Implementation Priorities

### Phase 1: Core Tracking (Do This First!)
1. **Onboarding funnel** - Find where users drop off
2. **Content interactions** - Measure content quality
3. **First agent started** - Track activation rate
4. **Agent issues** - Monitor reliability

### Phase 2: Engagement Tracking
1. **Feature discovery** - Which features drive retention
2. **Analytics usage** - How often users check results
3. **Knowledge base usage** - Advanced feature adoption
4. **Session depth** - Overall engagement

### Phase 3: Revenue Optimization
1. **Trial behavior** - Conversion indicators
2. **Upgrade reasons** - What drives revenue
3. **Churn risks** - Early warning system

## Key Metrics to Monitor in PostHog

### 1. **Activation Funnel**
```
Sign Up → Email Verified → First Agent Created → Agent Started → First Content Generated
```
Target: 60% should reach "First Content Generated" within 24 hours

### 2. **Quality Score**
```
(Approved Content / Total Generated) * 100
```
Target: >70% approval rate

### 3. **Weekly Active Agents**
```
Agents with status='running' that generated content in last 7 days
```
Target: >80% of created agents should be active

### 4. **Time to Value**
```
Time from sign up to first approved content
```
Target: <30 minutes

### 5. **Feature Adoption Rate**
```
Users using knowledge base / Total active users
```
Target: >40% for power features

## Creating Insights in PostHog

### 1. **Activation Funnel**
- Create a Funnel insight
- Steps: `user_signed_up` → `agent_created` → `first_agent_started` → `first_content_generated`

### 2. **Content Quality Dashboard**
- Trend of `content_interaction` grouped by `action`
- Formula: `approved / (approved + rejected + edited)`

### 3. **Retention Cohort**
- Retention insight based on `agent_started` events
- Group by signup week

### 4. **Revenue Pipeline**
- Funnel: `trial_behavior` (trial_limit_reached) → `pricing_page_viewed` → `subscription_started`

## Alerts to Set Up

1. **High Error Rate**: When `agent_issue` events spike
2. **Low Approval Rate**: When content approval < 50%
3. **Churn Risk**: When active agents drop below threshold
4. **Trial Conversion**: Monitor trial → paid conversion rate

## Using Data to Improve

1. **If onboarding drop-off is high**:
   - Simplify the step with highest drop-off
   - Add progress indicators
   - Provide templates/examples

2. **If content quality is low**:
   - Analyze edited content patterns
   - Improve personality prompts
   - Add more training examples

3. **If retention is low**:
   - Focus on features with highest engagement
   - Improve reliability (reduce errors)
   - Add engagement notifications

4. **If conversion is low**:
   - Analyze when users hit limits
   - Optimize upgrade prompts timing
   - Highlight value at conversion points