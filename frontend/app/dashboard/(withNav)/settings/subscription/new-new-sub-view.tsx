"use client"

import { UserInfo } from "@/types/user"
import React, { useState } from "react"
import { useBilling } from "@flowglad/react"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { toast } from "@/utils/toast"
import { uncancelSubscription } from "@/mutations/flowglad/uncancelSubscription"

interface NewNewSubViewProps {
  user: UserInfo<{ withAgents: true }>
}

const plans = [
  {
    slug: "agency_monthly",
    productId: "prod_ZHxRWNHCkFLhMJfQT1sxA",
    description: "Agency subscription",
  },
  {
    slug: "full_access_monthly",
    productId: "prod_0UDzCBGe4OxT80jaqTRkh",
    description: "Full access subscription",
  },
  {
    slug: "engagement_only_monthly",
    productId: "prod_8koolHjS2xPjyWKUPBFpi",
    description: "Engagement only subscription",
  },
]

export default function NewNewSubView({ user }: NewNewSubViewProps) {
  const { catalog, subscriptions, createCheckoutSession, reload, loaded } = useBilling()

  if (!loaded) {
    return <div>Loading...</div>
  }

  // Check if user has trial availability
  const shouldUseTrial = !subscriptions?.some((subscription) => !subscription.isFreePlan)

  const addSubscription = async (productId: string) => {
    try {
      if (!createCheckoutSession) {
        throw new Error("createCheckoutSession is not available")
      }

      const product = catalog?.products?.find((p) => p.id === productId)
      if (!product) {
        throw new Error("Product not found")
      }

      const plan = plans.find((p) => p.productId === productId)
      if (!plan) {
        throw new Error("Plan not found")
      }

      const hasTrialPeriod = product.defaultPrice.trialPeriodDays && shouldUseTrial

      const successUrl = `${window.location.origin}/dashboard/overview?${hasTrialPeriod ? "trial" : "checkout"}=success&plan=${plan.slug}`
      const cancelUrl = `${window.location.origin}/dashboard/settings/subscription?error=cancel`

      createCheckoutSession({
        priceId: product.defaultPrice.id,
        quantity: 1,
        successUrl,
        cancelUrl,
        autoRedirect: true,
        type: "product",
        outputMetadata: { plan: plan.slug },
      })
    } catch (error) {
      console.error("error in addSubscription", error)
      toast({
        title: "Failed to checkout",
        description: "Please try again later",
        variant: "destructive",
      })
    }
  }

  return (
    <div className="flex flex-col gap-4 pt-24">
      {plans.map((plan) => {
        const product = catalog?.products?.find((product) => product.id === plan.productId)
        if (!product) return <></>
        return (
          <div key={plan.slug} className="flex flex-col items-start gap-2 rounded-lg border p-4">
            <h2 className="text-lg font-semibold">{product.name}</h2>
            <p>
              ${(parseFloat(product.defaultPrice.unitPrice.toString() || "0") / 100).toFixed(2)}
            </p>
            <Button onClick={() => addSubscription(plan.productId)}>Add to Subscription</Button>
            <Separator className="my-2" />
            <ActiveSubscriptions
              priceIds={product.prices.map((price) => price.id)}
              reload={reload}
            />
          </div>
        )
      })}
    </div>
  )
}

export const ActiveSubscriptions = ({
  priceIds,
  reload,
}: {
  priceIds: string[]
  reload: (() => Promise<void>) | null
}) => {
  const { currentSubscriptions, cancelSubscription } = useBilling()

  const matchingSubscriptions = currentSubscriptions?.filter((subscription) =>
    subscription.subscriptionItems.some((item) => priceIds.includes(item.priceId)),
  )

  if (!matchingSubscriptions || matchingSubscriptions?.length === 0) {
    return <p> No active subscriptions </p>
  }

  const handleCancel = async (subscriptionId: string) => {
    try {
      if (!cancelSubscription) {
        throw new Error("cancelSubscription is not available")
      }
      await cancelSubscription({
        id: subscriptionId,
        cancellation: {
          // timing: "at_end_of_current_billing_period",
          timing: "immediately",
        },
      })
      if (reload) {
        await reload()
      }
    } catch (error) {
      console.error("error in handleCancel", error)
      toast({
        title: "Failed to cancel subscription",
        description: "Please try again later",
        variant: "destructive",
      })
    }
  }

  const handleRenew = async (subscriptionId: string) => {
    try {
      if (!uncancelSubscription) {
        throw new Error("uncancelSubscription is not available")
      }
      await uncancelSubscription(subscriptionId)
      if (reload) {
        await reload()
      }
    } catch (error) {
      console.error("error in handleRenew", error)
      toast({
        title: "Failed to renew subscription",
        description: "Please try again later",
        variant: "destructive",
      })
    }
  }
  console.log("matchingSubscriptions", matchingSubscriptions)

  return (
    <div>
      {matchingSubscriptions.map((subscription) => (
        <div key={subscription.id} className="flex items-center gap-2 rounded-lg border p-4">
          <p>{subscription.id}</p>
          {subscription?.status === "cancellation_scheduled" ||
          subscription?.status === "canceled" ? (
            <Button variant="outline" onClick={() => handleRenew(subscription.id)}>
              Renew (doesnt work yet i guess)
            </Button>
          ) : (
            <Button variant="destructive" onClick={() => handleCancel(subscription.id)}>
              Cancel
            </Button>
          )}
        </div>
      ))}
    </div>
  )
}
