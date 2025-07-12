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
import { createMonthlyCheckout } from "@/mutations/stripe/stripe-client"
import { renewUserPlan } from "@/mutations/stripe/renewUserPlan"
import { suspendUserPlan } from "@/mutations/stripe/suspendUserPlan"
import { getSubscriptionInfo } from "@/fetches/user/getSubscriptionInfo"
import { Download } from "lucide-react"
import Stripe from "stripe"
import { VisaIcon, MastercardIcon, AmexIcon, DiscoverIcon, GenericCardIcon } from "./payment-icons"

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
}

export default function SubscriptionView({ user }: SubscriptionViewProps) {
  const [isCheckoutLoading, setIsCheckoutLoading] = useState(false)
  const [isCancellingSubscription, setIsCancellingSubscription] =
    useState(false)
  const [isRenewingSubscription, setIsRenewingSubscription] = useState(false)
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

  const getSubscriptionType = (plan: Stripe.Plan | null) => {
    if (!plan) return "Monthly"
    const interval = plan.interval || "month"
    const intervalCount = plan.interval_count || 1
    if (intervalCount === 1) {
      return interval.charAt(0).toUpperCase() + interval.slice(1)
    }
    return `${intervalCount} ${interval}s`
  }

  const formatAmount = (amount: number, currency: string = 'usd') => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency.toUpperCase(),
    }).format(amount / 100)
  }

  const getPaymentMethod = (charge: Stripe.Charge | undefined) => {
    if (!charge?.payment_method_details?.card) return "N/A"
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
    <div>
      <Card>
        <CardHeader>
          <CardTitle>Monthly Plan</CardTitle>
          <CardDescription>
            {isCancelled 
              ? "Your subscription has been cancelled and will expire at the end of your current billing period."
              : "You're currently subscribed to the monthly plan."
            }
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <h4 className="text-sm font-medium">Plan Details</h4>
              <div className="text-muted-foreground text-sm">
                <div>Plan: Monthly Subscription</div>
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
                {user.stripeCustomerId && (
                  <div>Customer ID: {user.stripeCustomerId}</div>
                )}
              </div>
            </div>
          </div>

          <div className="border-t pt-4">
            {isCancelled ? (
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
              <div className="space-y-3">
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
                  const lineItem = invoice.lines?.data?.[0]
                  const plan = lineItem?.plan
                  
                  return (
                    <TableRow key={invoice.id}>
                      <TableCell>
                        {new Date(invoice.created * 1000).toLocaleDateString()}
                      </TableCell>
                      <TableCell>
                        {getSubscriptionType(plan)}
                      </TableCell>
                      <TableCell>
                        {formatAmount(invoice.total, invoice.currency)}
                      </TableCell>
                      <TableCell>
                        {getPaymentMethod(charge)}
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
