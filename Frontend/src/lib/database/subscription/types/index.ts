export type PlanName = "free" | "basic" | "growth"

export type Subscription = {
  id: string // The id of the subscription
  plan: string // The plan the user is subscribed to
  status: "subscribed" | "unsubscribed" // Subscribed means the user has an active subscription
  nextBillingDate?: string // The date of the next fee billing cycle ($2,000 / month or $50 fee)
  totalAgents?: number // The total number of agents the user has
  runningAgents?: number // The number of agents the user is currently running
  weeklyUsageHours?: number // The number of hours the user has used the agents within the weekly billing cycle
  invoice?: Invoice // The invoice of the current billing cycle
}

// export type Invoice = {
//   id: string // The id of the invoice
//   items: {
//     id: string // The id of the item
//     name: string // The name of the item
//     quantity: number // The quantity of the item
//     price: number // The price of the item
//     billingDate: string // The date of the billing cycle
//   }[]
// }

export type Invoice = {
  type: "hourly" | "monthly" | "free"
  items: {
    subscriptionId: string
    period_end: Date
    description: string
    amount: number
    quantity: number
  }[]
}
