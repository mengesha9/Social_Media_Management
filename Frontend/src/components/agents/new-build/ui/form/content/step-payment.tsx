import { HeaderInfo } from "@/hooks/agents/constants"

import GridSection from "@/components/layout/grid/grid-section"
import SectionWrapper from "@/components/agents/new-build/ui/form/section/section-wrapper"
import StandardHeader from "@/components/interface/header/standard-header"
import { Button } from "@/components/ui/button"

export default function StepPayment({
  onPayment,
  onBack,
  planType,
}: {
  onPayment: (plan: "monthly" | "hourly") => Promise<boolean>
  onBack: () => void
  planType: "monthly" | "hourly"
}) {
  const handlePayment = async (plan: "monthly" | "hourly") => {
    await onPayment(plan)
  }

  return (
    <GridSection columns={3} paddingTop="none" gap="sm" paddingBottom="lg">
      <SectionWrapper gap="md">
        <StandardHeader
          title={HeaderInfo.PAYMENT.title}
          subtitle={HeaderInfo.PAYMENT.subtitle}
          size="xs"
        />
      </SectionWrapper>
      <div className="flex flex-row justify-between">
        <Button variant="outline" onClick={onBack} size="sm" type="button">
          Back
        </Button>
        <div className="flex flex-row gap-2">
          <Button
            size="sm"
            type="button"
            onClick={() => handlePayment(planType)}
          >
            Pay with Stripe
          </Button>
        </div>
      </div>
    </GridSection>
  )
}
