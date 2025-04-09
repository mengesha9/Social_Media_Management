import { Button } from "@/components/ui/button"
import { cn } from "@/utils/ui/utils"

export default function BuildFormNav({
  steps,
  currentStep,
  setCurrentStep,
}: {
  steps: number[]
  currentStep: number
  setCurrentStep: (step: number) => void
}) {
  return (
    <div className="flex flex-col gap-4 rounded-md border p-4">
      {steps.map((step) => (
        <div key={step} className="flex flex-col gap-2">
          <Button
            variant="outline"
            onClick={() => setCurrentStep(step)}
            className={cn(currentStep === step && "bg-blue-500")}
          >
            {step}
          </Button>
        </div>
      ))}
    </div>
  )
}
