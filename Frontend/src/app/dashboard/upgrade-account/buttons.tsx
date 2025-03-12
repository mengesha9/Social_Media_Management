"use client"
import { cancelSubscription, checkout } from "@/features/stripe/stripe"
import React, { useState } from "react"
import { Button } from "@/components/ui/button"
import { loadStripe, StripeCheckoutSession } from "@stripe/stripe-js"
import { useRouter } from "next/navigation"
export default function Buttons({
  plan,
  email,
  subscriptionId,
  hoursUsed,
}: {
  plan: string
  email: string
  subscriptionId: string
  hoursUsed: number
}) {
  const [error, setError] = useState<string | null>(null)

  const handleUpgradeToHourlyPlan = async () => {
    const session = await checkout(
      JSON.stringify({
        email: email,
        type: "hourly",
        redirectUrl: `${process.env.NEXT_PUBLIC_APP_URL}/dashboard/upgrade-account?success=true`,
        cancelUrl: `${process.env.NEXT_PUBLIC_APP_URL}/dashboard/upgrade-account?success=false`,
      })
    )
    const stripePk = process.env.NEXT_PUBLIC_STRIPE_PK!
    if (!stripePk) {
      setError("Stripe public key not found")
      return
    }
    const stripe = await loadStripe(stripePk)
    if (!stripe) {
      setError("Failed to load Stripe")
      return
    }
    const parsedResponse = JSON.parse(session) as StripeCheckoutSession
    const res = await stripe.redirectToCheckout({
      sessionId: parsedResponse.id,
    })
    if (res?.error) {
      setError(res.error.message || "An unknown error occurred")
    }
  }

  const handleUpgradeToMonthlyPlan = async () => {
    const session = await checkout(
      JSON.stringify({
        email: email,
        type: "monthly",
        redirectUrl: `${process.env.NEXT_PUBLIC_APP_URL}/dashboard/upgrade-account`,
        cancelUrl: `${process.env.NEXT_PUBLIC_APP_URL}/dashboard/upgrade-account`,
        currentSubscriptionId: plan === "hourly" ? subscriptionId : undefined,
      })
    )
    const stripePk = process.env.NEXT_PUBLIC_STRIPE_PK!
    if (!stripePk) {
      setError("Stripe public key not found")
      return
    }
    const stripe = await loadStripe(stripePk)
    if (!stripe) {
      setError("Failed to load Stripe")
      return
    }
    const parsedResponse = JSON.parse(session) as StripeCheckoutSession
    const res = await stripe.redirectToCheckout({
      sessionId: parsedResponse.id,
    })
    if (res?.error) {
      setError(res.error.message || "An unknown error occurred")
    }
  }

  const handleCancelSubscription = async () => {
    await cancelSubscription(subscriptionId)
  }
  return (
    <>
      {error && <p className="text-red-500">{error}</p>}
      <p>Hours used: {hoursUsed}</p>
      {plan === "free" && (
        <div className="flex gap-2">
          <Button variant="outline" onClick={handleUpgradeToHourlyPlan}>
            Upgrade to hourly plan
          </Button>
          <Button variant="outline" onClick={handleUpgradeToMonthlyPlan}>
            Upgrade to monthly plan
          </Button>
        </div>
      )}
      {plan === "hourly" && (
        <div className="flex gap-2">
          <Button variant="outline" onClick={handleUpgradeToMonthlyPlan}>
            Upgrade to monthly plan
          </Button>
          <Button variant="outline" onClick={handleCancelSubscription}>
            Cancel subscription
          </Button>
        </div>
      )}
      {plan === "monthly" && (
        <div className="flex gap-2">
          <Button variant="outline" onClick={handleCancelSubscription}>
            Cancel subscription
          </Button>
        </div>
      )}
    </>
  )
}
