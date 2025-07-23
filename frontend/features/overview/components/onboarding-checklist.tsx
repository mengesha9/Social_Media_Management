import { HorizontalStepper } from "./horizontal-stepper"
import { InfoIcon } from "lucide-react"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"

interface Step {
  id: number
  title: string
  description: string
  completed: boolean
  current?: boolean
}

interface OnboardingChecklistProps {
  steps: Step[]
  title?: string
  subtitle?: string
}

export function OnboardingChecklist({
  steps,
  title = "Get Started",
  subtitle = "Complete these steps to set up your account",
}: OnboardingChecklistProps) {
  return (
    <div className="bg-card rounded-lg border p-4 sm:p-6">
      {/* Header */}
      <div className="mb-4 flex items-start justify-between sm:mb-6">
        <div className="flex-1">
          <div className="mb-1 flex items-center gap-2">
            <h3 className="text-base font-semibold sm:text-lg">{title}</h3>
          </div>
          <p className="text-muted-foreground text-sm">{subtitle}</p>
        </div>

        <Tooltip>
          <TooltipTrigger asChild>
            <button className="text-muted-foreground hover:text-foreground transition-colors">
              <InfoIcon className="h-4 w-4" />
            </button>
          </TooltipTrigger>
          <TooltipContent side="bottom" sideOffset={8}>
            Complete all steps to unlock the full
            <br />
            potential of your Squib experience.
          </TooltipContent>
        </Tooltip>
      </div>

      {/* Stepper */}
      <HorizontalStepper steps={steps} />
    </div>
  )
}
