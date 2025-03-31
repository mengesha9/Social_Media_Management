"use client"

import StandardHeader from "@/components/interface/header/standard-header"
import SectionLayout from "@/components/layout/section-layout"
import { plansCatalog } from "@/features/subscription/constants"
import { useToast } from "@/hooks/use-toast"
import { subscriptionFn } from "@/lib/database/subscription"
import { PlanName, Subscription } from "@/lib/database/subscription/types"
import { calculateTotalCost } from "@/lib/database/subscription/utils"
import { useSearchParams } from "next/navigation"
import { useEffect } from "react"
import SectionOverview from "./sections/section-overview.tsx"
import SectionSubscription from "./sections/section-subscription.tsx"
import { UserInfo } from "@/lib/database/user/getUserInfo"
import {
  cancelHourlySubscription,
  createSubscriptionCheckout,
  suspendSubscription,
} from "@/features/stripe/stripe"
import { loadStripe } from "@stripe/stripe-js"
import SectionAgents from "./sections/section-agents/index"
import SectionBilling from "./sections/section-billing/index"
import Stripe from "stripe"

const stripePk = process.env.NEXT_PUBLIC_STRIPE_PK!

export default function SubscriptionPage({
  invoice,
  user,
}: {
  user: UserInfo
  invoice: Stripe.UpcomingInvoice
}) {
  const { toast } = useToast()
  const searchParams = useSearchParams()
  const success = searchParams.get("success")

  console.log(invoice)

  useEffect(() => {
    if (success) {
      toast({
        title: "Success Message",
        description: "This is a success message",
      })
    }
  }, [success, toast])

  const onConfirmExtraAgents = async (extraAgents: number) =>
    await subscriptionFn.onEditExtraAgents(user.id, extraAgents)

  const upgradeSubscription = async (plan: "HOURLY" | "MONTHLY") => {
    const session = JSON.parse(await createSubscriptionCheckout(plan))
    if (!stripePk) {
      toast({
        title: "Stripe Public Key not found",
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
    const res = await stripe.redirectToCheckout({
      sessionId: session.id,
    })
    if (res?.error) {
      toast({
        title: "An unknown error occurred",
        description: res.error.message || "Please try again later",
        variant: "destructive",
      })
      return
    }
  }

  const runningAgents = 0

  return (
    <SectionLayout flexDirection="column" gap="md" paddingBottom="lg">
      <StandardHeader
        title="Subscription"
        subtitle="Manage your subscription plan, billing details, and agent allocation"
        size="sm"
        className="justify-between border-b border-gray-200 pb-6"
      />
      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        <div className="col-span-2 flex flex-col gap-6">
          {user.plan !== "free" && (
            <SectionOverview
              agentLimit={user.agentLimit}
              plan={user.plan}
              totalCost={(invoice.total / 100).toFixed(2)}
              runningAgents={runningAgents}
              onCancel={
                user.plan === "hourly"
                  ? cancelHourlySubscription
                  : suspendSubscription
              }
            />
          )}
          <SectionSubscription
            plan={user.plan}
            upgradeToHourly={() => upgradeSubscription("HOURLY")}
            upgradeToMonthly={() => upgradeSubscription("MONTHLY")}
            agentLimit={user.agentLimit}
          />
          {user.plan === "monthly" && (
            <SectionAgents
              onConfirm={onConfirmExtraAgents}
              extraAgents={user.agentLimit - 1}
            />
          )}
        </div>
        <div className="col-span-1">
          {user.plan !== "free" && (
            <SectionBilling invoice={invoice} weeklyUsageHours={20} />
          )}
        </div>
      </div>
    </SectionLayout>
  )
}
