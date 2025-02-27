import { Button } from "@/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { useAgentBuildForm } from "@/context/agent-build-provider"
import { ArrowRightIcon } from "lucide-react"

export default function AgentBuildNavigationButtons() {
  const {
    setTriedSubmit,
    buildStep,
    setBuildStep,
    onApproveEvaluation,
    mode,
    form,
  } = useAgentBuildForm()

  const handlePreviousBuildStep = () => {
    setBuildStep(buildStep - 1)
  }

  const handleNextBuildStep = async () => {
    if (buildStep === 4) {
      setTriedSubmit(true)
    } else if (buildStep === 5) {
      onApproveEvaluation()
    } else {
      setBuildStep(buildStep + 1)
    }
  }

  const handleCancelBuild = () => {
    window.location.href = "/dashboard/ai-agents"
  }

  let nextButton = (
    <Button
      size="sm"
      form="build-form"
      type="button"
      onClick={handleNextBuildStep}
    >
      Continue <ArrowRightIcon className="w-4 h-4" />
    </Button>
  )

  switch (buildStep) {
    case 4:
      if (mode === "edit" && !form.formState.isDirty) {
        nextButton = (
          <Tooltip>
            <TooltipTrigger asChild>
              <div>
                <Button
                  disabled
                  size="sm"
                  form="build-form"
                  type="submit"
                  onClick={handleNextBuildStep}
                >
                  Finish
                </Button>
              </div>
            </TooltipTrigger>
            <TooltipContent>
              <p>You have not made any changes to the agent</p>
            </TooltipContent>
          </Tooltip>
        )
      } else {
        nextButton = (
          <Button
            size="sm"
            form="build-form"
            type="submit"
            onClick={handleNextBuildStep}
          >
            Finish
          </Button>
        )
      }
      break
    case 5:
      nextButton = (
        <Button
          size="sm"
          form="build-form"
          type="submit"
          onClick={handleNextBuildStep}
        >
          Deploy Agent
        </Button>
      )

      break
  }
  return (
    <div className="flex items-center justify-between">
      <div>
        {buildStep !== 1 && (
          <Button size="sm" variant="outline" onClick={handlePreviousBuildStep}>
            Previous
          </Button>
        )}
      </div>
      <div className="flex items-center gap-2">
        <Button size="sm" variant="outline" onClick={handleCancelBuild}>
          Cancel
        </Button>
        {nextButton}
      </div>
    </div>
  )
}
