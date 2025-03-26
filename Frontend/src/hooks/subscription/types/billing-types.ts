/**
 * Usage statistics for a subscription
 */
export interface Stats {
  totalCost: number          // Total cost of the subscription
  totalSaved: number         // Amount saved compared to other plans
  averageResponseTime: number // Average response time in seconds
  totalChats: number         // Total number of chat interactions
  hoursUsed?: number         // Hours used for hourly billing
  hoursLimit?: number        // Hours limit for the subscription (0 for unlimited)
  
  // Billing information
  currentMonthUsage?: number // Usage for the current billing period in dollars
  nextBillingAmount?: number // Estimated amount for the next billing cycle
  usagePercentage?: number   // Percentage of usage relative to limit
}

/**
 * Represents a period of hourly usage
 */
export interface UsagePeriod {
  startDate: Date
  endDate: Date
  amount: number
  hours: number
  description: string
}

/**
 * Formatted hourly usage data for display
 */
export interface FormattedHourlyUsage {
  totalAmount: number
  currency: string
  periods: UsagePeriod[]
  cycleStartDate?: Date
  cycleEndDate?: Date
  isProrated: boolean
  averageDailyUsage: number
}

/**
 * Stripe invoice line item
 */
export interface StripeInvoiceLineItem {
  id?: string
  amount?: number
  description?: string | null
  period?: {
    start: number
    end: number
  }
}

/**
 * Stripe invoice data
 */
export interface StripeInvoice {
  id?: string
  amount_due?: number
  currency?: string
  lines?: {
    data: StripeInvoiceLineItem[]
  }
  total?: number
  period_start?: number
  period_end?: number
}

/**
 * Hourly usage data as returned from the API
 */
export interface HourlyUsage {
  amount_due: number
  currency: string
  lines: {
    data: {
      amount: number
      description: string
      period: {
        start: number
        end: number
      }
    }[]
  }
} 