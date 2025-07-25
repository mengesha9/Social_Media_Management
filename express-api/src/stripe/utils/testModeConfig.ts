/**
 * Configuration for handling Stripe test mode webhooks
 * This allows testing with Stripe CLI which generates random price IDs
 */

export const TEST_MODE_CONFIG = {
  // Enable test mode handling when using Stripe CLI
  // Only enable when explicitly set, not just in development
  enableTestMode: process.env.STRIPE_TEST_MODE === "true",
  
  // Default test user for webhook testing
  testCustomerId: process.env.STRIPE_TEST_CUSTOMER_ID || "test_customer",
  
  // Map test price patterns to plan types
  testPriceMapping: {
    // Any price ID starting with "price_" in test mode maps to a plan
    defaultPlan: "pro",
    defaultBillingInterval: "monthly" as const,
    defaultAgentLimit: 10,
  },
  
  // Test user configuration
  testUser: {
    email: process.env.STRIPE_TEST_USER_EMAIL || "test@example.com",
    fullName: "Test User",
  }
}

/**
 * Determine plan type from price ID in test mode
 * Falls back to Pro plan for any unknown price ID
 */
export function getTestPlanFromPrice(priceId: string): {
  planType: "standard" | "pro"
  billingInterval: "monthly" | "yearly"
} {
  // In test mode, we'll infer plan from price metadata or use defaults
  if (priceId.includes("standard")) {
    return { planType: "standard", billingInterval: "monthly" }
  }
  if (priceId.includes("yearly")) {
    return { planType: "pro", billingInterval: "yearly" }
  }
  
  // Default to pro monthly for test webhooks
  return { 
    planType: TEST_MODE_CONFIG.testPriceMapping.defaultPlan as "pro",
    billingInterval: TEST_MODE_CONFIG.testPriceMapping.defaultBillingInterval
  }
}