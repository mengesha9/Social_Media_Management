"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { toast } from "@/utils/toast"
import { UserInfo } from "@/types/user"
import { createMonthlyCheckout } from "@/mutations/stripe/stripe-client"
import { suspendUserPlan } from "@/mutations/stripe/suspendUserPlan"

interface SubscriptionViewProps {
  user: UserInfo
}

export default function SubscriptionView({ user }: SubscriptionViewProps) {
  const [isCheckoutLoading, setIsCheckoutLoading] = useState(false)
  const [isCancellingSubscription, setIsCancellingSubscription] =
    useState(false)

  const handleStripeCheckout = async () => {
    try {
      setIsCheckoutLoading(true)
      const res = await createMonthlyCheckout(
        "/dashboard/settings/subscription/success"
      )
    } catch (error) {
      console.error(error)
      toast({
        title: "Failed to checkout",
        description: "Please try again later",
        variant: "destructive",
      })
    } finally {
      setIsCheckoutLoading(false)
    }
  }

  const handleCancelSubscription = async () => {
    setIsCancellingSubscription(true)

    const { error } = await suspendUserPlan()
    if (error) {
      toast({
        title: "Failed to cancel subscription",
        description: error,
        variant: "destructive",
      })
      return
    }

    toast({
      title: "Subscription Cancelled",
      description:
        "You will retain access until the end of your current billing period.",
      variant: "default",
    })
    window.location.reload()

    setIsCancellingSubscription(false)
  }

  if (user.plan === "free") {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Free Plan</CardTitle>
          <CardDescription>
            You&apos;re currently on the free plan with access to{" "}
            {user.agentLimit} agent(s).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="text-muted-foreground text-sm">
            Upgrade to monthly plan to unlock additional features and agents.
          </div>
          <Button
            loading={isCheckoutLoading}
            onClick={handleStripeCheckout}
            className="w-full"
          >
            Upgrade to Monthly Plan
          </Button>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Monthly Plan</CardTitle>
        <CardDescription>
          You&apos;re currently subscribed to the monthly plan.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <h4 className="text-sm font-medium">Plan Details</h4>
            <div className="text-muted-foreground text-sm">
              <div>Plan: Monthly Subscription</div>
              <div>Agent Limit: {user.agentLimit}</div>
              <div>Status: Active</div>
            </div>
          </div>

          <div className="space-y-2">
            <h4 className="text-sm font-medium">Account Info</h4>
            <div className="text-muted-foreground text-sm">
              <div>Email: {user.email}</div>
              <div>Customer ID: {user.stripeCustomerId}</div>
            </div>
          </div>
        </div>

        <div className="border-t pt-4">
          <Button
            onClick={handleCancelSubscription}
            loading={isCancellingSubscription}
            variant="destructive"
            className="w-full"
          >
            Cancel Subscription
          </Button>
          <p className="text-muted-foreground mt-2 text-xs">
            You&apos;ll retain access until the end of your current billing
            period.
          </p>
        </div>
      </CardContent>
    </Card>
  )
}
