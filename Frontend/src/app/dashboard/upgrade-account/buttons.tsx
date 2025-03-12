"use client"
import {
  addAdditionalAgent,
  cancelSubscription,
  checkout,
  removeAdditionalAgent,
  getRemainingDays,
} from "@/features/stripe/stripe"
import React, { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { loadStripe, StripeCheckoutSession } from "@stripe/stripe-js"
import { useRouter } from "next/navigation"

interface ExpiringSubscription {
  type: "main" | "agent"
  daysRemaining: number
}

export default function Buttons({
  plan,
  email,
  subscriptionId,
  hoursUsed,
  agentLimit,
  activeAgents,
  subscriptions,
}: {
  plan: string
  email: string
  subscriptionId: string
  hoursUsed: number
  agentLimit: number
  activeAgents: number
  subscriptions: Array<{
    id: string
    priceId: string
    canceledAt: Date | null
    endAt: Date | null
  }>
}) {
  const [error, setError] = useState<string | null>(null)
  const [expiringSubscriptions, setExpiringSubscriptions] = useState<
    ExpiringSubscription[]
  >([])
  const router = useRouter()

  useEffect(() => {
    const checkExpiringSubscriptions = async () => {
      const expiring: ExpiringSubscription[] = []

      for (const sub of subscriptions) {
        if (sub.canceledAt && sub.endAt) {
          const now = new Date()
          const end = new Date(sub.endAt)
          const daysRemaining = Math.ceil(
            (end.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
          )

          if (daysRemaining > 0) {
            expiring.push({
              type:
                sub.priceId === "price_1R1hQsFfI2kt71w5I2uZjimh"
                  ? "agent"
                  : "main",
              daysRemaining,
            })
          }
        }
      }

      setExpiringSubscriptions(expiring)
    }

    checkExpiringSubscriptions()
  }, [subscriptions])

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
    try {
      await cancelSubscription(subscriptionId)
      router.refresh()
    } catch (err: any) {
      setError(
        err.message || "An error occurred while canceling the subscription"
      )
    }
  }

  const mainSubscriptionExpiring = expiringSubscriptions.find(
    (s) => s.type === "main"
  )
  const expiringAgents = expiringSubscriptions.filter((s) => s.type === "agent")

  return (
    <>
      {error && <p className="text-red-500">{error}</p>}
      {plan === "hourly" && <p>Hours used: {hoursUsed}</p>}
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
          {mainSubscriptionExpiring && (
            <div className="text-yellow-600">
              Your subscription has been canceled. You have{" "}
              {mainSubscriptionExpiring.daysRemaining} days remaining on your
              current plan.
            </div>
          )}
          {expiringAgents.length > 0 && (
            <div className="text-yellow-600">
              {expiringAgents.length === 1
                ? `You have 1 additional agent subscription expiring in ${expiringAgents[0].daysRemaining} days.`
                : `You have ${expiringAgents.length} additional agent subscriptions expiring in ${expiringAgents.map((a) => a.daysRemaining).join(", ")} days.`}
            </div>
          )}
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={handleAddAgent}
              disabled={mainSubscriptionExpiring !== undefined}
            >
              Add additional agent ($750/month)
            </Button>
            {agentLimit > 1 && (
              <Button
                variant="outline"
                onClick={handleRemoveAgent}
                disabled={mainSubscriptionExpiring !== undefined}
              >
                Remove additional agent
              </Button>
            )}
            <Button
              variant="outline"
              onClick={handleCancelSubscription}
              disabled={mainSubscriptionExpiring !== undefined}
            >
              Cancel subscription
            </Button>
          </div>
        </div>
      )}
    </>
  )
}
