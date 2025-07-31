# Stripe Migration Requirements

## Required Stripe Configuration

To complete the migration to the new pricing structure, you need to create the following in your Stripe dashboard:

### 1. Create New Price IDs

You need to create two new subscription products/prices in Stripe:

#### Standard Plan ($250/month)
- **Price**: $250/month
- **Features**:
  - 1 Platform only
  - Limited actions (no scheduling)
  - 5 Images per month
  - No action customizability
  - Digital Twin with RL
  - Full Twin Customization

#### Pro Plan ($350/month)
- **Price**: $350/month initially
- **Features**:
  - 1 Platform
  - Unlimited actions
  - AI scheduling
  - Unlimited images
  - Hands-off mode
  - Additional agents at $350/month each
  - Slack Connect
  - Digital Twin with RL
  - Full Twin Customization

### 2. Environment Variables to Add

Once you've created the products in Stripe, add these environment variables:

```env
# New Price IDs
NEXT_PUBLIC_STANDARD_PRICE_ID=price_xxxxxxxxxxxxx
NEXT_PUBLIC_PRO_PRICE_ID=price_xxxxxxxxxxxxx

# Keep the old one for legacy support
NEXT_PUBLIC_MONTHLY_PRICE_ID=price_xxxxxxxxxxxxx
```

### 3. Additional Agent Pricing

For Pro users who want additional agents beyond the first one, you'll need to handle this separately. Consider either:
- Creating a separate "Additional Agent" product at $350/month
- Using Stripe's quantity-based pricing

### 4. Database Migration

Run the generated migration to update the user_plans enum:

```bash
cd /Users/mattgacek/Desktop/squib-v2/Squib
supabase migration up
```

### 5. Trial Configuration

Both plans include a 7-day free trial. This is already configured in the code with:
```typescript
subscription_data: {
  trial_period_days: 7,
}
```

### 6. Feature Flags

The different features between Standard and Pro plans will need to be enforced in your application logic:

- **Standard Plan Limitations**:
  - Can only have 1 platform
  - No scheduling features
  - Limited to 5 images/month
  - No action customizability
  - No Slack Connect

- **Pro Plan Features**:
  - All features enabled
  - Can add multiple agents (each at $350/month)
  - Slack Connect access

### 7. Testing Checklist

Before going live:
- [ ] Create test products in Stripe test mode
- [ ] Test Standard plan checkout flow
- [ ] Test Pro plan checkout flow
- [ ] Test trial to paid conversion
- [ ] Test plan upgrades/downgrades
- [ ] Verify feature restrictions work correctly
- [ ] Test additional agent purchases for Pro users