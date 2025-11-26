import { CustomerRetrieveBillingResponse } from "@flowglad/node/resources/customers"

export type Subscription = CustomerRetrieveBillingResponse.StandardSubscriptionDetails

export type SubscriptionAdjustment = {
  timing: "immediately" | "at_end_of_current_billing_period"
  newSubscriptionItems: Array<{
    subscriptionId: string
    addedDate: number // epoch ms
    priceId: string
    unitPrice: number // positive integer
    quantity: number
    type: "static"
    name?: string
    metadata?: { [key: string]: string | number | boolean }
  }>
  prorateCurrentBillingPeriod: boolean
}
