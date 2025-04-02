/**
 * Types of plans available in the system
 */
export enum PlanType {
  STARTER = "starter",  // Free starter plan
  HOURLY = "basic",     // Hourly billing (Basic plan)
  MONTHLY = "growth",   // Monthly billing (Growth plan)
}

/**
 * Plan details containing all information about a subscription plan
 */
export interface PlanDetails {
  plan: string
  type: PlanType
  agents: number
  planDetails: Array<{
    id: string
    name: string
    email: string
    renewalDate: Date
  }>
  templates?: {
    count: number
    limit: number
    details?: Array<{
      id: string
      name: string
      createdAt: Date
      lastUsed?: Date
    }>
  }
  stats: {
    totalCost: number
    totalSaved: number
    averageResponseTime: number
    totalChats: number
    hoursUsed?: number
    hoursLimit?: number
    currentMonthUsage?: number
    nextBillingAmount?: number
    usagePercentage?: number
  }
  nextPaymentDate: Date
  testimonial: string[]
  email?: string
  customerId?: string
  subscriptionId?: string
}

/**
 * Parameters for Stripe checkout
 */
export interface SubscriptionCheckoutParams {
  email: string
  type: "hourly" | "monthly"
  currentSubscriptionId?: string
  currentCustomerId?: string
  redirectUrl: string
  cancelUrl: string
} 