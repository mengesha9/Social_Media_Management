# PostHog Dashboard Setup Guide

## Essential Dashboards to Create

### 1. **Onboarding Funnel Dashboard**

Create these insights:

#### A. Onboarding Conversion Funnel
1. Go to Product Analytics → New Insight → Funnel
2. Add these steps in order:
   - `user_signed_up`
   - `agent_created`
   - `onboarding_step` (filter: step = "research", status = "started")
   - `onboarding_step` (filter: step = "research", status = "completed")
   - `onboarding_step` (filter: step = "curation", status = "started")
   - `onboarding_step` (filter: step = "feedback", status = "completed")
   - `first_agent_started`

#### B. Onboarding Drop-off Analysis
1. Create a Bar Chart showing where users drop off
2. Filter by `onboarding_step` event
3. Break down by `step` and `status`
4. This shows which steps have the highest abandonment

#### C. Time to Activation
1. Create a Line Chart
2. Show average time between `user_signed_up` and `first_agent_started`
3. Group by day/week to see trends

### 2. **User Engagement Dashboard**

#### A. Daily Active Users (DAU)
1. Trends insight → Unique users
2. Events: `pageview`, `agent_started`, `content_interaction`
3. Group by day

#### B. Feature Adoption Rate
1. Create a Pie Chart
2. Show percentage of users who have used each feature:
   - Knowledge base uploads
   - Multi-platform agents
   - Custom personality settings

#### C. Agent Activity Metrics
1. Create multiple number cards showing:
   - Total agents created
   - Active agents (started in last 7 days)
   - Average agents per user
   - Agent success rate (started vs created)

### 3. **Content Quality Dashboard**

#### A. Content Approval Rate
1. Create a Line Chart
2. Formula: `content_interaction (action = approved) / content_interaction (total)`
3. Track over time to see if quality improves

#### B. Content Interaction Breakdown
1. Pie Chart showing:
   - Approved content
   - Rejected content
   - Edited content
   - Regenerated content

#### C. Feedback Analysis
1. Table showing rejected content with feedback
2. Filter `content_interaction` where action = "rejected"
3. Display feedback text to identify patterns

### 4. **Revenue & Growth Dashboard**

#### A. Trial to Paid Conversion Funnel
1. Funnel: `user_signed_up` → `trial_behavior` → `subscription_started`
2. Break down by plan type

#### B. Revenue Metrics
1. Create number cards for:
   - MRR (Monthly Recurring Revenue)
   - Trial conversion rate
   - Average revenue per user
   - Churn rate

#### C. Upgrade Triggers
1. Bar Chart showing `upgrade_reason` breakdown
2. Identify what drives users to upgrade

### 5. **Error & Reliability Dashboard**

#### A. Error Rate Trends
1. Line Chart of `error_occurred` events
2. Break down by `error_type`
3. Alert if error rate spikes

#### B. Agent Issues
1. Stacked Bar Chart of `agent_issue` events
2. Break down by `issue_type` and `severity`
3. Track resolution rates

#### C. API Performance
1. Track agent start/stop success rates
2. Monitor 2FA issues
3. Track credential expiration problems

## Key Cohorts to Create

### 1. **Power Users**
- Users with 3+ active agents
- High content approval rate (>80%)
- Regular analytics viewers

### 2. **At-Risk Users**
- No agent activity in 7+ days
- High error rates
- Low content approval rates

### 3. **High-Value Users**
- Pro/Enterprise plans
- Multiple agents
- High engagement

### 4. **Trial Users**
- Currently on trial
- Approaching trial limits
- High engagement but not converted

## Alerts to Configure

### Critical Alerts

1. **High Error Rate**
   - Trigger: `error_occurred` events > 100 in 1 hour
   - Send to: Slack #alerts channel

2. **Onboarding Drop-off Spike**
   - Trigger: Completion rate drops below 40%
   - Send to: Product team email

3. **Agent Start Failures**
   - Trigger: `agent_start_failed` > 10 in 30 minutes
   - Send to: Engineering on-call

### Business Alerts

1. **Trial Conversion Drop**
   - Trigger: Weekly conversion rate < 15%
   - Send to: Growth team

2. **Churn Risk Detection**
   - Trigger: User matches at-risk cohort
   - Send to: Customer success

## Custom Properties to Track

### User Properties
```javascript
{
  plan: "free|trial|pro|enterprise",
  agent_limit: 5,
  total_agents: 3,
  active_agents: 2,
  billing_interval: "monthly|yearly",
  has_used_trial: true,
  email_verified: true,
  signup_source: "organic|paid|referral"
}
```

### Event Properties
```javascript
// For content events
{
  content_type: "post|reply",
  platform: "twitter|linkedin",
  word_count: 150,
  edit_count: 2,
  time_to_approve: 45 // seconds
}

// For agent events
{
  agent_name: "Marketing Bot",
  platform: "twitter",
  followers_count: 1234,
  posts_generated: 50
}
```

## Experiments to Run

### 1. **Onboarding Flow A/B Test**
- Test: Simplified vs detailed onboarding
- Metric: Completion rate
- Feature flag: `simplified_onboarding`

### 2. **Pricing Page Test**
- Test: Different pricing displays
- Metric: Conversion rate
- Feature flag: `new_pricing_page`

### 3. **Content Generation Test**
- Test: Different AI models/prompts
- Metric: Approval rate
- Feature flag: `improved_content_gen`

## Surveys to Deploy

### 1. **Post-Onboarding Survey**
- Trigger: After completing onboarding
- Questions:
  - How easy was the setup process? (1-5)
  - What was most confusing?
  - What features are you most excited about?

### 2. **Churn Survey**
- Trigger: When canceling subscription
- Questions:
  - Why are you canceling?
  - What could we improve?
  - Would you consider returning?

### 3. **NPS Survey**
- Trigger: 30 days after signup
- Question: How likely are you to recommend Squib? (0-10)

## Session Recording Rules

Enable session recording for:
1. Users in trial period
2. Users experiencing errors
3. New feature rollouts
4. Onboarding flow

Exclude:
1. Payment pages
2. Account settings
3. Sensitive data areas

## Integration Setup

### Slack Integration
1. Connect PostHog to Slack
2. Create channels:
   - #posthog-alerts (errors, issues)
   - #posthog-growth (signups, conversions)
   - #posthog-insights (weekly reports)

### Data Export
1. Set up daily export to data warehouse
2. Key tables to export:
   - Events
   - Persons
   - Cohorts
   - Feature flags

This setup will give you comprehensive insights into user behavior, product performance, and business metrics!