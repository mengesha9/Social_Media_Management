"use client"
import React from "react"
import { UserInfo } from "@/lib/database/user/getUserInfo"
import { Button } from "@/components/ui/button"
import {
  addAdditionalAgent,
  cancelHourlyPlan,
  cancelMonthlyPlan,
  cancelSubscription,
  createHourlyCheckout,
  createMonthlyCheckout,
  renewSubscription,
} from "@/features/stripe/STRIPE_TEMP"
import Stripe from "stripe"
import { loadStripe } from "@stripe/stripe-js"
import { toast } from "@/hooks/use-toast"

const stripePk = process.env.NEXT_PUBLIC_STRIPE_PK!

const PRICE_IDS = {
  MONTHLY: process.env.NEXT_PUBLIC_MONTHLY_PRICE_ID!,
  HOURLY: process.env.NEXT_PUBLIC_HOURLY_PRICE_ID!,
  ADDITIONAL_AGENT: process.env.NEXT_PUBLIC_ADDITIONAL_AGENT_PRICE_ID!,
}

export default function Client({ user }: { user: UserInfo }) {
  const handleUpgradeToMonthly = async () => {
    const session = JSON.parse(
      await createMonthlyCheckout()
    ) as Stripe.Checkout.Session
    console.log(session)
    const stripe = await loadStripe(stripePk)
    if (!stripe) {
      toast({
        title: "Failed to load Stripe",
        description: "Please try again later",
        variant: "destructive",
      })
      return
    }
    const res = await stripe.redirectToCheckout({
      sessionId: session.id,
    })
    if (res?.error) {
      toast({
        title: "An unknown error occurred",
        description: res.error.message || "Please try again later",
        variant: "destructive",
      })
    }
  }
  const handleUpgradeToHourly = async () => {
    const session = JSON.parse(
      await createHourlyCheckout()
    ) as Stripe.Checkout.Session
    console.log(session)
    const stripe = await loadStripe(stripePk)
    if (!stripe) {
      toast({
        title: "Failed to load Stripe",
        description: "Please try again later",
        variant: "destructive",
      })
      return
    }
    const res = await stripe.redirectToCheckout({
      sessionId: session.id,
    })
    if (res?.error) {
      toast({
        title: "An unknown error occurred",
        description: res.error.message || "Please try again later",
        variant: "destructive",
      })
    }
  }
  const handleCancelHourly = async () => {
    const session = JSON.parse(
      await cancelHourlyPlan()
    ) as Stripe.Checkout.Session
    console.log(session)
  }

  const handleCancelMonthly = async () => {
    const session = JSON.parse(
      await cancelMonthlyPlan()
    ) as Stripe.Checkout.Session
    console.log(session)
  }

  const handleAddAdditionalAgent = async () => {
    const session = JSON.parse(
      await addAdditionalAgent()
    ) as Stripe.Checkout.Session
    console.log(session)
    const stripe = await loadStripe(stripePk)
    if (!stripe) {
      toast({
        title: "Failed to load Stripe",
        description: "Please try again later",
        variant: "destructive",
      })
      return
    }
    const res = await stripe.redirectToCheckout({
      sessionId: session.id,
    })
    if (res?.error) {
      toast({
        title: "An unknown error occurred",
        description: res.error.message || "Please try again later",
        variant: "destructive",
      })
    }
  }

  const handleRenewSubscription = async (subscriptionID: string) => {
    await renewSubscription(subscriptionID)
  }

  const handleCancelSubscription = async (subscriptionID: string) => {
    await cancelSubscription(subscriptionID)
  }

  return (
    <>
      <p>Your current plan: {user.plan}</p>
      <div className="flex gap-4">
        {user.plan === "free" && (
          <>
            <Button onClick={() => handleUpgradeToHourly()}>
              Upgrade to Hourly
            </Button>
            <Button onClick={() => handleUpgradeToMonthly()}>
              Upgrade to Monthly
            </Button>
          </>
        )}
        {user.plan === "hourly" && (
          <>
            <Button onClick={() => handleCancelHourly()}>Cancel Hourly</Button>
            <Button onClick={() => handleUpgradeToMonthly()}>
              Upgrade to Monthly
            </Button>
          </>
        )}
        {user.plan === "monthly" && (
          <>
            <Button onClick={() => handleCancelMonthly()}>
              Cancel Monthly
            </Button>
            <Button onClick={() => handleAddAdditionalAgent()}>
              Add Additional Agent
            </Button>
          </>
        )}
      </div>
      <div className="flex flex-col gap-4">
        <p>Your current subscriptions:</p>
        {user.subscriptions.map((subscription) => (
          <div key={subscription.id}>
            <p>Subscription Status: {subscription.subscriptionStatus}</p>
            <p>
              Subscription Item:{" "}
              {subscription.priceId === PRICE_IDS.ADDITIONAL_AGENT
                ? "Additional Agent"
                : "Monthly"}
            </p>
            <p>
              Subscription ends at:{" "}
              {new Date(subscription.periodEnd).toLocaleString()}
            </p>
            <p>Subscription ID: {subscription.subscriptionId}</p>
            {subscription.subscriptionStatus === "canceled" ? (
              <Button
                onClick={() =>
                  handleRenewSubscription(subscription.subscriptionId)
                }
              >
                Renew it
              </Button>
            ) : (
              <Button
                onClick={() =>
                  handleCancelSubscription(subscription.subscriptionId)
                }
              >
                Cancel it
              </Button>
            )}
          </div>
        ))}
      </div>
      <div className="flex gap-4">
        <Button>Validate plan</Button>
      </div>
    </>
  )
}
