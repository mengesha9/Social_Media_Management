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
}

export async function checkout(data: string) {
  const parsedData = JSON.parse(data) as CheckoutData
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
  })
  return JSON.stringify(session)
}

export async function cancelSubscription(subscriptionId: string) {
  const subscription = await stripe.subscriptions.retrieve(subscriptionId)
  await stripe.subscriptions.cancel(subscriptionId)
  return JSON.stringify(subscription)
}
