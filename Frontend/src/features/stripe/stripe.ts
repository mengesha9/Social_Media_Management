"use server"

import Stripe from "stripe"

const stripeSecretKey = process.env.STRIPE_SK!

if (!stripeSecretKey) {
  throw new Error("STRIPE_SECRET_KEY is not set")
}

const stripe = new Stripe(stripeSecretKey)

interface CheckoutData {
  email: string
  priceId: string
  redirectUrl: string
  cancelUrl: string
}

export async function checkout(data: string) {
  const parsedData = JSON.parse(data) as CheckoutData
  const session = await stripe.checkout.sessions.create({
    success_url: parsedData.redirectUrl,
    cancel_url: parsedData.cancelUrl,
    mode: "subscription",
    line_items: [{ price: parsedData.priceId, quantity: 1 }],
    customer_email: parsedData.email,
  })

  return JSON.stringify(session)
}
