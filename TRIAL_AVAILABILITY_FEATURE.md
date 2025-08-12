# Trial Availability Feature

## Overview
The trial availability feature allows administrators to control whether a user can access the 5-day free trial. This is useful for:
- Users who received promotional access outside of the standard trial flow
- Special cases where manual access was granted
- Preventing trial abuse

## How It Works

### Database Changes
- Added `trial_availability` boolean column to the `users` table (defaults to `true`)
- When `false`, the user bypasses trial and goes directly to paid checkout

### User Flow
1. **Normal users** (trial_availability = true):
   - Can start a 5-day free trial
   - After trial expires, must subscribe to continue
   
2. **No-trial users** (trial_availability = false):
   - Skip trial option entirely
   - Go directly to paid checkout
   - See "Subscribe Now" instead of "Start 5-Day Free Trial"

## Managing Trial Availability

### Method 1: CLI Script
```bash
# Navigate to express-api directory
cd express-api

# Disable trial for a user
npm run manage-trial set-trial USER_ID false

# Grant promotional access (disables trial automatically)
npm run manage-trial grant USER_ID pro 30  # 30 days of pro access

# End promotional access (user goes to free, trial remains disabled)
npm run manage-trial end USER_ID

# Re-enable trial for a user
npm run manage-trial set-trial USER_ID true
```

### Method 2: Admin API
```bash
# Set trial availability
curl -X POST http://localhost:8081/admin/users/USER_ID/trial-availability \
  -H "X-Admin-Key: YOUR_ADMIN_KEY" \
  -H "Content-Type: application/json" \
  -d '{"trialAvailability": false}'

# Grant promotional access
curl -X POST http://localhost:8081/admin/users/USER_ID/promotional-access \
  -H "X-Admin-Key: YOUR_ADMIN_KEY" \
  -H "Content-Type: application/json" \
  -d '{"plan": "pro", "durationDays": 30}'

# End promotional access
curl -X DELETE http://localhost:8081/admin/users/USER_ID/promotional-access \
  -H "X-Admin-Key: YOUR_ADMIN_KEY"
```

### Method 3: Direct Database Update
```sql
-- Disable trial for a user
UPDATE users 
SET trial_availability = false 
WHERE id = 'USER_ID';

-- Grant promotional pro access for 30 days
UPDATE users 
SET 
  plan = 'pro',
  trial_availability = false,
  agent_limit = 10,
  concurrent_agent_limit = 1,
  trial_ends_at = NOW() + INTERVAL '30 days'
WHERE id = 'USER_ID';

-- End promotional access
UPDATE users 
SET 
  plan = 'free',
  agent_limit = 1,
  concurrent_agent_limit = 0,
  trial_availability = false
WHERE id = 'USER_ID';
```

## Use Case: Your Specific Scenario

For the customer who was manually bumped to pro and now needs to be downgraded:

1. **End their promotional access**:
   ```bash
   npm run manage-trial end USER_ID
   ```
   This will:
   - Set their plan to "free"
   - Keep trial_availability = false (no trial option)
   - Reset agent limits to free tier

2. **When they try to start an agent**:
   - They'll see "Please subscribe to start your agent"
   - Checkout button will say "Subscribe Now" (not "Start 5-Day Free Trial")
   - They'll go directly to paid checkout

3. **If you later want to give them trial access**:
   ```bash
   npm run manage-trial set-trial USER_ID true
   ```

## Implementation Details

### Files Modified
- `packages/db/src/schema/user/user-schema.ts` - Added trial_availability column
- `frontend/mutations/stripe/createTrialCheckout.ts` - Check trial availability
- `frontend/mutations/stripe/createDirectCheckout.ts` - New direct checkout function
- `frontend/features/agent/agent-checkout/agent-trial-checkout.tsx` - Dynamic button text
- `frontend/mutations/agent/checkAgentStartEligibility.ts` - Handle no-trial users
- `express-api/src/admin/updateUserTrialAvailability.ts` - Admin utilities
- `express-api/src/admin/admin-router.ts` - Admin API endpoints
- `express-api/scripts/manage-trial-availability.ts` - CLI management script

### Environment Variables
Add to your `.env` file:
```
ADMIN_API_KEY=your-secure-admin-key-here
```

## Testing

1. **Test promotional grant and removal**:
   ```bash
   # Grant 7-day pro access
   npm run manage-trial grant TEST_USER_ID pro 7
   
   # User should be able to use pro features
   # After 7 days or manually:
   npm run manage-trial end TEST_USER_ID
   
   # User should be on free plan, unable to start trial
   ```

2. **Test checkout flow**:
   - Create test user with trial_availability = false
   - Navigate to agent checkout page
   - Verify "Subscribe Now" button appears instead of trial
   - Verify checkout goes directly to payment

3. **Test agent start eligibility**:
   - User with trial_availability = false on free plan
   - Try to start agent
   - Should see appropriate non-trial error message

## Security Considerations
- Admin API requires authentication via `ADMIN_API_KEY`
- CLI scripts require direct database access
- All changes are logged for audit purposes
- Consider implementing rate limiting on admin endpoints

## Future Enhancements
- Admin UI for managing trial availability
- Bulk operations for multiple users
- Automated promotional period expiry handling
- Email notifications when promotional access ends
- Analytics dashboard for promotional access usage