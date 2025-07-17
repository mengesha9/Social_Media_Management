# Stripe Test Mode Setup Guide

This guide helps you set up and test the Stripe integration with proper test data.

## Quick Setup for Testing

### 1. Environment Configuration

Add these to your `.env.local` file:

```env
# Enable test mode for Stripe webhooks
STRIPE_TEST_MODE=true

# Test user email (create this user in your database first)
STRIPE_TEST_USER_EMAIL=test@example.com

# Your Stripe test keys
NEXT_PUBLIC_STRIPE_PK=pk_test_...
STRIPE_SK=sk_test_...
STRIPE_ENDPOINT_SECRET=whsec_... (from stripe listen command)
```

### 2. Create a Test User

First, create a test user in your database that webhooks can use:

```sql
-- Run this in Supabase Studio or psql
INSERT INTO auth.users (id, email, email_confirmed_at, created_at, updated_at)
VALUES (
  gen_random_uuid(),
  'test@example.com',
  now(),
  now(),
  now()
) ON CONFLICT (email) DO NOTHING;

-- Get the user ID from the above insert
-- Then create the user in the public schema
INSERT INTO public.users (
  id, 
  full_name, 
  email, 
  stripe_customer_id,
  plan,
  agent_limit
)
VALUES (
  'YOUR_AUTH_USER_ID_HERE', -- Use the ID from auth.users
  'Test User',
  'test@example.com',
  'cus_test_' || substr(md5(random()::text), 1, 14),
  'free',
  1
);
```

### 3. Start Services with Test Mode

```bash
# Terminal 1: Start all services
pnpm dev

# Terminal 2: Start Stripe webhook forwarding
stripe listen --forward-to localhost:8080/stripe/webhook

# Copy the webhook signing secret and add to .env.local
```

### 4. Run Test Webhooks

Use the provided test script:

```bash
./scripts/test-stripe-webhooks.sh
```

## Test Mode Features

When `STRIPE_TEST_MODE=true`, the system:

1. **Accepts any Stripe price ID** - No need to configure specific price IDs
2. **Maps test prices to plans** - Defaults to Pro plan with monthly billing
3. **Handles missing users gracefully** - Returns success to acknowledge webhooks
4. **Logs detailed information** - Check console for webhook processing details

## Testing Specific Scenarios

### Test Trial Subscription

```bash
# Create a trial subscription
stripe trigger customer.subscription.created \
  --override subscription:status=trialing
```

### Test Plan Upgrade

```bash
# First create a subscription, then update it
stripe trigger customer.subscription.created
stripe trigger customer.subscription.updated
```

### Test Payment Failure

```bash
# Trigger a payment failure
stripe trigger invoice.payment_failed
```

### Test with Specific Customer

If you want to test with a specific Stripe customer ID:

1. Update your test user's `stripe_customer_id` in the database
2. Use Stripe CLI with overrides:

```bash
stripe trigger customer.subscription.created \
  --override customer:id=cus_YOUR_TEST_ID
```

## Debugging Tips

### Check Webhook Processing

Look for these log messages:

```
Creating subscription!
Test mode enabled - using default plan mapping
Creating pro monthly subscription
```

### Common Issues and Solutions

**Issue: "Invalid price ID"**
- Solution: Ensure `STRIPE_TEST_MODE=true` is set

**Issue: "User not found"**
- Solution: Create a test user as shown above
- In test mode, webhooks will still succeed but won't update data

**Issue: Webhooks not received**
- Solution: Check `stripe listen` is running
- Verify the webhook URL matches your agent-api port

### View Test Results

```sql
-- Check if test user was updated
SELECT * FROM users WHERE email = 'test@example.com';

-- View recent subscription changes
SELECT id, email, plan, agent_limit, trial_started_at, billing_interval
FROM users 
WHERE updated_at > NOW() - INTERVAL '1 hour'
ORDER BY updated_at DESC;
```

## Production Considerations

Before going to production:

1. Set `STRIPE_TEST_MODE=false` (or remove it)
2. Configure real price IDs in environment variables
3. Remove test users from database
4. Update webhook endpoint URL to production URL
5. Test with real Stripe test cards first

## Test Data Cleanup

```sql
-- Remove test webhooks data
DELETE FROM users WHERE email = 'test@example.com';

-- Reset any test subscriptions
UPDATE users 
SET plan = 'free', agent_limit = 1, trial_started_at = NULL
WHERE stripe_customer_id LIKE 'cus_test_%';
```