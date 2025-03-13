"use client"
import { Button } from "@/components/ui/button"
import {
  addAdditionalAgent,
  cancelHourly,
  cancelSubscription,
  checkout,
  removeAdditionalAgent,
} from "@/features/stripe/stripe"
import { useToast } from "@/hooks"
import { loadStripe, StripeCheckoutSession } from "@stripe/stripe-js"
import { useRouter } from "next/navigation"
import React, { useState } from "react"

const stripePk = process.env.NEXT_PUBLIC_STRIPE_PK!

export const UpgradeToHourlyButton = ({
  email,
  currentCustomerId,
}: {
  email: string
  currentCustomerId: string | null
}) => {
  const { toast } = useToast()
  const [isLoading, setIsLoading] = useState(false)
  const handleUpgradeToHourlyPlan = async () => {
    setIsLoading(true)
    const session = await checkout(
      JSON.stringify({
        email: email,
        type: "hourly",
        redirectUrl: `${process.env.NEXT_PUBLIC_APP_URL}/dashboard/settings?activePage=subscription&success=true&addition=hourly`,
        cancelUrl: `${process.env.NEXT_PUBLIC_APP_URL}/dashboard/settings?activePage=subscription&success=false`,
        currentCustomerId: currentCustomerId,
      })
    )
    if (!stripePk) {
      toast({
        title: "Stripe public key not found",
        description: "Please try again later",
        variant: "destructive",
      })
      return
    }
    const stripe = await loadStripe(stripePk)
    if (!stripe) {
      toast({
        title: "Failed to load Stripe",
        description: "Please try again later",
        variant: "destructive",
      })
      return
    }
    const parsedResponse = JSON.parse(session) as StripeCheckoutSession
    const res = await stripe.redirectToCheckout({
      sessionId: parsedResponse.id,
    })
    if (res?.error) {
      toast({
        title: "An unknown error occurred",
        description: res.error.message || "Please try again later",
        variant: "destructive",
      })
    }
    setIsLoading(false)
  }

  return (
    <Button
      onClick={handleUpgradeToHourlyPlan}
      variant={"outline"}
      loading={isLoading}
    >
      Checkout with Stripe
    </Button>
  )
}

export const UpgradeToMonthlyButton = ({
  email,
  currentSubscriptionId,
  currentCustomerId,
  userId,
}: {
  email: string
  currentSubscriptionId?: string
  currentCustomerId: string | null
  userId: string
}) => {
  const { toast } = useToast()
  const [isLoading, setIsLoading] = useState(false)
  const handleUpgradeToMonthly = async () => {
    setIsLoading(true)
    // get agent's status
    const agentRunningRes = await fetch(
      `${process.env.NEXT_PUBLIC_GO_API_URL}/user/agents/status?userId=${userId}`
    )
    if (!agentRunningRes.ok) {
      toast({
        title: "An unknown error occurred",
        description: "Please try again later",
        variant: "destructive",
      })
    }
    const agentRunningStatus = await agentRunningRes.json()
    if (agentRunningStatus.error) {
      toast({
        title: "An unknown error occurred",
        description: "Please try again later",
        variant: "destructive",
      })
    }
    if (agentRunningStatus.length > 0) {
      toast({
        title: "You have running agents",
        description: "Please stop all agents before upgrading",
      })
      setIsLoading(false)
      return
    }
    const session = await checkout(
      JSON.stringify({
        email: email,
        type: "monthly",
        redirectUrl: `${process.env.NEXT_PUBLIC_APP_URL}/dashboard/settings?activePage=subscription&success=true&addition=monthly`,
        cancelUrl: `${process.env.NEXT_PUBLIC_APP_URL}/dashboard/settings?activePage=subscription&success=false`,
        currentSubscriptionId: currentSubscriptionId,
        currentCustomerId: currentCustomerId,
      })
    )
    const stripePk = process.env.NEXT_PUBLIC_STRIPE_PK!
    if (!stripePk) {
      toast({
        title: "Stripe public key not found",
        description: "Please try again later",
        variant: "destructive",
      })
      return
    }
    const stripe = await loadStripe(stripePk)
    if (!stripe) {
      toast({
        title: "Failed to load Stripe",
        description: "Please try again later",
        variant: "destructive",
      })
      return
    }
    const parsedResponse = JSON.parse(session) as StripeCheckoutSession
    const res = await stripe.redirectToCheckout({
      sessionId: parsedResponse.id,
    })
    if (res?.error) {
      toast({
        title: "An unknown error occurred",
        description: res.error.message || "Please try again later",
        variant: "destructive",
      })
    }
    setIsLoading(false)
  }
  return (
    <Button onClick={handleUpgradeToMonthly} loading={isLoading}>
      Upgrade to Monthly
    </Button>
  )
}

export const IncreaseAgentLimitButton = ({
  email,
  customerId,
}: {
  email: string
  customerId: string | null
}) => {
  const [isLoading, setIsLoading] = useState(false)
  const { toast } = useToast()

  const handleIncreaseAgentLimit = async () => {
    setIsLoading(true)
    const session = await addAdditionalAgent(
      JSON.stringify({
        email: email,
        customerId: customerId,
        redirectUrl: `${process.env.NEXT_PUBLIC_APP_URL}/dashboard/settings?activePage=subscription&success=true&addition=agent`,
        cancelUrl: `${process.env.NEXT_PUBLIC_APP_URL}/dashboard/settings?activePage=subscription&success=false`,
      })
    )
    const stripePk = process.env.NEXT_PUBLIC_STRIPE_PK!
    if (!stripePk) {
      toast({
        title: "Stripe public key not found",
        description: "Please try again later",
        variant: "destructive",
      })
      return
    }
    const stripe = await loadStripe(stripePk)
    if (!stripe) {
      toast({
        title: "Failed to load Stripe",
        description: "Please try again later",
        variant: "destructive",
      })
      return
    }
    const parsedResponse = JSON.parse(session) as StripeCheckoutSession
    const res = await stripe.redirectToCheckout({
      sessionId: parsedResponse.id,
    })
    if (res?.error) {
      toast({
        title: "An unknown error occurred",
        description: res.error.message || "Please try again later",
        variant: "destructive",
      })
    }
  }
  return (
    <Button onClick={handleIncreaseAgentLimit} loading={isLoading}>
      Increase Agent Limit
    </Button>
  )
}

export const CancelSubscriptionButton = ({
  subscriptionId,
}: {
  subscriptionId: string
}) => {
  const [isLoading, setIsLoading] = useState(false)
  const { toast } = useToast()
  const router = useRouter()
  const handleCancelSubscription = async () => {
    setIsLoading(true)
    try {
      await cancelSubscription(subscriptionId)
      router.refresh()
    } catch (error: any) {
      toast({
        title: "An unknown error occurred",
        description: error.message || "Please try again later",
        variant: "destructive",
      })
    }
    setIsLoading(false)
  }
  return (
    <Button onClick={handleCancelSubscription} loading={isLoading}>
      Cancel
    </Button>
  )
}

export const CancelAdditionalAgentButton = ({
  subscriptionId,
}: {
  subscriptionId: string
}) => {
  const [isLoading, setIsLoading] = useState(false)
  const { toast } = useToast()
  const router = useRouter()
  const handleCancelAdditionalAgent = async () => {
    setIsLoading(true)
    try {
      await removeAdditionalAgent(
        JSON.stringify({
          subscriptionId: subscriptionId,
        })
      )
    } catch (error: any) {
      toast({
        title: "An unknown error occurred",
        description: error.message || "Please try again later",
        variant: "destructive",
      })
    }
    router.refresh()
    setIsLoading(false)
  }
  return (
    <Button onClick={handleCancelAdditionalAgent} loading={isLoading}>
      Cancel
    </Button>
  )
}

export const CancelHourlyButton = ({
  subscriptionId,
}: {
  subscriptionId: string
}) => {
  const [isLoading, setIsLoading] = useState(false)
  const { toast } = useToast()
  const handleCancelHourly = async () => {
    setIsLoading(true)
    try {
      await cancelHourly(subscriptionId)
    } catch (error: any) {
      toast({
        title: "An unknown error occurred",
        description: error.message || "Please try again later",
        variant: "destructive",
      })
    }
    setIsLoading(false)
  }
  return (
    <Button onClick={handleCancelHourly} loading={isLoading}>
      Cancel
    </Button>
  )
}
