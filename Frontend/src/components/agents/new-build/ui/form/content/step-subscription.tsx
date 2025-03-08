import { HeaderInfo } from "@/hooks/agents/constants"

import GridSection from "@/components/layout/grid/grid-section"
import SectionWrapper from "@/components/agents/new-build/ui/form/section/section-wrapper"
import StandardHeader from "@/components/interface/header/standard-header"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"

export default function StepSubscription({
  selectedPlan,
  handlePlanChange,
  onNext,
  onBack,
}: {
  selectedPlan: "monthly" | "hourly"
  handlePlanChange: (plan: "monthly" | "hourly") => void
  onNext: () => void
  onBack: () => void
}) {
  return (
    <GridSection columns={3} paddingTop="none" gap="sm" paddingBottom="lg">
      <SectionWrapper gap="md">
        <StandardHeader
          title={HeaderInfo.SUBSCRIPTION.title}
          subtitle={HeaderInfo.SUBSCRIPTION.subtitle}
          size="xs"
        />
        <div className="flex flex-row gap-4">
          <button
            className={cn(
              "flex flex-col gap-2 flex-1 text-left border border-gray-200 rounded-md p-4 bg-white",
              selectedPlan === "monthly" && "shadow-sm bg-gray-50"
            )}
            onClick={() => handlePlanChange("monthly")}
          >
            <h3>Monthly</h3>
            <p>2000 USD per month</p>
          </button>
          <button
            className={cn(
              "flex flex-col gap-2 flex-1 text-left border border-gray-200 rounded-md p-4 bg-white",
              selectedPlan === "hourly" && "shadow-sm bg-gray-50"
            )}
            onClick={() => handlePlanChange("hourly")}
          >
            <h3>Hourly</h3>
            <p>17.50 USD per hour</p>
          </button>
        </div>
      </SectionWrapper>
      <div className="flex flex-row justify-between">
        <Button variant="outline" onClick={onBack} size="sm" type="button">
          Back
        </Button>
        <div className="flex flex-row gap-2">
          <Button size="sm" type="button" onClick={onNext}>
            Next
          </Button>
        </div>
      </div>
    </GridSection>
  )
}
