"use client"

import { toast } from "@/utils/toast"
import { createSubscriptionCheckout } from "./stripe-server"
import { loadStripe } from "@stripe/stripe-js"

export const createMonthlyCheckout = async (
  redirectBase = "/onboarding/checkout/success",
  rejectBase = "/onboarding/checkout"
) => {
  try {
    const { data, error } = JSON.parse(
      await createSubscriptionCheckout("MONTHLY", redirectBase, rejectBase)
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
