import { Invoice } from "@/new-src/actions/types/subscription"
import { SegmentAgents } from "./segments/segment-agents"
import { SegmentBilling } from "./segments/segment-billing"
import SegmentOverview from "./segments/segment-overview"
import SegmentSubscription from "./segments/segment-subscription"

export type planName = "free" | "hourly" | "monthly"

export type Plan = {
  name: planName
  label: string
  message: string
  initialPrice?: number
  maxAgents?: number
  weeklyHours?: number
}

const plans: Record<planName, Plan> = {
  free: {
    name: "free",
    label: "Free",
    message:
      "Free to try out our platform. Upgrade to start your agent journey.",
  },
  hourly: {
    name: "hourly",
    label: "Basic",
    message:
      "For small teams and startups. Provides 2 maximum agents for 40 hours per week.",
    initialPrice: 50,
    maxAgents: 2,
    weeklyHours: 40,
  },
  monthly: {
    name: "monthly",
    label: "Growth",
    message:
      "The Growth Plan is our most popular plan, designed for teams that need more agents.",
    initialPrice: 2000,
    maxAgents: 5,
    weeklyHours: 40,
  },
}

export default function SubscriptionManagement({
  billingInfo,
  runningAgents,
  totalAgents,
}: {
  billingInfo: Invoice
  runningAgents: number
  totalAgents: number
}) {
  const plan = plans[billingInfo.type as planName]

  const totalAmount =
    billingInfo.items.reduce((acc, item) => acc + item.amount, 0) / 100

  return (
    <div className="flex flex-row gap-4">
      <div className="flex flex-col gap-4 flex-1">
        {plan.name !== "free" && (
          <SegmentOverview
            planLabel={plan.label}
            totalAmount={totalAmount}
            runningAgents={runningAgents}
            totalAgents={totalAgents}
          />
        )}
        <SegmentSubscription
          planName={plan.name}
          planLabel={plan.label}
          message={plan.message}
          maxAgents={plan.maxAgents}
          weeklyHours={plan.weeklyHours}
        />
        {plan.name === "monthly" && <SegmentAgents />}
      </div>
      <div className="flex flex-col gap-4 w-[400px]">
        {plan.name !== "free" && (
          <SegmentBilling totalAmount={totalAmount} billingInfo={billingInfo} />
        )}
      </div>
    </div>
  )
}
