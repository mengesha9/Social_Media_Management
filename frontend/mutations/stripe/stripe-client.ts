"use client"

import { toast } from "@/utils/toast"
import { createSubscriptionCheckout } from "./stripe-server"
import { loadStripe } from "@stripe/stripe-js"

type PlanType = "STANDARD" | "PRO" | "STANDARD_YEARLY" | "PRO_YEARLY"
type BillingInterval = "monthly" | "yearly"

const createCheckout = async (
  planType: PlanType,
  redirectBase = "/onboarding/checkout/success",
  rejectBase = "/dashboard/agents",
) => {
  try {
    const { data, error } = JSON.parse(
      await createSubscriptionCheckout(planType, redirectBase, rejectBase),
    )
    if (error || !data) {
      console.error("Failed to create stripe checkout session: ", error)
      toast({
        title: "Failed to checkout",
        description: "Please try again later",
        variant: "destructive",
      })
      return { data: null, error: "Failed to checkout" }
    }

    const stripePk = process.env.NEXT_PUBLIC_STRIPE_PK
    if (!stripePk) {
      console.error("NEXT_PUBLIC_STRIPE_PK is not set")
      toast({
        title: "Failed to checkout",
        description: "Please try again later",
        variant: "destructive",
      })
      return { data: null, error: "Failed to checkout" }
    }

    const stripe = await loadStripe(stripePk)
    if (!stripe) {
      console.error("Failed to load stripe")
      toast({
        title: "Failed to checkout",
        description: "Please try again later",
        variant: "destructive",
      })
      return { data: null, error: "Failed to checkout" }
    }
    const res = await stripe.redirectToCheckout({
      sessionId: data.id,
    })
    if (res?.error) {
      return { data: null, error: res.error.message }
    }
    return { data: res, error: null }
  } catch (error) {
    console.error("Failed to checkout", error)
    toast({
      title: "Failed to checkout",
      description: "Please try again later",
      variant: "destructive",
    })
    return { data: null, error: "Failed to checkout" }
  }
}

// Export specific checkout functions for each plan
export const createStandardCheckout = async (
  redirectBase = "/onboarding/checkout/success",
  rejectBase = "/dashboard/agents",
) => {
  return createCheckout("STANDARD", redirectBase, rejectBase)
}

export const createProCheckout = async (
  redirectBase = "/onboarding/checkout/success",
  rejectBase = "/dashboard/agents",
) => {
  return createCheckout("PRO", redirectBase, rejectBase)
}

export const createStandardYearlyCheckout = async (
  redirectBase = "/onboarding/checkout/success",
  rejectBase = "/dashboard/agents",
) => {
  return createCheckout("STANDARD_YEARLY", redirectBase, rejectBase)
}

export const createProYearlyCheckout = async (
  redirectBase = "/onboarding/checkout/success",
  rejectBase = "/dashboard/agents",
) => {
  return createCheckout("PRO_YEARLY", redirectBase, rejectBase)
}

// Legacy function for backward compatibility
export const createMonthlyCheckout = async (
  redirectBase = "/onboarding/checkout/success",
  rejectBase = "/dashboard/agents",
) => {
  // Default to PRO plan for legacy monthly subscriptions
  return createCheckout("PRO", redirectBase, rejectBase)
}
