"use client"

import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { toast } from "@/utils/toast"
import { UserInfo } from "@/types/user"
import { createStandardCheckout, createProCheckout, createStandardYearlyCheckout, createProYearlyCheckout } from "@/mutations/stripe/stripe-client"
import { renewUserPlan } from "@/mutations/stripe/renewUserPlan"
import { suspendUserPlan } from "@/mutations/stripe/suspendUserPlan"
import { getSubscriptionInfo } from "@/fetches/user/getSubscriptionInfo"
import { Download } from "lucide-react"
import Stripe from "stripe"
import { VisaIcon, MastercardIcon, AmexIcon, DiscoverIcon, GenericCardIcon } from "./payment-icons"
import { cn } from "@/utils/ui/utils"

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
  const [isCancellingSubscription, setIsCancellingSubscription] =
    useState(false)
  const [isRenewingSubscription, setIsRenewingSubscription] = useState(false)
  const [subscriptionInfo, setSubscriptionInfo] =
    useState<SubscriptionInfo | null>(null)
  const [isLoadingSubscription, setIsLoadingSubscription] = useState(true)
  const [billingInterval, setBillingInterval] = useState<"monthly" | "yearly">("monthly")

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
  }, [user.plan, user.stripeCustomerId])

  const handleStripeCheckout = async (planType: "STANDARD" | "PRO") => {
    try {
      setIsCheckoutLoading(true)
      let checkoutFn
      if (billingInterval === "yearly") {
        checkoutFn = planType === "STANDARD" ? createStandardYearlyCheckout : createProYearlyCheckout
      } else {
        checkoutFn = planType === "STANDARD" ? createStandardCheckout : createProCheckout
      }
      const { error } = await checkoutFn(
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
    const description = lineItem?.description?.toLowerCase() || ''
    const priceId = lineItem?.price?.id || ''
    
    // Check for trial
    if (invoice.total === 0 && description.includes('trial')) {
      return "Free Trial"
    }
    
    // Check for specific plan types based on description or price
    if (description.includes('pro') || priceId.includes('pro')) {
      return "Pro Plan"
    }
    if (description.includes('standard') || priceId.includes('standard')) {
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

  const formatAmount = (amount: number, currency: string = 'usd') => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency.toUpperCase(),
    }).format(amount / 100)
  }

  const getPaymentMethod = (charge: Stripe.Charge | undefined, invoice: Stripe.Invoice) => {
    // Check if this is a trial invoice (zero amount)
    if (invoice.total === 0) {
      return <span className="text-sm text-muted-foreground">Trial (No charge)</span>
    }
    
    if (!charge?.payment_method_details?.card) {
      return <span className="text-sm text-muted-foreground">Processing...</span>
    }
    
    const card = charge.payment_method_details.card
    
    const getCardIcon = (brand: string) => {
      switch (brand.toLowerCase()) {
        case 'visa':
          return <VisaIcon />
        case 'mastercard':
          return <MastercardIcon />
        case 'amex':
        case 'american express':
          return <AmexIcon />
        case 'discover':
          return <DiscoverIcon />
        default:
          return <GenericCardIcon />
      }
    }
    
    return (
      <div className="flex items-center gap-2">
        {getCardIcon(card.brand || '')}
        <span className="text-sm">•••• {card.last4 || '****'}</span>
      </div>
    )
  }

  const handleDownloadInvoice = (invoicePdfUrl: string) => {
    if (invoicePdfUrl) {
      window.open(invoicePdfUrl, '_blank')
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
            Upgrade to unlock additional features and agents.
          </div>
          
          <div className="flex justify-center mb-4">
            <div className="inline-flex rounded-lg bg-muted p-1">
              <button
                onClick={() => setBillingInterval("monthly")}
                className={cn(
                  "px-4 py-2 rounded-md text-sm font-medium transition-all",
                  billingInterval === "monthly"
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                Monthly
              </button>
              <button
                onClick={() => setBillingInterval("yearly")}
                className={cn(
                  "px-4 py-2 rounded-md text-sm font-medium transition-all",
                  billingInterval === "yearly"
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                Yearly
                <Badge variant="secondary" className="ml-2 -my-1">Save 20%</Badge>
              </button>
            </div>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="border rounded-lg p-4 space-y-3">
              <h4 className="font-semibold">Standard Plan</h4>
              <p className="text-sm text-muted-foreground">Up to 5 agents</p>
              <p className="text-2xl font-bold">
                {billingInterval === "monthly" ? "$250" : "$2,400"}
                <span className="text-sm font-normal text-muted-foreground">/{billingInterval === "monthly" ? "month" : "year"}</span>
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
            <div className="border rounded-lg p-4 space-y-3">
              <h4 className="font-semibold">Pro Plan</h4>
              <p className="text-sm text-muted-foreground">Up to 10 agents</p>
              <p className="text-2xl font-bold">
                {billingInterval === "monthly" ? "$500" : "$4,800"}
                <span className="text-sm font-normal text-muted-foreground">/{billingInterval === "monthly" ? "month" : "year"}</span>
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
        </CardContent>
      </Card>
    )
  }

  const isCancelled = subscriptionInfo?.cancelAtPeriodEnd
  const isTrialing = subscriptionInfo?.status === "trialing" || user.plan === "trial"

  const periodEndDate = subscriptionInfo?.currentPeriodEnd
    ? new Date(subscriptionInfo.currentPeriodEnd * 1000).toLocaleDateString()
    : user.trialEndsAt
    ? new Date(user.trialEndsAt).toLocaleDateString()
    : ""

  const getPlanDisplayName = () => {
    if (isTrialing) return "Free Trial"
    if (user.plan === "standard") return "Standard Plan"
    if (user.plan === "pro") return "Pro Plan"
    return "Monthly Plan"
  }

  const handlePlanChange = async (newPlan: "STANDARD" | "PRO") => {
    // If user is on a paid plan, they need to change their subscription
    if (user.plan === "standard" || user.plan === "pro") {
      // TODO: Implement plan change logic
      toast({
        title: "Plan Change",
        description: "Please contact support to change your plan.",
        variant: "default",
      })
    } else {
      // Otherwise, redirect to checkout
      await handleStripeCheckout(newPlan)
    }
  }

  return (
    <div>
      <Card>
        <CardHeader>
          <CardTitle>{getPlanDisplayName()}</CardTitle>
          <CardDescription>
            {isTrialing
              ? `Your free trial gives you access to ${user.agentLimit} agents and ends on ${periodEndDate}.`
              : isCancelled 
              ? "Your subscription has been cancelled and will expire at the end of your current billing period."
              : `You're currently subscribed to the ${user.plan} plan with access to ${user.agentLimit} agents.`
            }
          </CardDescription>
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
                    <div>Status: {isTrialing ? "Trial" : (subscriptionInfo?.status ?? "Active")}</div>
                    {(isCancelled || isTrialing) && periodEndDate && (
                      <div>{isTrialing ? "Trial ends" : "Expires"} on: {periodEndDate}</div>
                    )}
                  </>
                )}
              </div>
            </div>

            <div className="space-y-2">
              <h4 className="text-sm font-medium">Account Info</h4>
              <div className="text-muted-foreground text-sm">
                <div>Email: {user.email}</div>
                {user.stripeCustomerId && (
                  <div>Customer ID: {user.stripeCustomerId}</div>
                )}
              </div>
            </div>
          </div>

          <div className="border-t pt-4">
            {isTrialing ? (
              <div className="space-y-4">
                <div className="flex justify-center mb-4">
                  <div className="inline-flex rounded-lg bg-muted p-1">
                    <button
                      onClick={() => setBillingInterval("monthly")}
                      className={cn(
                        "px-4 py-2 rounded-md text-sm font-medium transition-all",
                        billingInterval === "monthly"
                          ? "bg-background text-foreground shadow-sm"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      Monthly
                    </button>
                    <button
                      onClick={() => setBillingInterval("yearly")}
                      className={cn(
                        "px-4 py-2 rounded-md text-sm font-medium transition-all",
                        billingInterval === "yearly"
                          ? "bg-background text-foreground shadow-sm"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      Yearly
                      <Badge variant="secondary" className="ml-2 -my-1">Save 20%</Badge>
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="border rounded-lg p-4 space-y-3">
                    <h4 className="font-semibold">Standard Plan</h4>
                    <p className="text-sm text-muted-foreground">Up to 5 agents</p>
                    <p className="text-2xl font-bold">
                      {billingInterval === "monthly" ? "$250" : "$2,400"}
                      <span className="text-sm font-normal text-muted-foreground">/{billingInterval === "monthly" ? "month" : "year"}</span>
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
                  <div className="border rounded-lg p-4 space-y-3">
                    <h4 className="font-semibold">Pro Plan</h4>
                    <p className="text-sm text-muted-foreground">Up to 10 agents</p>
                    <p className="text-2xl font-bold">
                      {billingInterval === "monthly" ? "$500" : "$4,800"}
                      <span className="text-sm font-normal text-muted-foreground">/{billingInterval === "monthly" ? "month" : "year"}</span>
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
                <p className="text-muted-foreground text-xs text-center">
                  Your trial ends on {periodEndDate}. Upgrade anytime to keep your agents.
                </p>
              </div>
            ) : isCancelled ? (
              <div className="space-y-3">
                <Button
                  onClick={handleRenewSubscription}
                  loading={isRenewingSubscription || isLoadingSubscription}
                  className="w-full"
                >
                  Renew Subscription
                </Button>
                <p className="text-muted-foreground text-xs">
                  {periodEndDate && `You'll retain access until ${periodEndDate}.`}
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Show plan change options for paid users */}
                {(user.plan === "standard" || user.plan === "pro") && !isLoadingSubscription && (
                  <div className="space-y-3">
                    <h4 className="text-sm font-medium">Change Plan</h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {user.plan === "standard" && (
                        <div className="border rounded-lg p-3 space-y-2">
                          <h5 className="font-medium text-sm">Upgrade to Pro</h5>
                          <p className="text-xs text-muted-foreground">Get up to 10 agents</p>
                          <Button
                            onClick={() => handlePlanChange("PRO")}
                            size="sm"
                            className="w-full"
                          >
                            Upgrade to Pro
                          </Button>
                        </div>
                      )}
                      {user.plan === "pro" && (
                        <div className="border rounded-lg p-3 space-y-2">
                          <h5 className="font-medium text-sm">Downgrade to Standard</h5>
                          <p className="text-xs text-muted-foreground">Limited to 5 agents</p>
                          <Button
                            onClick={() => handlePlanChange("STANDARD")}
                            variant="outline"
                            size="sm"
                            className="w-full"
                          >
                            Downgrade to Standard
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                )}
                
                <Button
                  onClick={handleCancelSubscription}
                  loading={isCancellingSubscription || isLoadingSubscription}
                  variant="destructive"
                  className="w-full"
                >
                  Cancel Subscription
                </Button>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Billing History</CardTitle>
          <CardDescription>
            Your recent billing history and invoices.
          </CardDescription>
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
                  <TableCell colSpan={5} className="text-center py-8">
                    Loading billing history...
                  </TableCell>
                </TableRow>
              ) : subscriptionInfo?.invoices && subscriptionInfo.invoices.length > 0 ? (
                subscriptionInfo.invoices.map((invoice) => {
                  const charge = subscriptionInfo.charges?.find(c => c.invoice === invoice.id)
                  
                  return (
                    <TableRow key={invoice.id}>
                      <TableCell>
                        {new Date(invoice.created * 1000).toLocaleDateString()}
                      </TableCell>
                      <TableCell>
                        {getSubscriptionType(invoice)}
                      </TableCell>
                      <TableCell>
                        {formatAmount(invoice.total, invoice.currency)}
                      </TableCell>
                      <TableCell>
                        {getPaymentMethod(charge, invoice)}
                      </TableCell>
                      <TableCell>
                        <Button
                          onClick={() => handleDownloadInvoice(invoice.invoice_pdf || '')}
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
                  <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                    No billing history available
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}
