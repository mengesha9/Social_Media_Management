"use client"

import StandardHeader from "@/components/interface/header/standard-header"
import SectionLayout from "@/components/layout/section-layout"
import { plansCatalog } from "@/features/subscription/constants"
import { useToast } from "@/hooks/use-toast"
import { subscriptionFn } from "@/lib/database/subscription"
import { PlanName, Subscription } from "@/lib/database/subscription/types"
import {
  calculateTotalAgents,
  calculateTotalCost,
} from "@/lib/database/subscription/utils"
import { useSearchParams } from "next/navigation"
import { useEffect } from "react"
import SectionAgents from "./sections/section-agents"
import SectionBilling from "./sections/section-billing"
import SectionOverview from "./sections/section-overview.tsx"
import SectionSubscription from "./sections/section-subscription.tsx"

export default function SubscriptionPage({
  userId,
  subscription,
}: {
  userId: string
  subscription: Subscription
}) {
  const { toast } = useToast()
  const searchParams = useSearchParams()
  const success = searchParams.get("success")

  useEffect(() => {
    if (success) {
      toast({
        title: "Success Message",
        description: "This is a success message",
      })
    }
  }, [success, toast])

  const catalog =
    plansCatalog[subscription.plan as PlanName] || plansCatalog.free

  const totalCost =
    subscription.invoice && subscription.plan !== "free"
      ? calculateTotalCost(subscription.invoice)
      : "0.00"

  const totalAgents =
    subscription.invoice && subscription.plan === "growth"
      ? calculateTotalAgents(subscription.invoice)
      : 0

  const onConfirmExtraAgents = async (extraAgents: number) =>
    await subscriptionFn.onEditExtraAgents(userId, extraAgents)

  const onSubscriptionCancel = async () =>
    await subscriptionFn.onCancelSubscription(userId)

  const onUpgradeSubscription = async (plan: PlanName) =>
    await subscriptionFn.onUpgradeSubscription(userId, plan)

  const runningAgents = subscription.runningAgents || 0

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
          {subscription.plan !== "free" && (
            <SectionOverview
              catalog={catalog}
              totalCost={totalCost}
              runningAgents={runningAgents}
              onCancel={onSubscriptionCancel}
            />
          )}
          <SectionSubscription
            catalog={catalog}
            onUpgrade={onUpgradeSubscription}
          />
          {subscription.plan === "growth" && (
            <SectionAgents
              onConfirm={onConfirmExtraAgents}
              extraAgents={totalAgents - 1}
            />
          )}
        </div>
        <div className="col-span-1">
          {subscription.plan !== "free" && (
            <SectionBilling
              invoice={subscription.invoice}
              nextBillingDate={subscription.nextBillingDate}
              totalCost={totalCost}
              weeklyUsageHours={subscription.weeklyUsageHours}
            />
          )}
        </div>
      </div>
    </SectionLayout>
  )
}
