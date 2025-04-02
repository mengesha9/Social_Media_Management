import { SegmentAgents } from "./segments/segment-agents"
import { SegmentBilling } from "./segments/segment-billing"
import SegmentOverview from "./segments/segment-overview"
import SegmentSubscription from "./segments/segment-subscription"

export type Plan = {
  name: string
  message: string
  initialPrice?: number
  maxAgents?: number
  weeklyHours?: number
}

const plans: Plan[] = [
  {
    name: "free",
    message:
      "Free to try out our platform. Upgrade to start your agent journey.",
  },
  {
    name: "basic",
    message:
      "For small teams and startups. Provides 2 maximum agents for 40 hours per week.",
    initialPrice: 50,
    maxAgents: 2,
    weeklyHours: 40,
  },
  {
    name: "growth",
    message:
      "The Growth Plan is our most popular plan, designed for teams that need more agents.",
    initialPrice: 2000,
    maxAgents: 5,
  },
]

export default function SubscriptionManagement() {
  const plan = plans[2]

  return (
    <div className="flex flex-row gap-4">
      <div className="flex flex-col gap-4 flex-1">
        {plan.name !== "free" && <SegmentOverview />}
        <SegmentSubscription
          planName={plan.name}
          message={plan.message}
          maxAgents={plan.maxAgents}
          weeklyHours={plan.weeklyHours}
        />
        {plan.name === "growth" && <SegmentAgents />}
      </div>
      <div className="flex flex-col gap-4 w-[400px]">
        {plan.name !== "free" && <SegmentBilling />}
      </div>
    </div>
  )
}
