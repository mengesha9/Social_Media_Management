# Stripe Monthly/Yearly Billing Implementation

## Overview
This document summarizes the implementation of monthly/yearly billing options with a 20% discount for yearly plans.

## Changes Made

### 1. Database Schema
- Added `billing_interval` enum column to `users` table with values: `monthly`, `yearly`
- Default value is `monthly`
- Migration file: `20250717000840_thankful_proteus.sql`

### 2. Environment Variables
Added the following new environment variables for yearly pricing:
- `NEXT_PUBLIC_STANDARD_YEARLY_PRICE_ID` - Stripe price ID for Standard yearly plan ($2,400/year)
- `NEXT_PUBLIC_PRO_YEARLY_PRICE_ID` - Stripe price ID for Pro yearly plan ($4,800/year)

### 3. Backend Updates

#### Express API
- Updated `createSubscription.ts` to:
  - Accept yearly price IDs
  - Detect billing interval from price ID
  - Store billing interval in database
  
- Updated `updateSubscription.ts` to:
  - Handle yearly price IDs
  - Update billing interval when plan changes

### 4. Frontend Updates

#### Stripe Client (`stripe-client.ts`)
- Added new checkout functions:
  - `createStandardYearlyCheckout()`
  - `createProYearlyCheckout()`
- Updated type definitions to support yearly plans

#### Trial Checkout Component
- Added billing interval toggle (Monthly/Yearly)
- Shows 20% discount badge on yearly option
- Displays pricing based on selected interval:
  - Standard: $250/month or $2,400/year (save $600)
  - Pro: $500/month or $4,800/year (save $1,200)

#### Subscription View
- Added billing interval toggle for free plan users
- Shows current billing interval for existing subscribers
- Updated checkout flow to use appropriate price based on selection
- Added pricing display with savings information

### 5. Pricing Structure
- **Standard Plan**:
  - Monthly: $250/month ($3,000/year)
  - Yearly: $2,400/year (20% discount, save $600)
  
- **Pro Plan**:
  - Monthly: $500/month ($6,000/year)
  - Yearly: $4,800/year (20% discount, save $1,200)

## Setup Instructions

1. **Create Stripe Products/Prices**:
   - Create yearly price for Standard plan at $2,400/year
   - Create yearly price for Pro plan at $4,800/year
   - Note the price IDs

2. **Update Environment Variables**:
   ```bash
   NEXT_PUBLIC_STANDARD_YEARLY_PRICE_ID=price_xxx
   NEXT_PUBLIC_PRO_YEARLY_PRICE_ID=price_xxx
   ```

3. **Apply Database Migration**:
   ```bash
   cd packages/db
   npx drizzle-kit generate
   pnpm build
   cd ../../
   supabase migration up
   ```

## Testing Checklist
- [ ] Monthly checkout for Standard plan
- [ ] Yearly checkout for Standard plan (verify $2,400 price)
- [ ] Monthly checkout for Pro plan
- [ ] Yearly checkout for Pro plan (verify $4,800 price)
- [ ] Billing interval displays correctly in subscription view
- [ ] Plan upgrades/downgrades work with both intervals
- [ ] Trial checkout with yearly selection
- [ ] Webhook handlers process yearly subscriptions correctly

## Future Enhancements
- Add ability to switch between monthly/yearly for existing subscribers
- Implement proration when switching billing intervals
- Add annual billing reminders
- Consider additional discounts for multi-year commitments