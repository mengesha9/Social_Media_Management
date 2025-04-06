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
