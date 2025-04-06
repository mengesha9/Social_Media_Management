import { Button } from "@/components/ui/button"
import { settingsSchema } from "@/new-src/hooks/build/schemas"
import { SettingsSchema } from "@/new-src/hooks/build/types"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { NavigationItem } from "../build-content"
import StepHeader from "./ui/step-header"

export default function StepSettings({
  currentStepData,
  handlePreviousStep,
  handleNextStep,
  updateFormData,
  formData,
}: {
  currentStepData: NavigationItem
  handlePreviousStep: () => void
  handleNextStep: () => void
  updateFormData: (data: Partial<SettingsSchema>) => void
  formData: SettingsSchema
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
    handleNextStep()
  }

  return (
    <div className="col-span-9 flex flex-col gap-4">
      <div className="flex flex-col border border-gray-200 rounded-md p-4">
        <StepHeader currentStepData={currentStepData} />
      </div>
      <div className="flex justify-between">
        <Button size="sm" variant="outline" onClick={handlePreviousStep}>
          Previous
        </Button>
        <Button size="sm" onClick={form.handleSubmit(onSubmit)}>
          Next
        </Button>
      </div>
    </div>
  )
}
