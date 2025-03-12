"use server"

import Stripe from "stripe"

const stripeSecretKey = process.env.STRIPE_SK!

if (!stripeSecretKey) {
  throw new Error("STRIPE_SECRET_KEY is not set")
}

const stripe = new Stripe(stripeSecretKey)

// Price IDs for different subscription types
const PRICE_IDS = {
  MONTHLY: "price_1QpI9kFfI2kt71w5oQnT28Gp",
  HOURLY: "price_1R1LQ3FfI2kt71w5GrJd61sY",
  ADDITIONAL_AGENT: "price_1R1hQsFfI2kt71w5I2uZjimh",
}

interface CheckoutData {
  email: string
  type: "hourly" | "monthly"
  redirectUrl: string
  cancelUrl: string
  currentSubscriptionId?: string
}

async function getSubscriptionUsage(subscriptionId: string): Promise<number> {
  const subscription = await stripe.subscriptions.retrieve(subscriptionId)
  const subscriptionItem = subscription.items.data[0]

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

export async function addAdditionalAgent(data: string) {
  const parsedData = JSON.parse(data) as {
    email: string
    redirectUrl: string
    cancelUrl: string
  }

  const customers = await stripe.customers.list({
    email: parsedData.email,
    limit: 1,
  })

  const session = await stripe.checkout.sessions.create({
    success_url: parsedData.redirectUrl,
    cancel_url: parsedData.cancelUrl,
    mode: "subscription",
    line_items: [
      {
        price: PRICE_IDS.ADDITIONAL_AGENT,
        quantity: 1,
      },
    ],
    ...(customers.data.length > 0
      ? { customer: customers.data[0].id }
      : { customer_email: parsedData.email }),
  })

  return JSON.stringify(session)
}

export async function removeAdditionalAgent(data: string) {
  const parsedData = JSON.parse(data) as {
    email: string
  }

  // Find the customer
  const customers = await stripe.customers.list({
    email: parsedData.email,
    limit: 1,
  })

  if (customers.data.length === 0) {
    throw new Error("Customer not found")
  }

  // Get all subscriptions for the customer
  const subscriptions = await stripe.subscriptions.list({
    customer: customers.data[0].id,
  })

  // Find additional agent subscriptions
  const additionalAgentSubs = subscriptions.data.filter(
    (sub) => sub.items.data[0].price.id === PRICE_IDS.ADDITIONAL_AGENT
  )

  if (additionalAgentSubs.length === 0) {
    throw new Error("No additional agent subscriptions found")
  }

  // Cancel the most recent additional agent subscription
  await stripe.subscriptions.cancel(additionalAgentSubs[0].id)

  return JSON.stringify({ success: true })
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
          parsedData.type === "hourly" ? PRICE_IDS.HOURLY : PRICE_IDS.MONTHLY,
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
  // Get the main subscription and customer ID
  const subscription = await stripe.subscriptions.retrieve(subscriptionId)
  const customerId = subscription.customer as string

  // Get all subscriptions for this customer
  const subscriptions = await stripe.subscriptions.list({
    customer: customerId,
    status: "active",
  })

  // Set all active subscriptions to not renew at period end
  for (const sub of subscriptions.data) {
    await stripe.subscriptions.update(sub.id, {
      cancel_at_period_end: true,
    })
  }

  return JSON.stringify(subscription)
}

export async function getRemainingDays(
  subscriptionId: string
): Promise<number | null> {
  try {
    const subscription = await stripe.subscriptions.retrieve(subscriptionId)
    if (!subscription.cancel_at_period_end) {
      return null
    }

    const currentPeriodEnd = subscription.current_period_end * 1000 // Convert to milliseconds
    const now = Date.now()
    const remainingDays = Math.ceil(
      (currentPeriodEnd - now) / (1000 * 60 * 60 * 24)
    )
    return remainingDays > 0 ? remainingDays : 0
  } catch (error) {
    console.error("Error getting remaining days:", error)
    return null
  }
}
