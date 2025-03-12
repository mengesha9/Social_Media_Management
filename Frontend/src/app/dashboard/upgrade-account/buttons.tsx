"use client"
import {
  addAdditionalAgent,
  cancelSubscription,
  checkout,
  removeAdditionalAgent,
} from "@/features/stripe/stripe"
import React, { useState } from "react"
import { Button } from "@/components/ui/button"
import { loadStripe, StripeCheckoutSession } from "@stripe/stripe-js"
import { useRouter } from "next/navigation"

export default function Buttons({
  plan,
  email,
  subscriptionId,
  hoursUsed,
  agentLimit,
  activeAgents,
}: {
  plan: string
  email: string
  subscriptionId: string
  hoursUsed: number
  agentLimit: number
  activeAgents: number
}) {
  const [error, setError] = useState<string | null>(null)
  const router = useRouter()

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

  const handleAddAgent = async () => {
    const session = await addAdditionalAgent(
      JSON.stringify({
        email: email,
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

  const handleRemoveAgent = async () => {
    try {
      if (agentLimit <= 1) {
        setError("Cannot remove your last agent")
        return
      }

      await removeAdditionalAgent(
        JSON.stringify({
          email: email,
        })
      )

      // Refresh the page to show updated agent count
      router.refresh()
    } catch (err: any) {
      setError(err.message || "An unknown error occurred")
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
        <div className="flex gap-2 flex-col">
          <div className="flex items-center justify-between">
            <span>Current agent limit: {agentLimit}</span>
            <span>Active agents: {activeAgents}</span>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={handleAddAgent}>
              Add additional agent ($750/month)
            </Button>
            {agentLimit > 1 && (
              <Button variant="outline" onClick={handleRemoveAgent}>
                Remove additional agent
              </Button>
            )}
            <Button variant="outline" onClick={handleCancelSubscription}>
              Cancel subscription
            </Button>
          </div>
        </div>
      )}
    </>
  )
}
