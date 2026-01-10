"use client"

import AnimatedLogoOutline from "@/components/interface/logo/animated-logo-outline"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { adjustSubscriptionMetadata } from "@/mutations/flowglad/adjustSubscription"
import { getCurrentPlanServer } from "@/mutations/flowglad/getCurrentPlan"
import { getPlanAgentMapServer } from "@/mutations/flowglad/getPlanAgentMap"
import { getPlanSubscriptionMapServer } from "@/mutations/flowglad/getPlanSubscriptionMap"
import { getSubscriptionIdCancellableAgentMapServer } from "@/mutations/flowglad/getSubscriptionIdCancellableAgentMap"
import { uncancelSubscription } from "@/mutations/flowglad/uncancelSubscription"
import { BaseAgentInfo } from "@/types/agent"
import { Subscription, SubscriptionAdjustment } from "@/types/flowglad"
import { UserInfo } from "@/types/user"
import { toast } from "@/utils/toast"
import { cn } from "@/utils/ui/utils"
import { PricingModelDetailsRecord } from "@flowglad/node/resources/shared"
import { useBilling } from "@flowglad/react"
import { Check, InfoIcon, X } from "lucide-react"
import { useEffect, useState } from "react"

interface SubscriptionViewProps {
  user: UserInfo<{ withAgents: true }>
}

type Feature = {
  text: string
  included: boolean
  icon: React.ElementType
}
type Plan = {
  id: string
  priceId: string
  name: string
  price: string
  trialPeriodDays?: number
  badge?: string
  description: string
  features: Feature[]
}

export default function SubscriptionViewNew({ user }: SubscriptionViewProps) {
  const [isCancellingSubscription, setIsCancellingSubscription] = useState(false)
  const [isLoadingSubscription, setIsLoadingSubscription] = useState(
    user.plan === "standard" || user.plan === "pro" || user.plan === "trial",
  )
  const [isLoading, setIsLoading] = useState<"standard" | "premium" | "agency" | null>(null)
  const [showCancelModal, setShowCancelModal] = useState(false)
  const [selectedAgentIds, setSelectedAgentIds] = useState<string[]>([])
  const [cancellingPlanId, setCancellingPlanId] = useState<string | null>(null)
  const [cancellingSubscriptionId, setCancellingSubscriptionId] = useState<string | null>(null)
  const [currentPlan, setCurrentPlan] = useState<string>("free")
  const [planSubscriptionMap, setPlanSubscriptionMap] = useState<Record<
    string,
    Subscription[]
  > | null>(null)
  const [planAgentMap, setPlanAgentMap] = useState<Record<string, BaseAgentInfo[]> | null>(null)
  const [subscriptionIdCancellableAgentMap, setSubscriptionIdCancellableAgentMap] = useState<Record<
    string,
    BaseAgentInfo[]
  > | null>(null)

  const agents: BaseAgentInfo[] = user.agents.filter(
    (agent) => agent.statusReason !== "Subscription cancelled",
  )
  console.log("agents", agents)
  console.log("planAgentMap", planAgentMap)

  const {
    catalog,
    subscriptions,
    currentSubscriptions,
    createCheckoutSession,
    cancelSubscription,
    reload,
    loaded,
  } = useBilling()

  const filteredPlans: PricingModelDetailsRecord.Product[] =
    catalog?.products?.filter(
      (plan: PricingModelDetailsRecord.Product) =>
        plan.defaultPrice.unitPrice > 0 && !plan.name.includes("(no trial)"),
    ) || []

  const noTrialPlans: PricingModelDetailsRecord.Product[] =
    catalog?.products?.filter(
      (plan: PricingModelDetailsRecord.Product) =>
        plan.defaultPrice.unitPrice > 0 && plan.name.includes("(no trial)"),
    ) || []

  // Product IDs for reliable plan detection
  const PLAN_PRODUCT_IDS = {
    engagement_only: "prod_8koolHjS2xPjyWKUPBFpi",
    full_access: "prod_0UDzCBGe4OxT80jaqTRkh",
    agency: "prod_ZHxRWNHCkFLhMJfQT1sxA",
  } as const

  const getPlanId = (plan: PricingModelDetailsRecord.Product) => {
    // Use product IDs for reliable detection (works regardless of product name changes)
    if (plan.id === PLAN_PRODUCT_IDS.engagement_only) {
      return "engagement_only_monthly"
    } else if (plan.id === PLAN_PRODUCT_IDS.full_access) {
      return "full_access_montly"
    } else if (plan.id === PLAN_PRODUCT_IDS.agency) {
      return "agency_monthly"
    }
    // Fallback to name matching for backward compatibility
    const nameLower = plan.name.toLowerCase()
    if (nameLower.includes("engagement only") || nameLower.includes("starter agent")) {
      return "engagement_only_monthly"
    } else if (nameLower.includes("full access")) {
      return "full_access_montly"
    } else if (nameLower.includes("agency")) {
      return "agency_monthly"
    }
    return null
  }
  const stringifyPrice = (price: number) => {
    return "$" + (price / 100).toFixed(2).toString()
  }
  const capitalize = (str: string) => {
    return str.replace(
      /\w\S*/g,
      (txt) => txt.charAt(0).toUpperCase() + txt.substring(1).toLowerCase(),
    )
  }

  // Get plan display information to match landing page
  const getPlanDisplayInfo = (planId: string) => {
    switch (planId) {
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
        }
      case "full_access_montly":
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
        }
      default:
        return null
    }
  }

  // Plan order to match landing page: Starter Agent → Full Access Agent → Agency
  const planOrder = ["engagement_only_monthly", "full_access_montly", "agency_monthly"]

  const plans: Plan[] = filteredPlans
    .map((plan: PricingModelDetailsRecord.Product): Plan | null => {
      const planId = getPlanId(plan)
      if (!planId) return null

      const displayInfo = getPlanDisplayInfo(planId)
      if (!displayInfo) return null

      return {
        id: planId,
        priceId: plan.defaultPrice.id,
        name: displayInfo.name,
        price: stringifyPrice(plan.defaultPrice.unitPrice),
        trialPeriodDays: plan.defaultPrice.trialPeriodDays ?? undefined,
        description: displayInfo.description,
        features: displayInfo.features.map((feature) => ({
          text: feature.text,
          included: feature.included,
          icon: Check,
        })),
      }
    })
    .filter((plan): plan is Plan => plan !== null)
    .sort((a, b) => {
      const indexA = planOrder.indexOf(a.id)
      const indexB = planOrder.indexOf(b.id)
      // If plan not in order list, put it at the end
      if (indexA === -1) return 1
      if (indexB === -1) return -1
      return indexA - indexB
    })

  // Map plan ID to checkout plan type
  const getCheckoutPlanType = (planId: string): "standard" | "premium" | "agency" => {
    if (planId === "engagement_only_monthly") return "standard"
    if (planId === "full_access_montly") return "premium"
    if (planId === "agency_monthly") return "agency"
    return "standard" // fallback
  }

  // Check if user has trial availability
  const shouldUseTrial = !subscriptions?.some((subscription) => !subscription.isFreePlan)
  // Get no trial price id's if user has already used trial
  const noTrialPriceIds: Record<"standard" | "premium" | "agency", string> = noTrialPlans.reduce(
    (acc, plan) => {
      const planId = getPlanId(plan)
      const checkoutPlanType = planId ? getCheckoutPlanType(planId) : null
      if (
        checkoutPlanType &&
        (planId === "engagement_only_monthly" ||
          planId === "full_access_montly" ||
          planId === "agency_monthly")
      ) {
        acc[checkoutPlanType] = plan.defaultPrice.id
      }
      return acc
    },
    {} as Record<"standard" | "premium" | "agency", string>,
  )
  console.log("subscriptions", subscriptions)
  console.log("shouldUseTrial", shouldUseTrial)

  useEffect(() => {
    const fetchCurrentPlan = async () => {
      setIsLoadingSubscription(true)
      const { data, error } = await getCurrentPlanServer()
      const { data: planSubscriptionMap, error: planSubscriptionMapError } =
        await getPlanSubscriptionMapServer()
      if (data) {
        setCurrentPlan(data)
      } else if (error) {
        toast({
          title: "Error",
          description: "Could not load subscription details.",
          variant: "destructive",
        })
      }
      if (planSubscriptionMap) {
        setPlanSubscriptionMap(planSubscriptionMap)
      } else if (planSubscriptionMapError) {
        console.log("error in get plan subscription map", planSubscriptionMapError)
      }
      const { data: planAgentMap, error: planAgentMapError } = await getPlanAgentMapServer()
      if (planAgentMap) {
        setPlanAgentMap(planAgentMap)
      } else if (planAgentMapError) {
        console.log("error in get plan agent map", planAgentMapError)
      }
      const {
        data: subscriptionIdCancellableAgentMap,
        error: subscriptionIdCancellableAgentMapError,
      } = await getSubscriptionIdCancellableAgentMapServer()
      if (subscriptionIdCancellableAgentMap) {
        setSubscriptionIdCancellableAgentMap(subscriptionIdCancellableAgentMap)
      } else if (subscriptionIdCancellableAgentMapError) {
        console.log(
          "error in get subscription id cancellable agent map",
          subscriptionIdCancellableAgentMapError,
        )
      }
      setIsLoadingSubscription(false)
    }
    fetchCurrentPlan()
  }, [])

  const handleCheckout = async (planType: "standard" | "premium" | "agency", priceId: string) => {
    try {
      setIsLoading(planType)
      if (!createCheckoutSession) throw new Error("createCheckoutSession is not available")
      if (!shouldUseTrial) {
        const successUrl = `${window.location.origin}/dashboard/overview?checkout=success&plan=${planType}`
        const cancelUrl = `${window.location.origin}/dashboard/agents/checkout-new?error=cancel`
        const noTrialPriceId = noTrialPriceIds[planType]
        createCheckoutSession({
          priceId: noTrialPriceId,
          quantity: 1,
          successUrl,
          cancelUrl,
          autoRedirect: true,
          type: "product",
          outputMetadata: { plan: planType },
        })
      } else {
        const successUrl = `${window.location.origin}/dashboard/overview?trial=success&plan=${planType}`
        const cancelUrl = `${window.location.origin}/dashboard/agents/checkout-new?error=cancel`
        createCheckoutSession({
          priceId,
          quantity: 1,
          successUrl,
          cancelUrl,
          autoRedirect: true,
          type: "product",
          outputMetadata: { plan: planType },
        })
      }
    } catch (error) {
      console.log("error in handleCheckout", error)
      toast({
        title: "Failed to checkout",
        description: "Please try again later",
        variant: "destructive",
      })
    } finally {
      setIsLoading(null)
    }
  }

  const handleRenew = async (subscriptionId: string) => {
    try {
      setIsCancellingSubscription(true)
      setCancellingSubscriptionId(subscriptionId)

      const result = await uncancelSubscription(subscriptionId)
      console.log("handleRenew uncancelSubscription result", result)

      if (!result.success) {
        toast({
          title: "Error",
          description: result.error || "Failed to renew subscription",
          variant: "destructive",
        })
        return
      }

      // Success! Update UI and reload data
      toast({
        title: "Subscription Renewed",
        description: "Your subscription has been renewed successfully.",
        variant: "default",
      })

      // Reload billing data from Flowglad
      if (reload) {
        await reload()
      }

      // Refetch subscription and agent maps
      const { data: updatedPlanSubscriptionMap } = await getPlanSubscriptionMapServer()
      if (updatedPlanSubscriptionMap) {
        setPlanSubscriptionMap(updatedPlanSubscriptionMap)
      }

      const { data: updatedSubscriptionIdCancellableAgentMap } =
        await getSubscriptionIdCancellableAgentMapServer()
      if (updatedSubscriptionIdCancellableAgentMap) {
        setSubscriptionIdCancellableAgentMap(updatedSubscriptionIdCancellableAgentMap)
      }
    } catch (error) {
      console.log("error in handleRenew", error)
      toast({
        title: "Error",
        description: "Failed to renew subscription",
        variant: "destructive",
      })
    } finally {
      setIsCancellingSubscription(false)
      setCancellingSubscriptionId(null)
    }
  }

  const handleCancel = async (agentIds: string[], planId: string, subscriptionId?: string) => {
    try {
      if (!cancelSubscription) {
        toast({
          title: "Error",
          description: "Cancel subscription is not available",
          variant: "destructive",
        })
        setIsCancellingSubscription(false)
        setSelectedAgentIds([])
        setCancellingPlanId(null)
        setCancellingSubscriptionId(null)
        return
      }

      console.log("Cancelling subscription for agents:", agentIds)
      setIsCancellingSubscription(true)
      if (subscriptionId) {
        setCancellingSubscriptionId(subscriptionId)
      }

      let subscriptionToCancel: Subscription | null = null

      // If a specific subscription ID is provided, use that
      if (subscriptionId) {
        subscriptionToCancel = currentSubscriptions?.find(
          (subscription) => subscription.id === subscriptionId,
        ) as Subscription | null
      } else if (agentIds.length === 0) {
        // if no agentIds, due to user not selecting any or hasn't built any agents yet, we still need to choose one to cancel
        console.log("handleCancel planId", planId)
        console.log("handleCancel currentSubscriptions", currentSubscriptions)
        console.log(
          "handleCancel find",
          currentSubscriptions?.find(
            (subscription) =>
              subscription.metadata?.plan === planId &&
              subscription.status !== "cancellation_scheduled" &&
              subscription.status !== "canceled",
          ),
        )
        subscriptionToCancel = currentSubscriptions?.find(
          (subscription) =>
            subscription.metadata?.plan === planId &&
            subscription.status !== "cancellation_scheduled" &&
            subscription.status !== "canceled",
        ) as Subscription | null
      } else {
        // since users can only cancel agent(s) in the same subscription
        subscriptionToCancel = currentSubscriptions?.find(
          (subscription) =>
            subscription.status !== "cancellation_scheduled" &&
            subscription.status !== "canceled" &&
            subscription.subscriptionItems.some(
              (item) =>
                !item.expiredAt &&
                ((item.metadata?.agentId === agentIds[0] &&
                  !item.metadata?.deleted &&
                  !item.metadata?.cancelScheduledAt) ||
                  (item.metadata?.agentId1 === agentIds[0] &&
                    !item.metadata?.deleted1 &&
                    !item.metadata?.cancelScheduledAt1) ||
                  (item.metadata?.agentId2 === agentIds[0] &&
                    !item.metadata?.deleted2 &&
                    !item.metadata?.cancelScheduledAt2)),
            ),
        ) as Subscription | null
      }
      console.log("handleCancel subscriptionToCancel", subscriptionToCancel)
      if (!subscriptionToCancel) {
        toast({
          title: "Error",
          description: "Subscription not found",
          variant: "destructive",
        })
        setIsCancellingSubscription(false)
        setSelectedAgentIds([])
        setCancellingPlanId(null)
        setCancellingSubscriptionId(null)
        return
      }

      const result = await cancelSubscription({
        id: subscriptionToCancel.id,
        cancellation: {
          timing: "at_end_of_current_billing_period",
        },
      })
      console.log("handleCancel cancelSubscription result", result)

      // update metadata to include cancelScheduledAt field
      const subscriptionItemToUpdate = subscriptionToCancel.subscriptionItems.find(
        (item) =>
          !item.expiredAt &&
          ((item.metadata?.agentId === agentIds[0] &&
            !item.metadata?.deleted &&
            !item.metadata?.cancelScheduledAt) ||
            (item.metadata?.agentId1 === agentIds[0] &&
              !item.metadata?.deleted1 &&
              !item.metadata?.cancelScheduledAt1) ||
            (item.metadata?.agentId2 === agentIds[0] &&
              !item.metadata?.deleted2 &&
              !item.metadata?.cancelScheduledAt2)),
      )
      if (!subscriptionItemToUpdate) {
        toast({
          title: "Error",
          description: "Subscription item not found",
          variant: "destructive",
        })
        return
      }

      const cancelScheduledAt =
        result.subscription.subscription.cancelScheduledAt ??
        result.subscription.subscription.currentBillingPeriodEnd
      console.log("handleCancel cancelScheduledAt", cancelScheduledAt)

      // Build metadata with existing fields plus cancelScheduledAt fields
      const updatedMetadata: { [key: string]: string | number | boolean } = {
        ...subscriptionItemToUpdate.metadata,
        ...(subscriptionItemToUpdate.metadata?.agentId &&
          cancelScheduledAt !== null &&
          cancelScheduledAt !== undefined && { cancelScheduledAt }),
        ...(subscriptionItemToUpdate.metadata?.agentId1 &&
          cancelScheduledAt !== null &&
          cancelScheduledAt !== undefined && { cancelScheduledAt1: cancelScheduledAt }),
        ...(subscriptionItemToUpdate.metadata?.agentId2 &&
          cancelScheduledAt !== null &&
          cancelScheduledAt !== undefined && { cancelScheduledAt2: cancelScheduledAt }),
      }

      const adjustment: SubscriptionAdjustment = {
        timing: "immediately",
        newSubscriptionItems: [
          {
            subscriptionId: subscriptionToCancel.id,
            priceId: subscriptionItemToUpdate.priceId,
            quantity: subscriptionItemToUpdate.quantity,
            unitPrice: subscriptionItemToUpdate.unitPrice,
            addedDate: subscriptionItemToUpdate.addedDate,
            type: "static",
            name: subscriptionItemToUpdate.name ?? "",
            metadata: updatedMetadata,
          },
        ],
        prorateCurrentBillingPeriod: false,
      }
      const adjustResult = await adjustSubscriptionMetadata(subscriptionToCancel.id, adjustment)
      console.log("handleCancel adjustResult", adjustResult)

      // Success! Update UI and reload data
      toast({
        title: "Subscription Cancelled",
        description: "You will retain access until the end of your current billing period.",
        variant: "default",
      })

      // Close modal and popover
      setShowCancelModal(false)

      // Reload billing data from Flowglad
      if (reload) {
        await reload()
      }

      // Refetch subscription and agent maps
      const { data: updatedPlanSubscriptionMap } = await getPlanSubscriptionMapServer()
      if (updatedPlanSubscriptionMap) {
        setPlanSubscriptionMap(updatedPlanSubscriptionMap)
      }

      const { data: updatedSubscriptionIdCancellableAgentMap } =
        await getSubscriptionIdCancellableAgentMapServer()
      if (updatedSubscriptionIdCancellableAgentMap) {
        setSubscriptionIdCancellableAgentMap(updatedSubscriptionIdCancellableAgentMap)
      }
    } catch (error) {
      console.log("error in handleCancel", error)
      toast({
        title: "Error",
        description: "Failed to cancel subscription",
        variant: "destructive",
      })
    } finally {
      setIsCancellingSubscription(false)
      setSelectedAgentIds([])
      setCancellingPlanId(null)
      setCancellingSubscriptionId(null)
    }
  }

  // TODO: Flowglad billing portal url?
  // const handleDownloadInvoice = (invoicePdfUrl: string) => {
  //   if (invoicePdfUrl) {
  //     window.open(invoicePdfUrl, "_blank")
  //   } else {
  //     toast({
  //       title: "Error",
  //       description: "Invoice PDF not available",
  //       variant: "destructive",
  //     })
  //   }
  // }

  // Show loading skeleton while fetching subscription info
  if (isLoadingSubscription || !loaded) {
    return (
      <div className="flex min-h-[400px] flex-col items-center justify-center gap-4">
        <AnimatedLogoOutline className="h-20 w-20" strokeWidth="8px" />
        <div className="text-center">
          <h3 className="text-foreground text-lg font-medium">Loading subscription details</h3>
          <p className="text-muted-foreground text-sm">
            Please wait while we fetch your subscription information...
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold">Subscription settings</h2>
        <p className="text-muted-foreground mt-1 text-sm">
          Manage your subscription plan, billing details, and agent allocation
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Current Plan</CardTitle>
          <CardDescription>You currently have access to {currentPlan}.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="text-muted-foreground text-sm">
            Upgrade to unlock additional features and agents.
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {plans.map((plan) => (
              <div key={plan.priceId} className="space-y-3 rounded-lg border p-4">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <h4 className="font-semibold">{plan.name}</h4>
                    {plan.description && (
                      <p className="text-muted-foreground text-sm">{plan.description}</p>
                    )}
                  </div>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <InfoIcon className="text-muted-foreground h-4 w-4 cursor-help" />
                    </TooltipTrigger>
                    <TooltipContent variant="outline" side="left">
                      <div className="space-y-2">
                        <p className="font-semibold">{plan.name} includes:</p>
                        <ul className="space-y-1 text-xs">
                          {plan.features.map((f) => (
                            <li key={f.text} className="flex items-start gap-2">
                              {f.included ? (
                                <Check className="mt-0.5 h-3 w-3 shrink-0 text-green-500" />
                              ) : (
                                <X className="text-muted-foreground mt-0.5 h-3 w-3 shrink-0" />
                              )}
                              <span className={cn(!f.included && "text-muted-foreground")}>
                                {f.text}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </TooltipContent>
                  </Tooltip>
                </div>
                <p className="text-2xl font-bold">
                  {plan.price}
                  <span className="text-muted-foreground text-sm font-normal">
                    {plan.id === "agency_monthly" ? " /per month" : " /per agent per month"}{" "}
                    {shouldUseTrial && plan.trialPeriodDays
                      ? ` try ${plan.trialPeriodDays} days free`
                      : ""}
                  </span>
                </p>
                <Button
                  loading={isLoading === plan.id}
                  onClick={() => handleCheckout(getCheckoutPlanType(plan.id), plan.priceId)}
                  className="w-full"
                  variant="outline"
                >
                  Add to Subscription
                </Button>

                {/* Show list of subscriptions for this plan */}
                {planSubscriptionMap &&
                  planSubscriptionMap[plan.id] &&
                  planSubscriptionMap[plan.id].length > 0 && (
                    <div className="mt-4 space-y-2">
                      <h5 className="text-sm font-medium">Your Subscriptions</h5>
                      <div className="space-y-2">
                        {planSubscriptionMap[plan.id].map((subscription) => {
                          const isActive =
                            subscription.status !== "cancellation_scheduled" &&
                            subscription.status !== "canceled"
                          const createdDate = subscription.createdAt
                            ? new Date(subscription.createdAt).toLocaleDateString()
                            : "N/A"
                          const nextBillingDate = subscription.currentBillingPeriodEnd
                            ? new Date(subscription.currentBillingPeriodEnd).toLocaleDateString()
                            : "N/A"
                          const cancelDate = subscription.cancelScheduledAt
                            ? new Date(subscription.cancelScheduledAt).toLocaleDateString()
                            : nextBillingDate

                          return (
                            <div
                              key={subscription.id}
                              className="flex items-center justify-between rounded-lg border p-3"
                            >
                              <div className="flex-1 space-y-1">
                                <div className="flex items-center gap-2">
                                  <span className="text-sm font-medium">
                                    Created: {createdDate}
                                  </span>
                                  <Badge
                                    variant={isActive ? "default" : "secondary"}
                                    className={cn(isActive ? "bg-green-600" : "bg-orange-600")}
                                  >
                                    {isActive ? "Active" : "Cancelled"}
                                  </Badge>
                                </div>
                                <p className="text-muted-foreground text-xs">
                                  {isActive
                                    ? `Next billing: ${nextBillingDate}`
                                    : `Ends: ${cancelDate}`}
                                </p>
                              </div>
                              {isActive ? (
                                <Button
                                  variant="destructive-outline"
                                  size="sm"
                                  onClick={() => {
                                    if (planAgentMap?.[plan.id]?.length ?? 0 > 0) {
                                      setCancellingPlanId(plan.id)
                                      setCancellingSubscriptionId(subscription.id)
                                      setShowCancelModal(true)
                                    } else {
                                      handleCancel([], plan.id, subscription.id)
                                    }
                                  }}
                                  loading={
                                    isCancellingSubscription &&
                                    cancellingSubscriptionId === subscription.id
                                  }
                                >
                                  Cancel
                                </Button>
                              ) : (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => handleRenew(subscription.id)}
                                  loading={
                                    isCancellingSubscription &&
                                    cancellingSubscriptionId === subscription.id
                                  }
                                >
                                  Renew
                                </Button>
                              )}
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  )}
              </div>
            ))}
          </div>

          <div className="mt-4 space-y-2 text-center">
            <p className="text-muted-foreground text-sm">
              Start with 1 agent and grow your social presence organically
            </p>
            <p className="text-muted-foreground text-xs">
              Upgrade anytime as your needs expand. No long-term commitments.
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Cancel Subscription Modal */}
      <Dialog
        open={showCancelModal}
        onOpenChange={(open) => {
          setShowCancelModal(open)
          if (!open) {
            setSelectedAgentIds([])
            setCancellingPlanId(null)
            setCancellingSubscriptionId(null)
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Select Agent{cancellingPlanId === "agency" ? "s" : ""} to Cancel
            </DialogTitle>
            <DialogDescription asChild>
              <div className="space-y-3">
                <p className="text-sm">
                  Select the subscription you want to cancel at end of the period, or a random
                  subscription will be cancelled by default.
                </p>
                {cancellingPlanId === "agency" && selectedAgentIds.length > 0 && (
                  <p className="text-muted-foreground text-xs">
                    {selectedAgentIds.length} selected
                  </p>
                )}
              </div>
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            {(() => {
              // Get subscriptions matching the cancellingPlanId
              const matchingSubscriptions =
                planSubscriptionMap?.[cancellingPlanId ?? "standard"] ?? []

              // Build map of subscription ID to agents
              const subscriptionAgentGroups: Array<{
                subscriptionId: string
                agents: BaseAgentInfo[]
              }> = []

              matchingSubscriptions.forEach((subscription) => {
                const agentsInSubscription =
                  subscriptionIdCancellableAgentMap?.[subscription.id] ?? []
                if (agentsInSubscription.length > 0) {
                  subscriptionAgentGroups.push({
                    subscriptionId: subscription.id,
                    agents: agentsInSubscription,
                  })
                }
              })

              return subscriptionAgentGroups.map((group) => {
                const isAgency = cancellingPlanId === "agency"
                const allAgentIdsInGroup = group.agents.map((a) => a.id)
                const someSelected = allAgentIdsInGroup.some((id) => selectedAgentIds.includes(id))

                // For agency, check if we can select this whole group
                const maxSelections = isAgency ? 3 : 1
                const wouldExceedMax =
                  selectedAgentIds.length + allAgentIdsInGroup.length > maxSelections

                return (
                  <div
                    key={group.subscriptionId}
                    className={cn(
                      "space-y-2 rounded-lg border-2 p-3",
                      someSelected ? "border-primary/30 bg-muted/50" : "border-border",
                    )}
                  >
                    {group.agents.map((agent, agentIndex) => {
                      const isSelected = selectedAgentIds.includes(agent.id)
                      const isDisabled =
                        !isSelected &&
                        (wouldExceedMax || (!isAgency && selectedAgentIds.length >= maxSelections))

                      return (
                        <div
                          key={agent.id}
                          className={cn(
                            "flex items-center justify-between rounded-lg border p-3",
                            isSelected && "border-primary bg-muted",
                            agentIndex > 0 && "mt-2",
                          )}
                        >
                          <div className="flex-1 space-y-1">
                            <p className="text-sm font-medium">{agent.name}</p>
                            <p className="text-muted-foreground text-xs">
                              Platform: {agent.client} • Created:{" "}
                              {agent.createdAt?.toLocaleString() ?? "N/A"}
                              {agent.lastActivity && (
                                <> • Last used: {agent.lastActivity.toLocaleString()}</>
                              )}
                            </p>
                          </div>
                          <Button
                            variant={isSelected ? "primary" : "outline"}
                            size="sm"
                            disabled={isDisabled}
                            onClick={() => {
                              if (isAgency) {
                                // For agency: select/deselect entire subscription group
                                if (someSelected) {
                                  // Deselect all agents in this subscription
                                  setSelectedAgentIds((prev) =>
                                    prev.filter((id) => !allAgentIdsInGroup.includes(id)),
                                  )
                                } else {
                                  // Select all agents in this subscription
                                  setSelectedAgentIds((prev) => [
                                    ...prev,
                                    ...allAgentIdsInGroup.filter((id) => !prev.includes(id)),
                                  ])
                                }
                              } else {
                                // For non-agency: individual selection
                                if (isSelected) {
                                  setSelectedAgentIds((prev) =>
                                    prev.filter((id) => id !== agent.id),
                                  )
                                } else {
                                  setSelectedAgentIds((prev) => [...prev, agent.id])
                                }
                              }
                            }}
                          >
                            {isSelected ? "Deselect" : "Select"}
                          </Button>
                        </div>
                      )
                    })}
                  </div>
                )
              })
            })()}
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setShowCancelModal(false)
                setSelectedAgentIds([])
                setCancellingPlanId(null)
                setCancellingSubscriptionId(null)
              }}
            >
              Keep Subscription
            </Button>
            <Button
              variant="destructive"
              onClick={() =>
                handleCancel(
                  selectedAgentIds,
                  cancellingPlanId!,
                  cancellingSubscriptionId ?? undefined,
                )
              }
              loading={isCancellingSubscription}
            >
              Cancel Subscription
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
