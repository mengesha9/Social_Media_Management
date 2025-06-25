"use client"

import { useEffect, useState } from "react"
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
import { getSubscriptionInfo } from "@/fetches/user/getSubscriptionInfo"

interface SubscriptionViewProps {
  user: UserInfo
}

interface SubscriptionInfo {
  status: string
  cancelAtPeriodEnd: boolean
  currentPeriodEnd: number
  cancelAt: number | null
}

export default function SubscriptionView({ user }: SubscriptionViewProps) {
  const [isCheckoutLoading, setIsCheckoutLoading] = useState(false)
  const [isCancellingSubscription, setIsCancellingSubscription] =
    useState(false)
  const [subscriptionInfo, setSubscriptionInfo] =
    useState<SubscriptionInfo | null>(null)
  const [isLoadingSubscription, setIsLoadingSubscription] = useState(true)

  useEffect(() => {
    const fetchSubscriptionInfo = async () => {
      if (user.plan !== "free") {
        setIsLoadingSubscription(true)
        const { data, error } = await getSubscriptionInfo()
        if (error) {
          toast({
            title: "Error",
            description: "Could not load subscription details.",
            variant: "destructive",
          })
        } else if (data) {
          setSubscriptionInfo(data)
        }
        setIsLoadingSubscription(false)
      } else {
        setIsLoadingSubscription(false)
      }
    }

    fetchSubscriptionInfo()
  }, [user.plan])

  const handleStripeCheckout = async () => {
    try {
      setIsCheckoutLoading(true)
      const { error } = await createMonthlyCheckout(
        "/dashboard/settings/subscription/success"
      )
      if (error) {
        toast({
          title: "Failed to checkout",
          description: "Please try again later",
          variant: "destructive",
        })
        return
      }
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

  const isCancelled = subscriptionInfo?.cancelAtPeriodEnd

  const periodEndDate = subscriptionInfo?.currentPeriodEnd
    ? new Date(subscriptionInfo.currentPeriodEnd * 1000).toLocaleDateString()
    : ""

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
              {isLoadingSubscription ? (
                <div>Status: Loading...</div>
              ) : (
                <>
                  <div>Status: {subscriptionInfo?.status ?? "Active"}</div>
                  {isCancelled && periodEndDate && (
                    <div>Expires on: {periodEndDate}</div>
                  )}
                </>
              )}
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
            loading={isCancellingSubscription || isLoadingSubscription}
            variant="destructive"
            className="w-full"
            disabled={isCancelled}
          >
            {isCancelled ? "Subscription Cancelled" : "Cancel Subscription"}
          </Button>
          <p className="text-muted-foreground mt-2 text-xs">
            {isCancelled && periodEndDate
              ? `You'll retain access until ${periodEndDate}.`
              : "You'll retain access until the end of your current billing period."}
          </p>
        </div>
      </CardContent>
    </Card>
  )
}
