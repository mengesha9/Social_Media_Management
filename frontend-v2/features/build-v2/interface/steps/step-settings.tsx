import { Button } from "@/components/ui/button"
import { settingsSchema } from "@/new-src/hooks/build/schemas"
import { SettingsSchema } from "@/new-src/hooks/build/types"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { BuildStep, NavigationItem } from "../build-content"
import StepHeader from "./ui/step-header"
import StepWrapper, { StepWrapperInner } from "./ui/step-wrapper"

export default function StepSettings({
  currentStepData,
  handlePreviousStep,
  handleNextStep,
  updateFormData,
  formData,
  startEvaluation,
  evaluationStatus,
  resetEvaluationStatus,
}: {
  currentStepData: NavigationItem
  handlePreviousStep: (step?: BuildStep) => void
  handleNextStep: (step?: BuildStep) => void
  updateFormData: (data: Partial<SettingsSchema>) => void
  formData: SettingsSchema
  startEvaluation: () => void
  evaluationStatus: "idle" | "generating" | "done"
  resetEvaluationStatus: () => void
}) {
  const form = useForm<SettingsSchema>({
    resolver: zodResolver(settingsSchema),
    defaultValues: {
      postRange: {
        min: formData.postRange.min || 1,
        max: formData.postRange.max || 10,
      },
    },
  })

  const onSubmit = (data: SettingsSchema) => {
    updateFormData(data)
    startEvaluation()
  }

  const handleEvaluationDone = () => {
    resetEvaluationStatus()
    handleNextStep()
  }

  if (evaluationStatus === "generating") {
    return (
      <div className="flex flex-col gap-4">
        <div>Generating...</div>
        <Button size="sm" onClick={handleEvaluationDone} disabled={true}>
          Next
        </Button>
      </div>
    )
  }

  if (evaluationStatus === "done") {
    return (
      <div className="flex flex-col gap-4">
        <div>Done</div>
        <Button size="sm" onClick={handleEvaluationDone}>
          Next
        </Button>
      </div>
    )
  }

  return (
    <StepWrapper>
      <StepWrapperInner type="wrapper">
        <StepHeader currentStepData={currentStepData} />
      </StepWrapperInner>
      <div className="flex justify-between">
        <Button
          size="sm"
          variant="outline"
          onClick={() => handlePreviousStep()}
        >
          Previous
        </Button>
        <Button
          size="sm"
          onClick={form.handleSubmit(onSubmit)}
          disabled={!form.formState.isValid}
        >
          Begin Evaluation
        </Button>
      </div>
    </StepWrapper>
  )
}
