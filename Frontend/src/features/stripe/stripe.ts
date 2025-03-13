"use server"

import { UserInfo } from "@/lib/database/user/getUserInfo"
import Stripe from "stripe"

const stripeSecretKey = process.env.STRIPE_SK!

if (!stripeSecretKey) {
  throw new Error("STRIPE_SECRET_KEY is not set")
}

const stripe = new Stripe(stripeSecretKey)

// Price IDs for different subscription types
const PRICE_IDS = {
  MONTHLY: process.env.NEXT_PUBLIC_MONTHLY_PRICE_ID!,
  HOURLY: process.env.NEXT_PUBLIC_HOURLY_PRICE_ID!,
  ADDITIONAL_AGENT: process.env.NEXT_PUBLIC_ADDITIONAL_AGENT_PRICE_ID!,
}

interface CheckoutData {
  email: string
  type: "hourly" | "monthly"
  redirectUrl: string
  cancelUrl: string
  currentSubscriptionId?: string
  currentCustomerId?: string
}

export const getHourlyUserInvoice = async (subscriptionId: string) => {
  const stripe = new Stripe(process.env.STRIPE_SK!, {
    apiVersion: "2025-02-24.acacia",
  })
  if (!stripe) {
    return { data: null, error: "Stripe not found" }
  }

  const invoice = await stripe.invoices.retrieveUpcoming({
    subscription: subscriptionId,
  })

  if (!invoice) {
    return { data: null, error: "Invoice not found" }
  }

  return { data: invoice, error: null }
}

export async function addAdditionalAgent(data: string) {
  const parsedData = JSON.parse(data) as {
    email: string
    customerId: string | null
    redirectUrl: string
    cancelUrl: string
  }

  const session = await stripe.checkout.sessions.create({
    customer: parsedData.customerId || undefined,
    customer_email: parsedData.customerId ? undefined : parsedData.email,
    success_url: parsedData.redirectUrl,
    cancel_url: parsedData.cancelUrl,
    mode: "subscription",
    line_items: [
      {
        price: PRICE_IDS.ADDITIONAL_AGENT,
        quantity: 1,
      },
    ],
  })

  return JSON.stringify(session)
}

export async function removeAdditionalAgent(data: string) {
  const parsedData = JSON.parse(data) as {
    subscriptionId: string
  }

  // Cancel the most recent additional agent subscription
  await stripe.subscriptions.cancel(parsedData.subscriptionId)

  return JSON.stringify({ success: true })
}

export async function checkout(data: string) {
  const parsedData = JSON.parse(data) as CheckoutData

  // Calculate proration amount if upgrading from hourly to monthly
  let prorationCoupon: string | undefined
  if (parsedData.type === "monthly" && parsedData.currentSubscriptionId) {
    try {
      const invoice = await getHourlyUserInvoice(
        parsedData.currentSubscriptionId!
      )
      if (invoice.error) {
        throw new Error(invoice.error)
      }
      const costIncurred = invoice.data?.lines.data.reduce(
        (acc, line) => acc + line.amount,
        0
      )
      if (!costIncurred) {
        throw new Error("Cost incurred not found")
      }

      // Create a one-time coupon for the proration amount
      const coupon = await stripe.coupons.create({
        amount_off: costIncurred,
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
    customer: parsedData.currentCustomerId || undefined,
    customer_email: parsedData.currentCustomerId ? undefined : parsedData.email,
    mode: "subscription",
    line_items: [
      {
        price:
          parsedData.type === "hourly" ? PRICE_IDS.HOURLY : PRICE_IDS.MONTHLY,
        quantity: parsedData.type === "hourly" ? undefined : 1,
      },
    ],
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

export async function cancelHourly(subscriptionId: string) {
  await stripe.invoices.create({
    customer: (await stripe.subscriptions.retrieve(subscriptionId))
      .customer as string,
    subscription: subscriptionId,
    auto_advance: true, // Automatically finalize and pay the invoice
  })

  await stripe.subscriptions.cancel(subscriptionId)
}
