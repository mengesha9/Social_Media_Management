import { Button } from "@/components/ui/button"
import SectionWrapper from "../ui/section-wrapper"

export default function SectionOverview({
  plan,
  totalCost = "0.00",
  runningAgents = 0,
  agentLimit = 0,
  onCancel = () => {},
}: {
  plan: "hourly" | "monthly" | "free"
  totalCost?: string
  runningAgents?: number
  agentLimit?: number
  onCancel?: () => void
}) {
  return (
    <SectionWrapper className="p-4">
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <p className="text-md font-medium">Current Plan</p>
          <div className="rounded-md bg-black p-2 py-1">
            <p className="text-white text-xs font-medium">
              {plan === "hourly" && "Basic"}
              {plan === "monthly" && "Growth"}
            </p>
          </div>
        </div>
        <h2 className="text-3xl font-medium">
          {plan === "hourly" && "Basic (Hourly)"}
          {plan === "monthly" && "Growth (Monthly)"}
        </h2>
      </div>
      {plan !== "free" && (
        <div className="grid grid-cols-2 gap-4">
          <div className="flex flex-col gap-2 rounded-md border border-gray-200 p-4">
            <p className="text-sm text-gray-500">Total Cost</p>
            <h5 className="text-2xl font-medium flex flex-row items-start">
              <span className="text-sm pt-1">$</span>
              {totalCost}
            </h5>
          </div>
          {agentLimit && (
            <div className="flex flex-col gap-2 rounded-md border border-gray-200 p-4">
              <p className="text-sm text-gray-500">Running Agents</p>
              <h5 className="text-2xl font-medium">
                {runningAgents} / {agentLimit}
              </h5>
            </div>
          )}
        </div>
      )}
      <Button
        onClick={onCancel}
        variant="destructive-outline"
        className="w-fit"
        size="sm"
      >
        Cancel Subscription
      </Button>
    </SectionWrapper>
  )
}
