# Stripe Integration End-to-End Testing Guide

This guide provides comprehensive instructions for testing the Stripe integration in Squib.

## Prerequisites

1. **Stripe Test Account**
   - Sign up at [dashboard.stripe.com](https://dashboard.stripe.com)
   - Switch to Test Mode (toggle in dashboard)
   - Copy your test API keys

2. **Stripe CLI**
   ```bash
   # macOS
   brew install stripe/stripe-cli/stripe

   # Or download from https://stripe.com/docs/stripe-cli
   ```

3. **Environment Setup**
   ```env
   # .env.local
   NEXT_PUBLIC_STRIPE_PK=pk_test_...
   STRIPE_SK=sk_test_...
   STRIPE_ENDPOINT_SECRET=whsec_...
   ```

## Setting Up Test Environment

### 1. Configure Stripe Products

Create test products in Stripe Dashboard:

```javascript
// Standard Plan
Name: "Standard Plan"
Price: $250/month or $2,400/year
Metadata: {
  plan: "standard",
  agentLimit: "5"
}

// Pro Plan  
Name: "Pro Plan"
Price: $500/month or $4,800/year
Metadata: {
  plan: "pro",
  agentLimit: "10"
}
```

### 2. Set Up Webhook Endpoint

```bash
# For local testing
stripe listen --forward-to localhost:8080/webhook

# Copy the webhook signing secret and add to .env.local
STRIPE_ENDPOINT_SECRET=whsec_...
```

### 3. Start All Services

```bash
# Terminal 1: Start all services
pnpm dev

# Terminal 2: Stripe webhook forwarding
stripe listen --forward-to localhost:8080/webhook
```

## Test Scenarios

### 1. Trial Signup Flow

**Test Steps:**
1. Create a new user account
2. Navigate to `/dashboard/agents/checkout`
3. Select a plan (Standard or Pro)
4. Click "Start Free Trial"
5. Complete Stripe Checkout with test card `4242 4242 4242 4242`

**Expected Results:**
- User redirected to success page
- Database updated: 
  - `plan` = "trial"
  - `trialStartedAt` = current timestamp
  - `trialEndsAt` = 3 days from now
  - `hasUsedTrial` = true
  - `agentLimit` = 5 or 10 (based on plan)
- Welcome email sent
- Webhook received: `customer.subscription.created`

**Verification:**
```sql
-- Check user's trial status
SELECT plan, trial_started_at, trial_ends_at, has_used_trial, agent_limit 
FROM users 
WHERE email = 'test@example.com';
```

### 2. Trial to Paid Conversion

**Test Steps:**
1. Use account with active trial
2. Wait for trial to end (or use test endpoint)
3. Verify payment is processed

**Fast-forward Trial (Development Only):**
```bash
# Trigger trial ending webhook
curl -X POST http://localhost:5005/stripe/test-trial-ending?customerId=cus_xxx
```

**Expected Results:**
- First payment charged
- Plan updated from "trial" to actual plan
- Agent limit remains same
- Invoice created in Stripe

### 3. Plan Upgrade/Downgrade

**Test Steps:**
1. Start with Standard plan user
2. Navigate to billing settings
3. Click "Upgrade to Pro"
4. Confirm in Stripe portal

**Expected Results:**
- Immediate plan change
- Prorated charges/credits
- Agent limit updated (5 → 10)
- Webhook: `customer.subscription.updated`

### 4. Payment Failure

**Test Steps:**
1. Use failing test card: `4000 0000 0000 0341`
2. Attempt subscription payment

**Expected Results:**
- Payment fails
- User notified via email
- Subscription enters retry state
- Webhook: `invoice.payment_failed`

### 5. Subscription Cancellation

**Test Steps:**
1. Navigate to billing settings
2. Click "Cancel Subscription"
3. Confirm cancellation

**Expected Results:**
- Subscription cancelled at period end
- User retains access until end of billing period
- Plan reverts to "free" after period ends
- Agent limit reset to 1
- Webhook: `customer.subscription.deleted`

### 6. Billing Interval Change

**Test Steps:**
1. Start with monthly subscription
2. Switch to yearly billing
3. Verify discount applied

**Expected Results:**
- Billing interval updated
- 20% discount applied
- Prorated charges calculated
- Database `billingInterval` updated

## Test Cards

Use these Stripe test cards:

| Card Number | Scenario |
|------------|----------|
| 4242 4242 4242 4242 | Success |
| 4000 0000 0000 0341 | Decline |
| 4000 0000 0000 9995 | Insufficient funds |
| 4000 0000 0000 0002 | Decline (generic) |

**Note:** Use any future date for expiry, any 3-digit CVC

## Manual Testing Checklist

### Initial Setup
- [ ] Stripe test keys configured
- [ ] Webhook endpoint registered
- [ ] Products/prices created in Stripe
- [ ] All services running

### Trial Flow
- [ ] New user can start trial
- [ ] Trial limited to once per user
- [ ] Correct agent limits applied
- [ ] Trial end date set correctly
- [ ] Welcome email received

### Subscription Management
- [ ] Monthly subscription creation works
- [ ] Yearly subscription with discount works
- [ ] Plan upgrades process correctly
- [ ] Plan downgrades process correctly
- [ ] Cancellation works properly

### Payment Processing
- [ ] Successful payments update database
- [ ] Failed payments send notifications
- [ ] Retry logic works for failures
- [ ] Invoices generated correctly

### Webhook Processing
- [ ] All webhooks received (check stripe listen output)
- [ ] Database updates match webhook events
- [ ] No duplicate processing
- [ ] Error handling for malformed events

### Edge Cases
- [ ] Multiple rapid plan changes
- [ ] Cancellation during trial
- [ ] Payment method updates
- [ ] Subscription pause/resume

## Automated Testing

### Using Stripe CLI

```bash
# Test subscription lifecycle
stripe trigger customer.subscription.created
stripe trigger customer.subscription.updated
stripe trigger customer.subscription.deleted

# Test payment events
stripe trigger invoice.payment_succeeded
stripe trigger invoice.payment_failed

# Test trial ending
stripe trigger customer.subscription.trial_will_end
```

### Integration Test Example

```typescript
// test/stripe-integration.test.ts
import { createTestUser, createStripeCheckout } from './helpers'

describe('Stripe Integration', () => {
  it('should create trial subscription', async () => {
    const user = await createTestUser()
    const session = await createStripeCheckout({
      userId: user.id,
      plan: 'standard',
      billingInterval: 'monthly'
    })
    
    // Simulate webhook
    await processWebhook({
      type: 'customer.subscription.created',
      data: { object: mockSubscription }
    })
    
    // Verify database
    const updatedUser = await getUser(user.id)
    expect(updatedUser.plan).toBe('trial')
    expect(updatedUser.agentLimit).toBe(5)
  })
})
```

## Debugging Tips

### 1. Check Webhook Logs
```bash
# In Stripe Dashboard
Developers > Webhooks > [Your endpoint] > Attempted webhooks

# In terminal with stripe listen
# Shows all received events
```

### 2. Database Verification
```sql
-- Check user's current state
SELECT * FROM users WHERE email = 'test@example.com';

-- View recent subscription changes
SELECT * FROM users 
WHERE updated_at > NOW() - INTERVAL '1 hour'
ORDER BY updated_at DESC;
```

### 3. Common Issues

**Webhook Not Received:**
- Check `stripe listen` is running
- Verify endpoint URL is correct
- Check firewall/proxy settings

**Database Not Updating:**
- Verify `X-Express-Secret` is set
- Check Express API logs
- Ensure database migrations are current

**Payment Failures:**
- Use correct test cards
- Check Stripe API keys
- Verify price IDs match

## Production Readiness Checklist

Before going live:

- [ ] Replace test API keys with live keys
- [ ] Update webhook endpoint to production URL
- [ ] Configure production price IDs
- [ ] Set up monitoring/alerts
- [ ] Test with small group first
- [ ] Have rollback plan ready
- [ ] Document support procedures

## Support Resources

- [Stripe Testing Documentation](https://stripe.com/docs/testing)
- [Stripe CLI Reference](https://stripe.com/docs/cli)
- [Webhook Event Types](https://stripe.com/docs/api/events/types)
- [Test Card Numbers](https://stripe.com/docs/testing#cards)