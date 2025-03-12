"use server"

import Stripe from "stripe"

const stripeSecretKey = process.env.STRIPE_SK!

if (!stripeSecretKey) {
  throw new Error("STRIPE_SECRET_KEY is not set")
}

const stripe = new Stripe(stripeSecretKey)

interface CheckoutData {
  email: string
  type: "hourly" | "monthly"
  redirectUrl: string
  cancelUrl: string
  currentSubscriptionId?: string
}

type LineItem = {
  price?: string
  quantity?: number
  price_data?: {
    currency: string
    product_data: {
      name: string
      description?: string
    }
    unit_amount: number
    tax_behavior?: "exclusive" | "inclusive" | "unspecified"
  }
}

async function getSubscriptionUsage(subscriptionId: string): Promise<number> {
  const subscription = await stripe.subscriptions.retrieve(subscriptionId)
  const subscriptionItem = subscription.items.data[0]

  // Get current period usage
  const now = Math.floor(Date.now() / 1000)
  const startOfPeriod = subscription.current_period_start

  const usage = await stripe.invoices.retrieveUpcoming({
    customer: subscription.customer as string,
    subscription: subscriptionId,
    subscription_items: [
      {
        id: subscriptionItem.id,
        clear_usage: false,
      },
    ],
  })

  // Get the usage from the upcoming invoice
  const usageLineItem = usage.lines.data.find(
    (line) => line.subscription_item === subscriptionItem.id
  )

  return usageLineItem?.quantity || 0
}

export async function checkout(data: string) {
  const parsedData = JSON.parse(data) as CheckoutData

  // Calculate proration amount if upgrading from hourly to monthly
  let prorationCoupon: string | undefined
  if (parsedData.type === "monthly" && parsedData.currentSubscriptionId) {
    try {
      // First, cancel the current subscription at period end
      await stripe.subscriptions.update(parsedData.currentSubscriptionId, {
        cancel_at_period_end: true,
      })

      const minutesUsed = await getSubscriptionUsage(
        parsedData.currentSubscriptionId
      )
      const minuteRate = 0.28333 // $17/hour = $0.28333/minute
      const usageCost = minuteRate * minutesUsed
      const baseFee = 50
      const prorationAmount = Math.round((baseFee + usageCost) * 100) // Amount in cents

      // Create a one-time coupon for the proration amount
      const coupon = await stripe.coupons.create({
        amount_off: prorationAmount,
        currency: "usd",
        name: "Existing Usage Credit",
        max_redemptions: 1,
        duration: "once",
      })

      prorationCoupon = coupon.id
    } catch (error) {
      console.error("Error calculating proration:", error)
      // Continue with the upgrade without proration if there's an error
    }
  }

  const session = await stripe.checkout.sessions.create({
    success_url: parsedData.redirectUrl,
    cancel_url: parsedData.cancelUrl,
    mode: "subscription",
    line_items: [
      {
        price:
          parsedData.type === "hourly"
            ? "price_1R1LQ3FfI2kt71w5GrJd61sY"
            : "price_1QpI9kFfI2kt71w5oQnT28Gp",
        quantity: parsedData.type === "hourly" ? undefined : 1,
      },
    ],
    customer_email: parsedData.email,
    ...(prorationCoupon && {
      discounts: [
        {
          coupon: prorationCoupon,
        },
      ],
    }),
  })

  return JSON.stringify(session)
}

export async function cancelSubscription(subscriptionId: string) {
  const subscription = await stripe.subscriptions.retrieve(subscriptionId)
  await stripe.subscriptions.cancel(subscriptionId)
  return JSON.stringify(subscription)
}
