import Stripe from "stripe"

export interface ValidationResult {
  isValid: boolean
  error?: string
  warnings?: string[]
}

export function validateSubscriptionStatus(subscription: Stripe.Subscription): ValidationResult {
  const warnings: string[] = []
  
  // Define valid statuses for different operations
  const activeStatuses = ["active", "trialing"]
  const pendingStatuses = ["incomplete", "past_due"]
  const terminalStatuses = ["canceled", "incomplete_expired", "unpaid", "paused"]
  
  // Check if subscription is in a terminal state
  if (terminalStatuses.includes(subscription.status)) {
    return {
      isValid: false,
      error: `Subscription is in terminal state: ${subscription.status}`,
    }
  }
  
  // Warn about pending statuses
  if (pendingStatuses.includes(subscription.status)) {
    warnings.push(`Subscription in pending state: ${subscription.status}. Payment may be required.`)
  }
  
  // Check for missing critical fields
  if (!subscription.customer) {
    return {
      isValid: false,
      error: "Subscription missing customer information",
    }
  }
  
  if (!subscription.items?.data?.length) {
    return {
      isValid: false,
      error: "Subscription has no items",
    }
  }
  
  // Check trial status consistency
  if (subscription.status === "trialing" && !subscription.trial_end) {
    warnings.push("Trial subscription missing trial_end date")
  }
  
  // Check for cancel_at_period_end
  if (subscription.cancel_at_period_end) {
    warnings.push("Subscription set to cancel at period end")
  }
  
  return {
    isValid: true,
    warnings: warnings.length > 0 ? warnings : undefined,
  }
}

export function extractCustomerId(customer: string | Stripe.Customer | Stripe.DeletedCustomer | null): string | null {
  if (!customer) return null
  
  if (typeof customer === "string") {
    return customer
  }
  
  if ("id" in customer && customer.id) {
    return customer.id
  }
  
  return null
}

export function calculateTrialEndDate(subscription: Stripe.Subscription): Date | null {
  if (subscription.trial_end) {
    return new Date(subscription.trial_end * 1000)
  }
  
  // Default to 5 days from now if trial_end is missing
  if (subscription.status === "trialing") {
    const endDate = new Date()
    endDate.setDate(endDate.getDate() + 5)
    return endDate
  }
  
  return null
}