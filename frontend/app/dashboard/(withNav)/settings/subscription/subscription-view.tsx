"use client"

import AnimatedLogoOutline from "@/components/interface/logo/animated-logo-outline"
import { AdditionalAgentsSettingsCard } from "@/components/subscription/additional-agents-settings-card"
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { getSubscriptionInfo } from "@/fetches/user/getSubscriptionInfo"
import { trackSubscriptionCancelled, trackSubscriptionUpgraded } from "@/lib/posthog-events"
import { renewUserPlan } from "@/mutations/stripe/renewUserPlan"
import {
  createProCheckout,
  createProYearlyCheckout,
  createStandardCheckout,
  createStandardYearlyCheckout,
} from "@/mutations/stripe/stripe-client"
import { suspendUserPlan } from "@/mutations/stripe/suspendUserPlan"
import { updateSubscriptionPlan } from "@/mutations/stripe/updateSubscriptionPlan"
import { UserInfo } from "@/types/user"
import { toast } from "@/utils/toast"
import { cn } from "@/utils/ui/utils"
import { Download, InfoIcon } from "lucide-react"
import { useEffect, useState } from "react"
import Stripe from "stripe"
import { AmexIcon, DiscoverIcon, GenericCardIcon, MastercardIcon, VisaIcon } from "./payment-icons"

interface SubscriptionViewProps {
  user: UserInfo
}

interface SubscriptionInfo {
  status: string
  cancelAtPeriodEnd: boolean
  currentPeriodEnd: number
  cancelAt: number | null
  invoices: Stripe.Invoice[]
  charges: Stripe.Charge[]
  trialEnd?: number | null
}

export default function SubscriptionView({ user }: SubscriptionViewProps) {
  const [isCheckoutLoading, setIsCheckoutLoading] = useState(false)
  const [isCancellingSubscription, setIsCancellingSubscription] = useState(false)
  const [isRenewingSubscription, setIsRenewingSubscription] = useState(false)
  const [subscriptionInfo, setSubscriptionInfo] = useState<SubscriptionInfo | null>(null)
  const [isLoadingSubscription, setIsLoadingSubscription] = useState(
    user.plan === "standard" || user.plan === "pro" || user.plan === "trial",
  )
  const [billingInterval, setBillingInterval] = useState<"monthly" | "yearly">("monthly")
  const [showCancelModal, setShowCancelModal] = useState(false)
  const [showPlanChangeModal, setShowPlanChangeModal] = useState(false)
  const [pendingPlanChange, setPendingPlanChange] = useState<"STANDARD" | "PRO" | null>(null)
  const [refreshKey, setRefreshKey] = useState(0)

  useEffect(() => {
    // Check URL params for success/cancel messages
    const params = new URLSearchParams(window.location.search)

    const handleAdditionalAgentsSuccess = async () => {
      const sessionId = params.get("session_id")
      const quantity = params.get("quantity") || "1"

      // Check if we've already processed this session ID to prevent duplicates
      const processedKey = `processed_checkout_${sessionId}`
      if (sessionId && sessionStorage.getItem(processedKey)) {
        // Already processed, just clean up URL
        window.history.replaceState({}, document.title, window.location.pathname)
        return
      }

      if (sessionId) {
        // Mark as processing to prevent duplicate calls
        sessionStorage.setItem(processedKey, "true")

        // Verify the checkout session and update the database immediately
        // Add retry logic for when the endpoint is still compiling
        try {
          let response: Response | null = null
          let retries = 3

          while (retries > 0 && !response) {
            try {
              response = await fetch("/api/stripe/verify-additional-agents-checkout", {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                },
                body: JSON.stringify({ sessionId }),
              })
              break
            } catch (fetchError) {
              retries--
              if (retries === 0) {
                throw fetchError
              }
              // Wait a bit before retrying (endpoint might be compiling)
              await new Promise((resolve) => setTimeout(resolve, 1000))
            }
          }

          const result = await response!.json()

          if (response!.ok && result.success) {
            toast({
              title: "Agents added successfully!",
              description: `${result.quantity} additional agent${result.quantity !== 1 ? "s" : ""} have been added. You can now run ${result.newLimit} agents concurrently.`,
            })
            // Clean up URL and refresh
            window.history.replaceState({}, document.title, window.location.pathname)
            // Set a refresh flag instead of reloading immediately
            setRefreshKey((prev) => prev + 1)
          } else {
            // Fallback to webhook processing
            toast({
              title: "Processing payment...",
              description: "Your additional agents will be activated shortly.",
            })
            // Clean up URL
            window.history.replaceState({}, document.title, window.location.pathname)
            // Wait for webhook, then refresh
            setTimeout(() => setRefreshKey((prev) => prev + 1), 5000)
          }
        } catch (error) {
          console.error("Error verifying checkout:", error)
          // Fallback to webhook processing
          toast({
            title: "Processing payment...",
            description: "Your additional agents will be activated shortly.",
          })
          // Clean up URL
          window.history.replaceState({}, document.title, window.location.pathname)
          // Wait for webhook, then refresh
          setTimeout(() => setRefreshKey((prev) => prev + 1), 5000)
        }
      } else {
        // No session ID, just show success message and wait for webhook
        toast({
          title: "Agents added successfully!",
          description: `${quantity} additional agent${quantity !== "1" ? "s" : ""} have been added to your subscription.`,
        })
        // Clean up URL
        window.history.replaceState({}, document.title, window.location.pathname)
        // Trigger refresh
        setTimeout(() => setRefreshKey((prev) => prev + 1), 3000)
      }
    }

    if (params.get("additional_agents_success") === "true") {
      handleAdditionalAgentsSuccess()
    } else if (params.get("additional_agents_cancelled") === "true") {
      toast({
        title: "Checkout cancelled",
        description: "No changes were made to your subscription.",
      })
      // Clean up URL
      window.history.replaceState({}, document.title, window.location.pathname)
    }
  }, [])

  useEffect(() => {
    const fetchSubscriptionInfo = async () => {
      if (user.plan !== "free" && user.stripeCustomerId) {
        setIsLoadingSubscription(true)
        const { data, error } = await getSubscriptionInfo()
        if (error) {
          // Only show error if not on trial plan without Stripe subscription
          if (user.plan !== "trial") {
            toast({
              title: "Error",
              description: "Could not load subscription details.",
              variant: "destructive",
            })
          }
        } else if (data) {
          setSubscriptionInfo(data)
        }
        setIsLoadingSubscription(false)
      } else {
        setIsLoadingSubscription(false)
      }
    }

    fetchSubscriptionInfo()
  }, [user.plan, user.stripeCustomerId, refreshKey])

  const handleStripeCheckout = async (planType: "STANDARD" | "PRO") => {
    try {
      setIsCheckoutLoading(true)
      let checkoutFn
      if (billingInterval === "yearly") {
        checkoutFn =
          planType === "STANDARD" ? createStandardYearlyCheckout : createProYearlyCheckout
      } else {
        checkoutFn = planType === "STANDARD" ? createStandardCheckout : createProCheckout
      }
      const { error } = await checkoutFn("/dashboard/settings/subscription/success")
      if (error) {
        toast({
          title: "Failed to checkout",
          description: "Please try again later",
          variant: "destructive",
        })
        return
      }
    } catch (error) {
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
    setShowCancelModal(false)

    const { error, data } = await suspendUserPlan()
    if (error) {
      toast({
        title: "Failed to cancel subscription",
        description: error,
        variant: "destructive",
      })
      setIsCancellingSubscription(false)
      return
    }

    // Track subscription cancellation
    trackSubscriptionCancelled(user.plan, "user_cancelled")

    toast({
      title: "Subscription Cancelled",
      description: "You will retain access until the end of your current billing period.",
      variant: "default",
    })

    // Update subscription info to reflect cancellation
    if (data) {
      setSubscriptionInfo((prev) =>
        prev
          ? {
              ...prev,
              cancelAtPeriodEnd: true,
              cancelAt: data.cancelAt,
              currentPeriodEnd: data.currentPeriodEnd || prev.currentPeriodEnd,
            }
          : null,
      )
    }

    setIsCancellingSubscription(false)

    // Optionally refetch to ensure we have the latest data
    if (user.plan !== "free" && user.stripeCustomerId) {
      const { data: updatedInfo } = await getSubscriptionInfo()
      if (updatedInfo) {
        setSubscriptionInfo(updatedInfo)
      }
    }
  }

  const handleRenewSubscription = async () => {
    setIsRenewingSubscription(true)

    const { error } = await renewUserPlan()
    if (error) {
      toast({
        title: "Failed to renew subscription",
        description: error,
        variant: "destructive",
      })
      return
    }

    toast({
      title: "Subscription Renewed",
      description: "Your subscription has been successfully renewed.",
      variant: "default",
    })
    window.location.reload()

    setIsRenewingSubscription(false)
  }

  const getSubscriptionType = (invoice: Stripe.Invoice) => {
    // Check invoice metadata or description for plan type
    const lineItem = invoice.lines?.data?.[0]
    const description = lineItem?.description?.toLowerCase() || ""
    const priceId = lineItem?.price?.id || ""

    // Check for trial
    if (invoice.total === 0 && description.includes("trial")) {
      return "Free Trial"
    }

    // Check for specific plan types based on description or price
    if (description.includes("pro") || priceId.includes("pro")) {
      return "Pro Plan"
    }
    if (description.includes("standard") || priceId.includes("standard")) {
      return "Standard Plan"
    }

    // Default to monthly if can't determine
    const plan = lineItem?.plan
    if (!plan) return "Subscription"
    const interval = plan.interval || "month"
    const intervalCount = plan.interval_count || 1
    if (intervalCount === 1) {
      return interval.charAt(0).toUpperCase() + interval.slice(1) + " Plan"
    }
    return `${intervalCount} ${interval}s Plan`
  }

  const formatAmount = (amount: number, currency: string = "usd") => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: currency.toUpperCase(),
    }).format(amount / 100)
  }

  const getPaymentMethod = (charge: Stripe.Charge | undefined, invoice: Stripe.Invoice) => {
    // Check if this is a trial invoice (zero amount)
    if (invoice.total === 0) {
      return <span className="text-muted-foreground text-sm">Trial (No charge)</span>
    }

    if (!charge?.payment_method_details?.card) {
      return <span className="text-muted-foreground text-sm">Processing...</span>
    }

    const card = charge.payment_method_details.card

    const getCardIcon = (brand: string) => {
      switch (brand.toLowerCase()) {
        case "visa":
          return <VisaIcon />
        case "mastercard":
          return <MastercardIcon />
        case "amex":
        case "american express":
          return <AmexIcon />
        case "discover":
          return <DiscoverIcon />
        default:
          return <GenericCardIcon />
      }
    }

    return (
      <div className="flex items-center gap-2">
        {getCardIcon(card.brand || "")}
        <span className="text-sm">•••• {card.last4 || "****"}</span>
      </div>
    )
  }

  const handleDownloadInvoice = (invoicePdfUrl: string) => {
    if (invoicePdfUrl) {
      window.open(invoicePdfUrl, "_blank")
    } else {
      toast({
        title: "Error",
        description: "Invoice PDF not available",
        variant: "destructive",
      })
    }
  }

  if (user.plan === "free") {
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
            <CardTitle>Free Plan</CardTitle>
            <CardDescription>
              You&apos;re currently on the free plan with access to {user.agentLimit} agent.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="text-muted-foreground text-sm">
              Upgrade to unlock additional features and agents.
            </div>

            <div className="mb-4 flex justify-center">
              <div className="bg-muted inline-flex rounded-lg p-1">
                <button
                  onClick={() => setBillingInterval("monthly")}
                  className={cn(
                    "rounded-md px-4 py-2 text-sm font-medium transition-all",
                    billingInterval === "monthly"
                      ? "bg-background text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  Monthly
                </button>
                <button
                  onClick={() => setBillingInterval("yearly")}
                  className={cn(
                    "rounded-md px-4 py-2 text-sm font-medium transition-all",
                    billingInterval === "yearly"
                      ? "bg-background text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  Yearly
                  <Badge variant="secondary" className="-my-1 ml-2">
                    Save 20%
                  </Badge>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-3 rounded-lg border p-4">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <h4 className="font-semibold">Standard Plan</h4>
                    <p className="text-muted-foreground text-sm">
                      3 agents with essential features
                    </p>
                  </div>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <InfoIcon className="text-muted-foreground h-4 w-4 cursor-help" />
                    </TooltipTrigger>
                    <TooltipContent variant="outline" side="left">
                      <div className="space-y-2">
                        <p className="font-semibold">Standard Plan includes:</p>
                        <ul className="space-y-1 text-xs">
                          <li>• 1 Platform</li>
                          <li>• Limited Actions</li>
                          <li>• 5 Images/month</li>
                          <li>• Digital Twin with RL</li>
                          <li>• Full Twin Customization</li>
                          <li>• Email Support</li>
                        </ul>
                      </div>
                    </TooltipContent>
                  </Tooltip>
                </div>
                <p className="text-2xl font-bold">
                  {billingInterval === "monthly" ? "$250" : "$2,400"}
                  <span className="text-muted-foreground text-sm font-normal">
                    /{billingInterval === "monthly" ? "month" : "year"}
                  </span>
                </p>
                {billingInterval === "yearly" && (
                  <p className="text-sm text-green-600">Save $600/year</p>
                )}
                <Button
                  loading={isCheckoutLoading}
                  onClick={() => handleStripeCheckout("STANDARD")}
                  className="w-full"
                  variant="outline"
                >
                  Upgrade to Standard
                </Button>
              </div>
              <div className="space-y-3 rounded-lg border p-4">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <h4 className="font-semibold">Pro Plan</h4>
                    <p className="text-muted-foreground text-sm">
                      Up to 10 agents +$350/month per additional agent
                    </p>
                  </div>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <InfoIcon className="text-muted-foreground h-4 w-4 cursor-help" />
                    </TooltipTrigger>
                    <TooltipContent variant="outline" side="left">
                      <div className="space-y-2">
                        <p className="font-semibold">Pro Plan includes:</p>
                        <ul className="space-y-1 text-xs">
                          <li>• 1 Platform</li>
                          <li>• Unlimited Actions</li>
                          <li>• Unlimited Images</li>
                          <li>• Digital Twin with RL</li>
                          <li>• Full Twin Customization</li>
                          <li>• AI Scheduling</li>
                          <li>• Hands-off Mode</li>
                          <li>• Slack Connect</li>
                          <li>• Additional Agents ($350/ea)</li>
                        </ul>
                      </div>
                    </TooltipContent>
                  </Tooltip>
                </div>
                <p className="text-2xl font-bold">
                  {billingInterval === "monthly" ? "$500" : "$4,800"}
                  <span className="text-muted-foreground text-sm font-normal">
                    /{billingInterval === "monthly" ? "month" : "year"}
                  </span>
                </p>
                {billingInterval === "yearly" && (
                  <p className="text-sm text-green-600">Save $1,200/year</p>
                )}
                <Button
                  loading={isCheckoutLoading}
                  onClick={() => handleStripeCheckout("PRO")}
                  className="w-full"
                >
                  Upgrade to Pro
                </Button>
              </div>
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
      </div>
    )
  }

  // For trials, we need to check if there's a subscription with cancel_at_period_end
  // If no subscription info is loaded for a trial user, they haven't cancelled
  const isCancelled = subscriptionInfo?.cancelAtPeriodEnd || false
  const isTrialing = subscriptionInfo?.status === "trialing" || user.plan === "trial"

  // Special handling for trial users - they might have cancelled but still show as "trial" plan
  // until the webhook updates their plan to "free"
  const isCancelledTrial = isTrialing && isCancelled

  const periodEndDate = subscriptionInfo?.currentPeriodEnd
    ? new Date(subscriptionInfo.currentPeriodEnd * 1000).toLocaleDateString()
    : user.trialEndsAt
      ? new Date(user.trialEndsAt).toLocaleDateString()
      : ""

  const getPlanDisplayName = () => {
    if (isTrialing) {
      // During trial, show which plan they're trialing based on agent limit
      return user.agentLimit === 3 ? "Free Trial (Standard)" : "Free Trial (Pro)"
    }
    // For paid plans, use the actual plan field as the source of truth
    if (user.plan === "standard") return "Standard Plan"
    if (user.plan === "pro") return "Pro Plan"
    return "Monthly Plan"
  }

  const handlePlanChange = async (newPlan: "STANDARD" | "PRO") => {
    // If user is on a paid plan, they need to change their subscription
    if (user.plan === "standard" || user.plan === "pro") {
      // Show confirmation modal
      setPendingPlanChange(newPlan)
      setShowPlanChangeModal(true)
    } else {
      // Otherwise, redirect to checkout
      await handleStripeCheckout(newPlan)
    }
  }

  const confirmPlanChange = async () => {
    if (!pendingPlanChange) return

    setShowPlanChangeModal(false)
    setIsCheckoutLoading(true)

    const { data, error } = await updateSubscriptionPlan({
      targetPlan: pendingPlanChange,
      billingInterval: user.billingInterval || "monthly",
    })

    if (error) {
      toast({
        title: "Failed to update plan",
        description: error,
        variant: "destructive",
      })
    } else if (data) {
      // Track subscription upgrade/downgrade
      trackSubscriptionUpgraded(user.plan, pendingPlanChange.toLowerCase())

      // Format the upcoming invoice amount
      const formattedAmount = formatAmount(
        data.upcomingInvoice.amountDue,
        data.upcomingInvoice.currency,
      )

      toast({
        title: "Plan Updated Successfully",
        description: `Your plan has been updated. ${data.upcomingInvoice.amountDue > 0 ? `You'll be charged ${formattedAmount} on your next billing date.` : `You'll receive a credit of ${formatAmount(-data.upcomingInvoice.amountDue, data.upcomingInvoice.currency)} on your next invoice.`}`,
        variant: "default",
      })

      // Reload the page to reflect the changes
      setTimeout(() => {
        window.location.reload()
      }, 2000)
    }

    setIsCheckoutLoading(false)
    setPendingPlanChange(null)
  }

  // Show loading skeleton while fetching subscription info
  if (isLoadingSubscription) {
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

      {/* Pro users: 2-column grid layout */}
      {user.plan === "pro" || (user.plan === "trial" && user.agentLimit === 10) ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <AdditionalAgentsSettingsCard
            user={user}
            onUpdate={() => {
              setRefreshKey((prev) => prev + 1)
              setTimeout(() => window.location.reload(), 1500)
            }}
          />
          <Card>
            <CardHeader>
              <div className="flex items-start justify-between">
                <div className="space-y-1.5">
                  <CardTitle>{getPlanDisplayName()}</CardTitle>
                  <CardDescription>
                    {isTrialing
                      ? `Your free trial gives you access to ${user.agentLimit} agents and ends on ${periodEndDate}.`
                      : isCancelled
                        ? "Your subscription has been cancelled and will expire at the end of your current billing period."
                        : `You're currently subscribed to the ${user.plan} plan with access to ${user.agentLimit} agents.`}
                  </CardDescription>
                </div>
                {!isCancelled &&
                  (user.plan === "standard" || user.plan === "pro" || user.plan === "trial") && (
                    <Button
                      onClick={() => setShowCancelModal(true)}
                      variant="ghost"
                      size="sm"
                      className="text-muted-foreground hover:text-destructive transition-colors"
                    >
                      Cancel Subscription
                    </Button>
                  )}
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <h4 className="text-sm font-medium">Plan Details</h4>
                  <div className="text-muted-foreground text-sm">
                    <div>Plan: {getPlanDisplayName()}</div>
                    <div>Agent Limit: {user.agentLimit}</div>
                    <div>Billing: {user.billingInterval === "yearly" ? "Yearly" : "Monthly"}</div>
                    {isLoadingSubscription ? (
                      <div>Status: Loading...</div>
                    ) : (
                      <>
                        <div>
                          Status: {isTrialing ? "Trial" : (subscriptionInfo?.status ?? "Active")}
                        </div>
                        {(isCancelled || isTrialing) && periodEndDate && (
                          <div>
                            {isTrialing ? "Trial ends" : "Expires"} on: {periodEndDate}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>

                <div className="space-y-2">
                  <h4 className="text-sm font-medium">Account Info</h4>
                  <div className="text-muted-foreground text-sm">
                    <div>Email: {user.email}</div>
                    {user.stripeCustomerId && <div>Customer ID: {user.stripeCustomerId}</div>}
                  </div>
                </div>
              </div>

              <div className="border-t pt-4">
                {isTrialing && !isCancelled ? (
                  <div className="space-y-4">
                    <div className="mb-4 flex justify-center">
                      <div className="bg-muted inline-flex rounded-lg p-1">
                        <button
                          onClick={() => setBillingInterval("monthly")}
                          className={cn(
                            "rounded-md px-4 py-2 text-sm font-medium transition-all",
                            billingInterval === "monthly"
                              ? "bg-background text-foreground shadow-sm"
                              : "text-muted-foreground hover:text-foreground",
                          )}
                        >
                          Monthly
                        </button>
                        <button
                          onClick={() => setBillingInterval("yearly")}
                          className={cn(
                            "rounded-md px-4 py-2 text-sm font-medium transition-all",
                            billingInterval === "yearly"
                              ? "bg-background text-foreground shadow-sm"
                              : "text-muted-foreground hover:text-foreground",
                          )}
                        >
                          Yearly
                          <Badge variant="secondary" className="-my-1 ml-2">
                            Save 20%
                          </Badge>
                        </button>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      {/* Only show Standard plan if user is not already on a Standard trial */}
                      {user.agentLimit !== 3 && (
                        <div className="space-y-3 rounded-lg border p-4">
                          <div className="flex items-start justify-between">
                            <div className="flex-1">
                              <h4 className="font-semibold">Standard Plan</h4>
                              <p className="text-muted-foreground text-sm">
                                3 agents with essential features
                              </p>
                            </div>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <InfoIcon className="text-muted-foreground h-4 w-4 cursor-help" />
                              </TooltipTrigger>
                              <TooltipContent variant="outline" side="left">
                                <div className="space-y-2">
                                  <p className="font-semibold">Standard Plan includes:</p>
                                  <ul className="space-y-1 text-xs">
                                    <li>• 1 Platform</li>
                                    <li>• Limited Actions</li>
                                    <li>• 5 Images/month</li>
                                    <li>• Digital Twin with RL</li>
                                    <li>• Full Twin Customization</li>
                                    <li>• Email Support</li>
                                  </ul>
                                </div>
                              </TooltipContent>
                            </Tooltip>
                          </div>
                          <p className="text-2xl font-bold">
                            {billingInterval === "monthly" ? "$250" : "$2,400"}
                            <span className="text-muted-foreground text-sm font-normal">
                              /{billingInterval === "monthly" ? "month" : "year"}
                            </span>
                          </p>
                          {billingInterval === "yearly" && (
                            <p className="text-sm text-green-600">Save $600/year</p>
                          )}
                          <Button
                            loading={isCheckoutLoading}
                            onClick={() => handleStripeCheckout("STANDARD")}
                            className="w-full"
                            variant="outline"
                          >
                            Upgrade to Standard
                          </Button>
                        </div>
                      )}
                      {/* Only show Pro plan if user is not already on a Pro trial */}
                      {user.agentLimit !== 10 && (
                        <div className="space-y-3 rounded-lg border p-4">
                          <div className="flex items-start justify-between">
                            <div className="flex-1">
                              <h4 className="font-semibold">Pro Plan</h4>
                              <p className="text-muted-foreground text-sm">
                                Up to 10 agents +$350/month per additional agent
                              </p>
                            </div>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <InfoIcon className="text-muted-foreground h-4 w-4 cursor-help" />
                              </TooltipTrigger>
                              <TooltipContent variant="outline" side="left">
                                <div className="space-y-2">
                                  <p className="font-semibold">Pro Plan includes:</p>
                                  <ul className="space-y-1 text-xs">
                                    <li>• 1 Platform</li>
                                    <li>• Unlimited Actions</li>
                                    <li>• Unlimited Images</li>
                                    <li>• Digital Twin with RL</li>
                                    <li>• Full Twin Customization</li>
                                    <li>• AI Scheduling</li>
                                    <li>• Hands-off Mode</li>
                                    <li>• Slack Connect</li>
                                    <li>• Additional Agents ($350/ea)</li>
                                  </ul>
                                </div>
                              </TooltipContent>
                            </Tooltip>
                          </div>
                          <p className="text-2xl font-bold">
                            {billingInterval === "monthly" ? "$500" : "$4,800"}
                            <span className="text-muted-foreground text-sm font-normal">
                              /{billingInterval === "monthly" ? "month" : "year"}
                            </span>
                          </p>
                          {billingInterval === "yearly" && (
                            <p className="text-sm text-green-600">Save $1,200/year</p>
                          )}
                          <Button
                            loading={isCheckoutLoading}
                            onClick={() => handleStripeCheckout("PRO")}
                            className="w-full"
                          >
                            Upgrade to Pro
                          </Button>
                        </div>
                      )}
                    </div>
                    <div className="mt-4 space-y-2 text-center">
                      <p className="text-muted-foreground text-sm">
                        Experience the full power of AI agents during your trial
                      </p>
                      <p className="text-muted-foreground text-xs">
                        Upgrade before {periodEndDate} to seamlessly continue growing your digital
                        presence.
                      </p>
                    </div>
                  </div>
                ) : isCancelled ? (
                  // For cancelled subscriptions
                  <div className="space-y-4">
                    {isCancelledTrial ? (
                      // Cancelled trial - show upgrade options
                      <>
                        <div className="mb-2 flex justify-center">
                          <div className="bg-muted inline-flex rounded-lg p-1">
                            <button
                              onClick={() => setBillingInterval("monthly")}
                              className={cn(
                                "rounded-md px-4 py-2 text-sm font-medium transition-all",
                                billingInterval === "monthly"
                                  ? "bg-background text-foreground shadow-sm"
                                  : "text-muted-foreground hover:text-foreground",
                              )}
                            >
                              Monthly
                            </button>
                            <button
                              onClick={() => setBillingInterval("yearly")}
                              className={cn(
                                "rounded-md px-4 py-2 text-sm font-medium transition-all",
                                billingInterval === "yearly"
                                  ? "bg-background text-foreground shadow-sm"
                                  : "text-muted-foreground hover:text-foreground",
                              )}
                            >
                              Yearly
                              <Badge variant="secondary" className="-my-1 ml-2">
                                Save 20%
                              </Badge>
                            </button>
                          </div>
                        </div>
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                          <div className="space-y-2 rounded-lg border p-4">
                            <div className="flex items-start justify-between">
                              <div className="flex-1">
                                <h4 className="font-semibold">Standard Plan</h4>
                                <p className="text-muted-foreground text-sm">
                                  3 agents with essential features
                                </p>
                              </div>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <InfoIcon className="text-muted-foreground h-4 w-4 cursor-help" />
                                </TooltipTrigger>
                                <TooltipContent variant="outline" side="left">
                                  <div className="space-y-2">
                                    <p className="font-semibold">Standard Plan includes:</p>
                                    <ul className="space-y-1 text-xs">
                                      <li>• 1 Platform</li>
                                      <li>• Limited Actions</li>
                                      <li>• 5 Images/month</li>
                                      <li>• Digital Twin with RL</li>
                                      <li>• Full Twin Customization</li>
                                      <li>• Email Support</li>
                                    </ul>
                                  </div>
                                </TooltipContent>
                              </Tooltip>
                            </div>
                            <p className="text-2xl font-bold">
                              {billingInterval === "monthly" ? "$250" : "$2,400"}
                              <span className="text-muted-foreground text-sm font-normal">
                                /{billingInterval === "monthly" ? "month" : "year"}
                              </span>
                            </p>
                            {billingInterval === "yearly" && (
                              <p className="text-sm text-green-600">Save $600/year</p>
                            )}
                            <Button
                              loading={isCheckoutLoading}
                              onClick={() => handleStripeCheckout("STANDARD")}
                              className="w-full"
                              variant="outline"
                            >
                              Choose Standard
                            </Button>
                          </div>
                          <div className="space-y-2 rounded-lg border p-4">
                            <div className="flex items-start justify-between">
                              <div className="flex-1">
                                <h4 className="font-semibold">Pro Plan</h4>
                                <p className="text-muted-foreground text-sm">
                                  Up to 10 agents +$350/month per additional agent
                                </p>
                              </div>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <InfoIcon className="text-muted-foreground h-4 w-4 cursor-help" />
                                </TooltipTrigger>
                                <TooltipContent variant="outline" side="left">
                                  <div className="space-y-2">
                                    <p className="font-semibold">Pro Plan includes:</p>
                                    <ul className="space-y-1 text-xs">
                                      <li>• 1 Platform</li>
                                      <li>• Unlimited Actions</li>
                                      <li>• Unlimited Images</li>
                                      <li>• Digital Twin with RL</li>
                                      <li>• Full Twin Customization</li>
                                      <li>• AI Scheduling</li>
                                      <li>• Hands-off Mode</li>
                                      <li>• Slack Connect</li>
                                      <li>• Additional Agents ($350/ea)</li>
                                    </ul>
                                  </div>
                                </TooltipContent>
                              </Tooltip>
                            </div>
                            <p className="text-2xl font-bold">
                              {billingInterval === "monthly" ? "$500" : "$4,800"}
                              <span className="text-muted-foreground text-sm font-normal">
                                /{billingInterval === "monthly" ? "month" : "year"}
                              </span>
                            </p>
                            {billingInterval === "yearly" && (
                              <p className="text-sm text-green-600">Save $1,200/year</p>
                            )}
                            <Button
                              loading={isCheckoutLoading}
                              onClick={() => handleStripeCheckout("PRO")}
                              className="w-full"
                            >
                              Choose Pro
                            </Button>
                          </div>
                        </div>
                        <div className="mt-4 space-y-2 text-center">
                          <p className="text-muted-foreground text-sm">
                            Don&apos;t lose your progress! Choose a plan to continue after{" "}
                            {periodEndDate}
                          </p>
                          <p className="text-muted-foreground text-xs">
                            Your agents and data will remain safe until your trial expires.
                          </p>
                        </div>
                      </>
                    ) : (
                      // Cancelled paid subscription - show renew button
                      <>
                        <Button
                          onClick={handleRenewSubscription}
                          loading={isRenewingSubscription || isLoadingSubscription}
                          className="w-full"
                        >
                          Renew Subscription
                        </Button>
                        <p className="text-muted-foreground text-center text-xs">
                          {periodEndDate && `You'll retain access until ${periodEndDate}.`}
                        </p>
                      </>
                    )}
                  </div>
                ) : (
                  <div className="space-y-4">
                    {/* Show plan change options for paid users */}
                    {(user.plan === "standard" || user.plan === "pro") &&
                      !isLoadingSubscription && (
                        <div className="space-y-3">
                          <h4 className="text-sm font-medium">Change Plan</h4>
                          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                            {user.plan === "standard" && (
                              <div className="space-y-2 rounded-lg border p-3">
                                <h5 className="text-sm font-medium">Upgrade to Pro</h5>
                                <p className="text-muted-foreground text-xs">Get up to 10 agents</p>
                                <Button
                                  onClick={() => handlePlanChange("PRO")}
                                  size="sm"
                                  className="w-full"
                                  loading={isCheckoutLoading}
                                >
                                  Upgrade to Pro
                                </Button>
                              </div>
                            )}
                            {user.plan === "pro" && (
                              <div className="space-y-2 rounded-lg border p-3">
                                <h5 className="text-sm font-medium">Downgrade to Standard</h5>
                                <p className="text-muted-foreground text-xs">Limited to 3 agents</p>
                                <Button
                                  onClick={() => handlePlanChange("STANDARD")}
                                  variant="outline"
                                  size="sm"
                                  className="w-full"
                                  loading={isCheckoutLoading}
                                >
                                  Downgrade to Standard
                                </Button>
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      ) : (
        <Card>
          <CardHeader>
            <div className="flex items-start justify-between">
              <div className="space-y-1.5">
                <CardTitle>{getPlanDisplayName()}</CardTitle>
                <CardDescription>
                  {isTrialing
                    ? `Your free trial gives you access to ${user.agentLimit} agents and ends on ${periodEndDate}.`
                    : isCancelled
                      ? "Your subscription has been cancelled and will expire at the end of your current billing period."
                      : `You're currently subscribed to the ${user.plan} plan with access to ${user.agentLimit} agents.`}
                </CardDescription>
              </div>
              {/* Cancel button at top right - only show for active subscriptions */}
              {!isCancelled &&
                (user.plan === "standard" || user.plan === "pro" || user.plan === "trial") && (
                  <Button
                    onClick={() => setShowCancelModal(true)}
                    variant="ghost"
                    size="sm"
                    className="text-muted-foreground hover:text-destructive transition-colors"
                  >
                    Cancel Subscription
                  </Button>
                )}
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <h4 className="text-sm font-medium">Plan Details</h4>
                <div className="text-muted-foreground text-sm">
                  <div>Plan: {getPlanDisplayName()}</div>
                  <div>Agent Limit: {user.agentLimit}</div>
                  <div>Billing: {user.billingInterval === "yearly" ? "Yearly" : "Monthly"}</div>
                  {isLoadingSubscription ? (
                    <div>Status: Loading...</div>
                  ) : (
                    <>
                      <div>
                        Status: {isTrialing ? "Trial" : (subscriptionInfo?.status ?? "Active")}
                      </div>
                      {(isCancelled || isTrialing) && periodEndDate && (
                        <div>
                          {isTrialing ? "Trial ends" : "Expires"} on: {periodEndDate}
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <h4 className="text-sm font-medium">Account Info</h4>
                <div className="text-muted-foreground text-sm">
                  <div>Email: {user.email}</div>
                  {user.stripeCustomerId && <div>Customer ID: {user.stripeCustomerId}</div>}
                </div>
              </div>
            </div>

            <div className="border-t pt-4">
              {isTrialing && !isCancelled ? (
                <div className="space-y-4">
                  <div className="mb-4 flex justify-center">
                    <div className="bg-muted inline-flex rounded-lg p-1">
                      <button
                        onClick={() => setBillingInterval("monthly")}
                        className={cn(
                          "rounded-md px-4 py-2 text-sm font-medium transition-all",
                          billingInterval === "monthly"
                            ? "bg-background text-foreground shadow-sm"
                            : "text-muted-foreground hover:text-foreground",
                        )}
                      >
                        Monthly
                      </button>
                      <button
                        onClick={() => setBillingInterval("yearly")}
                        className={cn(
                          "rounded-md px-4 py-2 text-sm font-medium transition-all",
                          billingInterval === "yearly"
                            ? "bg-background text-foreground shadow-sm"
                            : "text-muted-foreground hover:text-foreground",
                        )}
                      >
                        Yearly
                        <Badge variant="secondary" className="-my-1 ml-2">
                          Save 20%
                        </Badge>
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    {/* Only show Standard plan if user is not already on a Standard trial */}
                    {user.agentLimit !== 3 && (
                      <div className="space-y-3 rounded-lg border p-4">
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <h4 className="font-semibold">Standard Plan</h4>
                            <p className="text-muted-foreground text-sm">
                              3 agents with essential features
                            </p>
                          </div>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <InfoIcon className="text-muted-foreground h-4 w-4 cursor-help" />
                            </TooltipTrigger>
                            <TooltipContent variant="outline" side="left">
                              <div className="space-y-2">
                                <p className="font-semibold">Standard Plan includes:</p>
                                <ul className="space-y-1 text-xs">
                                  <li>• 1 Platform</li>
                                  <li>• Limited Actions</li>
                                  <li>• 5 Images/month</li>
                                  <li>• Digital Twin with RL</li>
                                  <li>• Full Twin Customization</li>
                                  <li>• Email Support</li>
                                </ul>
                              </div>
                            </TooltipContent>
                          </Tooltip>
                        </div>
                        <p className="text-2xl font-bold">
                          {billingInterval === "monthly" ? "$250" : "$2,400"}
                          <span className="text-muted-foreground text-sm font-normal">
                            /{billingInterval === "monthly" ? "month" : "year"}
                          </span>
                        </p>
                        {billingInterval === "yearly" && (
                          <p className="text-sm text-green-600">Save $600/year</p>
                        )}
                        <Button
                          loading={isCheckoutLoading}
                          onClick={() => handleStripeCheckout("STANDARD")}
                          className="w-full"
                          variant="outline"
                        >
                          Upgrade to Standard
                        </Button>
                      </div>
                    )}
                    {/* Only show Pro plan if user is not already on a Pro trial */}
                    {user.agentLimit !== 10 && (
                      <div className="space-y-3 rounded-lg border p-4">
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <h4 className="font-semibold">Pro Plan</h4>
                            <p className="text-muted-foreground text-sm">
                              Up to 10 agents +$350/month per additional agent
                            </p>
                          </div>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <InfoIcon className="text-muted-foreground h-4 w-4 cursor-help" />
                            </TooltipTrigger>
                            <TooltipContent variant="outline" side="left">
                              <div className="space-y-2">
                                <p className="font-semibold">Pro Plan includes:</p>
                                <ul className="space-y-1 text-xs">
                                  <li>• 1 Platform</li>
                                  <li>• Unlimited Actions</li>
                                  <li>• Unlimited Images</li>
                                  <li>• Digital Twin with RL</li>
                                  <li>• Full Twin Customization</li>
                                  <li>• AI Scheduling</li>
                                  <li>• Hands-off Mode</li>
                                  <li>• Slack Connect</li>
                                  <li>• Additional Agents ($350/ea)</li>
                                </ul>
                              </div>
                            </TooltipContent>
                          </Tooltip>
                        </div>
                        <p className="text-2xl font-bold">
                          {billingInterval === "monthly" ? "$500" : "$4,800"}
                          <span className="text-muted-foreground text-sm font-normal">
                            /{billingInterval === "monthly" ? "month" : "year"}
                          </span>
                        </p>
                        {billingInterval === "yearly" && (
                          <p className="text-sm text-green-600">Save $1,200/year</p>
                        )}
                        <Button
                          loading={isCheckoutLoading}
                          onClick={() => handleStripeCheckout("PRO")}
                          className="w-full"
                        >
                          Upgrade to Pro
                        </Button>
                      </div>
                    )}
                  </div>
                  <div className="mt-4 space-y-2 text-center">
                    <p className="text-muted-foreground text-sm">
                      Experience the full power of AI agents during your trial
                    </p>
                    <p className="text-muted-foreground text-xs">
                      Upgrade before {periodEndDate} to seamlessly continue growing your digital
                      presence.
                    </p>
                  </div>
                </div>
              ) : isCancelled ? (
                // For cancelled subscriptions
                <div className="space-y-4">
                  {isCancelledTrial ? (
                    // Cancelled trial - show upgrade options
                    <>
                      <div className="mb-2 flex justify-center">
                        <div className="bg-muted inline-flex rounded-lg p-1">
                          <button
                            onClick={() => setBillingInterval("monthly")}
                            className={cn(
                              "rounded-md px-4 py-2 text-sm font-medium transition-all",
                              billingInterval === "monthly"
                                ? "bg-background text-foreground shadow-sm"
                                : "text-muted-foreground hover:text-foreground",
                            )}
                          >
                            Monthly
                          </button>
                          <button
                            onClick={() => setBillingInterval("yearly")}
                            className={cn(
                              "rounded-md px-4 py-2 text-sm font-medium transition-all",
                              billingInterval === "yearly"
                                ? "bg-background text-foreground shadow-sm"
                                : "text-muted-foreground hover:text-foreground",
                            )}
                          >
                            Yearly
                            <Badge variant="secondary" className="-my-1 ml-2">
                              Save 20%
                            </Badge>
                          </button>
                        </div>
                      </div>
                      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        <div className="space-y-2 rounded-lg border p-4">
                          <div className="flex items-start justify-between">
                            <div className="flex-1">
                              <h4 className="font-semibold">Standard Plan</h4>
                              <p className="text-muted-foreground text-sm">
                                3 agents with essential features
                              </p>
                            </div>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <InfoIcon className="text-muted-foreground h-4 w-4 cursor-help" />
                              </TooltipTrigger>
                              <TooltipContent variant="outline" side="left">
                                <div className="space-y-2">
                                  <p className="font-semibold">Standard Plan includes:</p>
                                  <ul className="space-y-1 text-xs">
                                    <li>• 1 Platform</li>
                                    <li>• Limited Actions</li>
                                    <li>• 5 Images/month</li>
                                    <li>• Digital Twin with RL</li>
                                    <li>• Full Twin Customization</li>
                                    <li>• Email Support</li>
                                  </ul>
                                </div>
                              </TooltipContent>
                            </Tooltip>
                          </div>
                          <p className="text-2xl font-bold">
                            {billingInterval === "monthly" ? "$250" : "$2,400"}
                            <span className="text-muted-foreground text-sm font-normal">
                              /{billingInterval === "monthly" ? "month" : "year"}
                            </span>
                          </p>
                          {billingInterval === "yearly" && (
                            <p className="text-sm text-green-600">Save $600/year</p>
                          )}
                          <Button
                            loading={isCheckoutLoading}
                            onClick={() => handleStripeCheckout("STANDARD")}
                            className="w-full"
                            variant="outline"
                          >
                            Choose Standard
                          </Button>
                        </div>
                        <div className="space-y-2 rounded-lg border p-4">
                          <div className="flex items-start justify-between">
                            <div className="flex-1">
                              <h4 className="font-semibold">Pro Plan</h4>
                              <p className="text-muted-foreground text-sm">
                                Up to 10 agents +$350/month per additional agent
                              </p>
                            </div>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <InfoIcon className="text-muted-foreground h-4 w-4 cursor-help" />
                              </TooltipTrigger>
                              <TooltipContent variant="outline" side="left">
                                <div className="space-y-2">
                                  <p className="font-semibold">Pro Plan includes:</p>
                                  <ul className="space-y-1 text-xs">
                                    <li>• 1 Platform</li>
                                    <li>• Unlimited Actions</li>
                                    <li>• Unlimited Images</li>
                                    <li>• Digital Twin with RL</li>
                                    <li>• Full Twin Customization</li>
                                    <li>• AI Scheduling</li>
                                    <li>• Hands-off Mode</li>
                                    <li>• Slack Connect</li>
                                    <li>• Additional Agents ($350/ea)</li>
                                  </ul>
                                </div>
                              </TooltipContent>
                            </Tooltip>
                          </div>
                          <p className="text-2xl font-bold">
                            {billingInterval === "monthly" ? "$500" : "$4,800"}
                            <span className="text-muted-foreground text-sm font-normal">
                              /{billingInterval === "monthly" ? "month" : "year"}
                            </span>
                          </p>
                          {billingInterval === "yearly" && (
                            <p className="text-sm text-green-600">Save $1,200/year</p>
                          )}
                          <Button
                            loading={isCheckoutLoading}
                            onClick={() => handleStripeCheckout("PRO")}
                            className="w-full"
                          >
                            Choose Pro
                          </Button>
                        </div>
                      </div>
                      <div className="mt-4 space-y-2 text-center">
                        <p className="text-muted-foreground text-sm">
                          Don&apos;t lose your progress! Choose a plan to continue after{" "}
                          {periodEndDate}
                        </p>
                        <p className="text-muted-foreground text-xs">
                          Your agents and data will remain safe until your trial expires.
                        </p>
                      </div>
                    </>
                  ) : (
                    // Cancelled paid subscription - show renew button
                    <>
                      <Button
                        onClick={handleRenewSubscription}
                        loading={isRenewingSubscription || isLoadingSubscription}
                        className="w-full"
                      >
                        Renew Subscription
                      </Button>
                      <p className="text-muted-foreground text-center text-xs">
                        {periodEndDate && `You'll retain access until ${periodEndDate}.`}
                      </p>
                    </>
                  )}
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Show plan change options for paid users */}
                  {(user.plan === "standard" || user.plan === "pro") && !isLoadingSubscription && (
                    <div className="space-y-3">
                      <h4 className="text-sm font-medium">Change Plan</h4>
                      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                        {user.plan === "standard" && (
                          <div className="space-y-2 rounded-lg border p-3">
                            <h5 className="text-sm font-medium">Upgrade to Pro</h5>
                            <p className="text-muted-foreground text-xs">Get up to 10 agents</p>
                            <Button
                              onClick={() => handlePlanChange("PRO")}
                              size="sm"
                              className="w-full"
                              loading={isCheckoutLoading}
                            >
                              Upgrade to Pro
                            </Button>
                          </div>
                        )}
                        {user.plan === "pro" && (
                          <div className="space-y-2 rounded-lg border p-3">
                            <h5 className="text-sm font-medium">Downgrade to Standard</h5>
                            <p className="text-muted-foreground text-xs">Limited to 3 agents</p>
                            <Button
                              onClick={() => handlePlanChange("STANDARD")}
                              variant="outline"
                              size="sm"
                              className="w-full"
                              loading={isCheckoutLoading}
                            >
                              Downgrade to Standard
                            </Button>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Billing History</CardTitle>
          <CardDescription>Your recent billing history and invoices.</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Payment Method</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoadingSubscription ? (
                <TableRow>
                  <TableCell colSpan={5} className="py-8 text-center">
                    Loading billing history...
                  </TableCell>
                </TableRow>
              ) : subscriptionInfo?.invoices && subscriptionInfo.invoices.length > 0 ? (
                subscriptionInfo.invoices.map((invoice) => {
                  const charge = subscriptionInfo.charges?.find((c) => c.invoice === invoice.id)

                  return (
                    <TableRow key={invoice.id}>
                      <TableCell>{new Date(invoice.created * 1000).toLocaleDateString()}</TableCell>
                      <TableCell>{getSubscriptionType(invoice)}</TableCell>
                      <TableCell>{formatAmount(invoice.total, invoice.currency)}</TableCell>
                      <TableCell>{getPaymentMethod(charge, invoice)}</TableCell>
                      <TableCell>
                        <Button
                          onClick={() => handleDownloadInvoice(invoice.invoice_pdf || "")}
                          variant="outline"
                          size="sm"
                          className="p-2"
                        >
                          <Download className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  )
                })
              ) : (
                <TableRow>
                  <TableCell colSpan={5} className="text-muted-foreground py-8 text-center">
                    No billing history available
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Cancel Subscription Modal */}
      <Dialog open={showCancelModal} onOpenChange={setShowCancelModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancel Subscription</DialogTitle>
            <DialogDescription asChild>
              <div className="space-y-2">
                <p>Are you sure you want to cancel your {getPlanDisplayName()}?</p>
                <p className="font-medium">What happens when you cancel:</p>
                <ul className="list-inside list-disc space-y-1 text-sm">
                  <li>You&apos;ll keep access until {periodEndDate}</li>
                  <li>Your agents will continue running until then</li>
                  <li>You can renew anytime before expiration</li>
                  <li>
                    After expiration, you&apos;ll be downgraded to the free plan (1 agent limit)
                  </li>
                </ul>
              </div>
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCancelModal(false)}>
              Keep Subscription
            </Button>
            <Button
              variant="destructive"
              onClick={handleCancelSubscription}
              loading={isCancellingSubscription}
            >
              Yes, Cancel Subscription
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Plan Change Modal */}
      <Dialog open={showPlanChangeModal} onOpenChange={setShowPlanChangeModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {pendingPlanChange === "PRO" && user.plan === "standard" ? "Upgrade" : "Change"} to{" "}
              {pendingPlanChange === "PRO" ? "Pro" : "Standard"} Plan
            </DialogTitle>
            <DialogDescription asChild>
              <div className="space-y-2">
                <p>
                  {pendingPlanChange === "PRO" && user.plan === "standard"
                    ? "You're upgrading from Standard to Pro plan."
                    : pendingPlanChange === "STANDARD" && user.plan === "pro"
                      ? "You're downgrading from Pro to Standard plan."
                      : `You're changing to the ${pendingPlanChange === "PRO" ? "Pro" : "Standard"} plan.`}
                </p>

                {pendingPlanChange === "STANDARD" && user.plan === "pro" && (
                  <>
                    <p className="text-destructive font-medium">Important:</p>
                    <ul className="list-inside list-disc space-y-1 text-sm">
                      <li>Your agent limit will be reduced from 10 to 3</li>
                      <li>If you have more than 3 agents, excess agents will be stopped</li>
                      <li>
                        You&apos;ll lose access to Pro features (AI Scheduling, Hands-off Mode,
                        etc.)
                      </li>
                    </ul>
                  </>
                )}

                <p className="font-medium">Billing:</p>
                <ul className="list-inside list-disc space-y-1 text-sm">
                  <li>Changes take effect immediately</li>
                  <li>We&apos;ll calculate prorated charges/credits automatically</li>
                  <li>You&apos;ll see the adjusted amount on your next invoice</li>
                </ul>
              </div>
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setShowPlanChangeModal(false)
                setPendingPlanChange(null)
              }}
            >
              Cancel
            </Button>
            <Button
              onClick={confirmPlanChange}
              loading={isCheckoutLoading}
              variant={
                pendingPlanChange === "STANDARD" && user.plan === "pro" ? "destructive" : "primary"
              }
            >
              Confirm{" "}
              {pendingPlanChange === "PRO" && user.plan === "standard" ? "Upgrade" : "Change"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
