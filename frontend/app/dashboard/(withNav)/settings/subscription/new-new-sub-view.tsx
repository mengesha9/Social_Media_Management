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
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { uncancelSubscription } from "@/mutations/flowglad/uncancelSubscription"
import { toast } from "@/utils/toast"
import { cn } from "@/utils/ui/utils"
import { useBilling } from "@flowglad/react"
import { AlertCircle, Check, Sparkles, X } from "lucide-react"
import Link from "next/link"
import { useState } from "react"

const AGENCY_PLAN = {
  slug: "agency_monthly",
  productId: "prod_ZHxRWNHCkFLhMJfQT1sxA",
  description: "Agency subscription",
}

const INDIVIDUAL_PLANS = [
  {
    slug: "engagement_only_monthly",
    productId: "prod_8koolHjS2xPjyWKUPBFpi",
    description: "Engagement only subscription",
  },
  {
    slug: "full_access_monthly",
    productId: "prod_0UDzCBGe4OxT80jaqTRkh",
    description: "Full access subscription",
  },
]

// Plan order to match landing page: Starter Agent → Full Access Agent → Agency
const plans = [...INDIVIDUAL_PLANS, AGENCY_PLAN]

// Get plan display information to match landing page
const getPlanDisplayInfo = (slug: string) => {
  switch (slug) {
    case "engagement_only_monthly":
      return {
        name: "Starter Agent",
        description: "For individuals focused on engagement only",
        features: [
          { text: "Engagement only agent", included: true },
          { text: "Replies and interactions only", included: true },
          { text: "One platform", included: true },
          { text: "No content creation", included: false },
          { text: "No scheduling", included: false },
        ],
        priceSuffix: "per agent per month",
      }
    case "full_access_monthly":
      return {
        name: "Full Access Agent",
        description: "Best for individuals managing one brand",
        features: [
          { text: "One full access agent", included: true },
          { text: "Content creation and scheduling", included: true },
          { text: "Engagement and replies", included: true },
          { text: "Persona training and customization", included: true },
          { text: "LinkedIn or X per agent", included: true },
          { text: "Standard support", included: true },
        ],
        priceSuffix: "per agent per month",
      }
    case "agency_monthly":
      return {
        name: "Agency",
        description: "For agencies managing multiple clients and platforms",
        features: [
          { text: "Platform access plus per client agents", included: true },
          { text: "Access to all supported platforms", included: true },
          { text: "Multi client dashboards", included: true },
          { text: "Approval and oversight workflows", included: true },
          { text: "Admin panel", included: true },
          { text: "White labeling", included: true },
          { text: "Slack priority support", included: true },
          { text: "Dedicated account manager", included: true },
          { text: "Enterprise security and permissions", included: true },
        ],
        priceSuffix: "per month",
      }
    default:
      return null
  }
}

interface NewNewSubViewProps {
  hasAgency?: boolean
}

export default function NewNewSubView({ hasAgency = false }: NewNewSubViewProps) {
  const { catalog, subscriptions, currentSubscriptions, createCheckoutSession, reload, loaded } =
    useBilling()
  const [showAgencyUpgradeDialog, setShowAgencyUpgradeDialog] = useState(false)

  if (!loaded) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <div className="text-center">
          <div className="mb-4 inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-current border-r-transparent motion-reduce:animate-[spin_1.5s_linear_infinite]" />
          <p className="text-muted-foreground text-sm">Loading plans...</p>
        </div>
      </div>
    )
  }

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

  // Agency Plan Cancellation Logic
  // When a user cancels their agency plan, we show a warning on the AGENCY CARD
  // informing them their plan ends at the end of the billing period.
  // This way they're aware before subscribing to other plans.
  const cancelledAgencySubscription = currentSubscriptions?.find((subscription) => {
    const hasAgencyItem = subscription.subscriptionItems.some((item) => {
      const product = catalog?.products?.find((p) =>
        p.prices.some((price) => price.id === item.priceId),
      )
      const isAgency = product && product.id === AGENCY_PLAN.productId
      const isCancelled =
        subscription.status === "cancellation_scheduled" || subscription.status === "canceled"
      return isAgency && isCancelled
    })
    return hasAgencyItem
  })

  // Get the cancellation end date (currentBillingPeriodEnd is epoch milliseconds)
  const agencyCancellationEndDate =
    cancelledAgencySubscription &&
    "currentBillingPeriodEnd" in cancelledAgencySubscription &&
    cancelledAgencySubscription.currentBillingPeriodEnd
      ? new Date(cancelledAgencySubscription.currentBillingPeriodEnd).toLocaleDateString("en-US", {
          year: "numeric",
          month: "long",
          day: "numeric",
        })
      : null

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

      const successUrl =
        isAgencyUpgrade && !hasAgency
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

  const handleIndividualPlanClick = (productId: string) => {
    // Proceed directly to checkout - user already sees the warning on agency card
    addSubscription(productId)
  }

  // Check if there are any active subscriptions
  const hasAnyActiveSubscriptions = Boolean(currentSubscriptions && currentSubscriptions.length > 0)

  return (
    <div className="flex flex-col gap-8">
      {/* Header */}
      <div className="mt-8 flex flex-col gap-2 text-start">
        <h1 className="text-3xl font-bold tracking-tight">Choose Your Plan</h1>
        <p className="text-muted-foreground max-w-2xl text-left">
          {shouldUseTrial
            ? "Select the perfect plan for your needs and start with a free trial"
            : "Select the perfect plan to power your growth"}
        </p>
      </div>

      {/* Agency Upgrade Alert Dialog */}
      <AlertDialog open={showAgencyUpgradeDialog} onOpenChange={setShowAgencyUpgradeDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Upgrade to Agency Subscription</AlertDialogTitle>
            <AlertDialogDescription>
              Upgrading to an Agency subscription will cancel your existing Full Access Agent and/or
              Starter Agent subscriptions. Your current agents will be deleted as part of this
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

      {/* Plans Grid */}
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {plans.map((plan) => {
          const product = catalog?.products?.find((product) => product.id === plan.productId)
          if (!product) return null
          const displayInfo = getPlanDisplayInfo(plan.slug)
          if (!displayInfo) return null

          const isAgencyPlan = plan.productId === AGENCY_PLAN.productId
          const trialDays = product.defaultPrice.trialPeriodDays
          const hasTrialPeriod = Boolean(trialDays && trialDays > 0 && shouldUseTrial)
          const price = (
            parseFloat(product.defaultPrice.unitPrice.toString() || "0") / 100
          ).toFixed(2)

          return (
            <div
              key={plan.slug}
              className="bg-card group relative flex flex-col overflow-hidden rounded-xl border shadow-sm transition-all duration-300 hover:shadow-lg"
            >
              {/* Trial Badge Ribbon */}
              {hasTrialPeriod && (
                <div className="absolute top-0 right-0 z-10">
                  <div className="flex items-center gap-1.5 rounded-bl-lg bg-gradient-to-r from-blue-600 to-blue-500 px-3 py-1.5 shadow-md">
                    <Sparkles className="h-3.5 w-3.5 text-white" />
                    <span className="text-xs font-semibold text-white">Free Trial</span>
                  </div>
                </div>
              )}

              <div className="flex flex-1 flex-col p-6">
                {/* Plan Header */}
                <div className="mb-4">
                  <h2 className="mb-2 text-xl font-bold">{displayInfo.name}</h2>
                  <p className="text-muted-foreground mb-3 text-sm">{displayInfo.description}</p>

                  {/* Pricing */}
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-4xl font-bold tracking-tight">${price}</span>
                    <span className="text-muted-foreground text-sm">
                      /{displayInfo.priceSuffix}
                    </span>
                  </div>

                  {hasTrialPeriod && trialDays ? (
                    <div className="bg-muted/50 mt-2 inline-flex items-center gap-2 rounded-md px-2.5 py-1">
                      <span className="text-muted-foreground text-xs font-medium">
                        {trialDays} days free, then ${price}/{displayInfo.priceSuffix}
                      </span>
                    </div>
                  ) : null}
                </div>

                {/* Features List */}
                <div className="mb-4 space-y-2">
                  {displayInfo.features.map((feature, idx) => (
                    <div key={idx} className="flex items-start gap-2">
                      {feature.included ? (
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-green-500" />
                      ) : (
                        <X className="text-muted-foreground mt-0.5 h-4 w-4 shrink-0" />
                      )}
                      <span
                        className={cn(
                          "text-sm leading-relaxed",
                          !feature.included && "text-muted-foreground",
                        )}
                      >
                        {feature.text}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Agency Warning - Single clean message */}
                {isAgencyPlan && (cancelledAgencySubscription || hasIndividualSubscriptions) ? (
                  <div className="mb-4 flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-3 dark:border-amber-900 dark:bg-amber-950/30">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                    <div className="flex-1 space-y-1">
                      {cancelledAgencySubscription && agencyCancellationEndDate ? (
                        <p className="text-xs leading-relaxed text-amber-900 dark:text-amber-200">
                          Your Agency plan is scheduled to end on{" "}
                          <span className="font-semibold">{agencyCancellationEndDate}</span>.
                        </p>
                      ) : hasIndividualSubscriptions ? (
                        <p className="text-xs leading-relaxed text-amber-900 dark:text-amber-200">
                          Subscribing will cancel your Full Access Agent and Starter Agent
                          subscriptions.
                        </p>
                      ) : null}
                    </div>
                  </div>
                ) : null}

                {/* Agency Join Linkk */}
                {isAgencyPlan ? (
                  <Link
                    href="/dashboard/settings/subscription/agency-upgrade"
                    className="text-primary mb-4 inline-flex items-center gap-1 text-sm font-medium underline-offset-4 transition-colors hover:underline"
                  >
                    Join existing agency
                    <span className="transition-transform group-hover:translate-x-0.5">→</span>
                  </Link>
                ) : null}

                {/* Spacer to push button to bottom */}
                <div className="flex-1" />

                {/* CTA Button */}
                <div>
                  {isAgencyPlan ? (
                    <Button
                      onClick={handleAgencySubscriptionClick}
                      className="w-full font-semibold shadow-sm transition-all hover:shadow-md"
                      size="lg"
                    >
                      Add to Subscription
                    </Button>
                  ) : (
                    <Button
                      onClick={() => handleIndividualPlanClick(plan.productId)}
                      className="w-full font-semibold shadow-sm transition-all hover:shadow-md"
                      size="lg"
                    >
                      Add to Subscription
                    </Button>
                  )}
                </div>
              </div>
            </div>
          )
        })}
      </div>

      {/* Active Subscriptions Section - Moved Outside Cards */}
      {hasAnyActiveSubscriptions ? (
        <div className="mt-4">
          <h2 className="mb-4 text-xl font-bold">Active Subscriptions</h2>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {plans.map((plan) => {
              const product = catalog?.products?.find((p) => p.id === plan.productId)
              if (!product) return null
              const displayInfo = getPlanDisplayInfo(plan.slug)
              const planName = displayInfo?.name || product.name

              return (
                <ActiveSubscriptionCard
                  key={plan.slug}
                  planName={planName}
                  priceIds={product.prices.map((price) => price.id)}
                  reload={reload}
                />
              )
            })}
          </div>
        </div>
      ) : null}
    </div>
  )
}

const ActiveSubscriptionCard = ({
  planName,
  priceIds,
  reload,
}: {
  planName: string
  priceIds: string[]
  reload: (() => Promise<void>) | null
}) => {
  const { currentSubscriptions, cancelSubscription, catalog } = useBilling()
  const [cancellingId, setCancellingId] = useState<string | null>(null)
  const [renewingId, setRenewingId] = useState<string | null>(null)

  const matchingSubscriptions = currentSubscriptions?.filter((subscription) =>
    subscription.subscriptionItems.some((item) => priceIds.includes(item.priceId)),
  )

  if (!matchingSubscriptions || matchingSubscriptions?.length === 0) {
    return null
  }

  // Check if this is an agency subscription
  const isAgencySubscription = (subscriptionId: string) => {
    const subscription = matchingSubscriptions.find((s) => s.id === subscriptionId)
    return subscription?.subscriptionItems.some((item) => {
      const product = catalog?.products?.find((p) =>
        p.prices.some((price) => price.id === item.priceId),
      )
      return product?.id === AGENCY_PLAN.productId
    })
  }

  const handleCancel = async (subscriptionId: string) => {
    try {
      setCancellingId(subscriptionId)
      if (!cancelSubscription) {
        throw new Error("cancelSubscription is not available")
      }

      const subscription = matchingSubscriptions.find((s) => s.id === subscriptionId)
      const endDate =
        subscription &&
        "currentBillingPeriodEnd" in subscription &&
        subscription.currentBillingPeriodEnd
          ? new Date(subscription.currentBillingPeriodEnd).toLocaleDateString("en-US", {
              year: "numeric",
              month: "long",
              day: "numeric",
            })
          : null

      await cancelSubscription({
        id: subscriptionId,
        cancellation: {
          timing: "at_end_of_current_billing_period", // ✅ CORRECT VALUE - from Flowglad types line 68
        },
      })
      if (reload) {
        await reload()
      }

      // Special message for agency cancellation
      if (isAgencySubscription(subscriptionId)) {
        toast({
          title: "Agency Plan Scheduled for Cancellation",
          description: endDate
            ? `Your agency plan will remain active until ${endDate}.`
            : "Your agency plan will remain active until the end of your billing period.",
        })
      } else {
        toast({
          title: "Subscription Scheduled for Cancellation",
          description: endDate
            ? `Your subscription will remain active until ${endDate}.`
            : "Your subscription will remain active until the end of your billing period.",
        })
      }
    } catch (error) {
      console.error("error in handleCancel", error)
      toast({
        title: "Failed to cancel subscription",
        description: "Please try again later",
        variant: "destructive",
      })
    } finally {
      setCancellingId(null)
    }
  }

  const handleRenew = async (subscriptionId: string) => {
    try {
      setRenewingId(subscriptionId)
      if (!uncancelSubscription) {
        throw new Error("uncancelSubscription is not available")
      }
      await uncancelSubscription(subscriptionId)
      if (reload) {
        await reload()
      }
      toast({
        title: "Subscription renewed",
        description: "Your subscription has been renewed successfully",
      })
    } catch (error) {
      console.error("error in handleRenew", error)
      toast({
        title: "Failed to renew subscription",
        description: "Please try again later",
        variant: "destructive",
      })
    } finally {
      setRenewingId(null)
    }
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "active":
        return (
          <Badge variant="default" className="gap-1 font-medium">
            <Check className="h-3 w-3" />
            Active
          </Badge>
        )
      case "cancellation_scheduled":
        return (
          <Badge variant="secondary" className="font-medium">
            Cancelling
          </Badge>
        )
      case "canceled":
        return (
          <Badge variant="destructive" className="font-medium">
            Cancelled
          </Badge>
        )
      default:
        return (
          <Badge variant="outline" className="font-medium">
            {status}
          </Badge>
        )
    }
  }

  return (
    <div className="bg-card rounded-xl border p-5 shadow-sm">
      <div className="mb-4">
        <h3 className="mb-2 font-semibold">{planName}</h3>
      </div>

      <div className="flex flex-col gap-3">
        {matchingSubscriptions.map((subscription) => (
          <div key={subscription.id} className="bg-muted/50 flex flex-col gap-3 rounded-lg p-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex-1 space-y-1.5">
                <p className="text-muted-foreground font-mono text-[10px]">{subscription.id}</p>
                {getStatusBadge(subscription.status)}
              </div>
            </div>

            {subscription?.status === "cancellation_scheduled" ||
            subscription?.status === "canceled" ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleRenew(subscription.id)}
                loading={renewingId === subscription.id}
                disabled={renewingId === subscription.id}
                className="w-full"
              >
                Renew Subscription
              </Button>
            ) : (
              <Button
                variant="destructive"
                size="sm"
                onClick={() => handleCancel(subscription.id)}
                loading={cancellingId === subscription.id}
                disabled={cancellingId === subscription.id}
                className="w-full"
              >
                Cancel Subscription
              </Button>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
