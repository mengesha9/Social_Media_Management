"use client"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { uncancelSubscription } from "@/mutations/flowglad/uncancelSubscription"
import { toast } from "@/utils/toast"
import { useBilling } from "@flowglad/react"
import Link from "next/link"
import { useState } from "react"

const AGENCY_PLAN = {
  slug: "agency_monthly",
  productId: "prod_ZHxRWNHCkFLhMJfQT1sxA",
  description: "Agency subscription",
}

const INDIVIDUAL_PLANS = [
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

const plans = [AGENCY_PLAN, ...INDIVIDUAL_PLANS]

export default function NewNewSubView() {
  const { catalog, subscriptions, currentSubscriptions, createCheckoutSession, reload, loaded } =
    useBilling()
  const [showAgencyUpgradeDialog, setShowAgencyUpgradeDialog] = useState(false)

  if (!loaded) {
    return <div>Loading...</div>
  }

  console.log("currentSubscriptions", currentSubscriptions)

  // Check if user has trial availability
  const shouldUseTrial = !subscriptions?.some((subscription) => !subscription.isFreePlan)

  // Check if user has any individual (non-agency) subscriptions
  const individualPlanProductIds = INDIVIDUAL_PLANS.map((p) => p.productId)
  const hasIndividualSubscriptions = currentSubscriptions?.some((subscription) =>
    subscription.subscriptionItems.some((item) => {
      const product = catalog?.products?.find((p) =>
        p.prices.some((price) => price.id === item.priceId),
      )
      return product && individualPlanProductIds.includes(product.id)
    }),
  )

  const addSubscription = async (productId: string, isAgencyUpgrade = false) => {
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

      // If this is an agency upgrade, redirect to the agency-upgrade page
      const successUrl = isAgencyUpgrade
        ? `${window.location.origin}/dashboard/agency-upgrade?checkout=success`
        : `${window.location.origin}/dashboard/overview?${hasTrialPeriod ? "trial" : "checkout"}=success&plan=${plan.slug}`
      const cancelUrl = `${window.location.origin}/dashboard/settings/subscription?error=cancel`

      createCheckoutSession({
        priceId: product.defaultPrice.id,
        quantity: 1,
        successUrl,
        cancelUrl,
        autoRedirect: true,
        type: "product",
        outputMetadata: { plan: plan.slug, isAgencyUpgrade },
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

  const handleAgencySubscriptionClick = () => {
    if (hasIndividualSubscriptions) {
      setShowAgencyUpgradeDialog(true)
    } else {
      addSubscription(AGENCY_PLAN.productId, true)
    }
  }

  const handleAgencyUpgradeConfirm = () => {
    setShowAgencyUpgradeDialog(false)
    addSubscription(AGENCY_PLAN.productId, true)
  }

  console.log("currentSubscriptions", currentSubscriptions)

  return (
    <div className="flex flex-col gap-4 pt-24">
      {/* Agency Upgrade Alert Dialog */}
      <AlertDialog open={showAgencyUpgradeDialog} onOpenChange={setShowAgencyUpgradeDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Upgrade to Agency Subscription</AlertDialogTitle>
            <AlertDialogDescription>
              Upgrading to an Agency subscription will cancel your existing Full Access and/or
              Engagement Only subscriptions. Your current agents will be deleted as part of this
              upgrade. Are you sure you want to continue?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleAgencyUpgradeConfirm}>
              Continue to Checkout
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {plans.map((plan) => {
        const product = catalog?.products?.find((product) => product.id === plan.productId)
        if (!product) return <></>
        const isAgencyPlan = plan.productId === AGENCY_PLAN.productId

        return (
          <div key={plan.slug} className="flex flex-col items-start gap-2 rounded-lg border p-4">
            <h2 className="text-lg font-semibold">{product.name}</h2>
            <p>
              ${(parseFloat(product.defaultPrice.unitPrice.toString() || "0") / 100).toFixed(2)}
            </p>
            {isAgencyPlan && hasIndividualSubscriptions && (
              <p className="text-sm text-amber-600">
                Note: Subscribing to Agency will cancel your Full Access and Engagement Only
                subscriptions.
              </p>
            )}
            {isAgencyPlan && (
              <Link
                href="/dashboard/settings/subscription/agency-upgrade"
                className="text-sm text-blue-600"
              >
                Join existing agency
              </Link>
            )}
            {isAgencyPlan ? (
              <Button onClick={handleAgencySubscriptionClick}>Add to Subscription</Button>
            ) : (
              <Button onClick={() => addSubscription(plan.productId)}>Add to Subscription</Button>
            )}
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
