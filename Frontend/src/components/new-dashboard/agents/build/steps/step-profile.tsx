import { Button } from "@/components/ui/button"
import { profileSchema } from "@/new-src/hooks/build/schemas"
import { ProfileSchema } from "@/new-src/hooks/build/types"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { BuildStep, NavigationItem } from "../build-content"
import StepHeader from "./ui/step-header"

export default function StepProfile({
  currentStepData,
  handlePreviousStep,
  handleNextStep,
  updateFormData,
  formData,
}: {
  currentStepData: NavigationItem
  handlePreviousStep: (step?: BuildStep) => void
  handleNextStep: (step?: BuildStep) => void
  updateFormData: (data: Partial<ProfileSchema>) => void
  formData: ProfileSchema
}) {
  const form = useForm<ProfileSchema>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      name: formData.name || "",
      bio: formData.bio || [],
      system: formData.system || "",
      lore: formData.lore || [],
      postExamples: formData.postExamples || [],
      messageExamples: formData.messageExamples || [],
    },
  })

  const onSubmit = (data: ProfileSchema) => {
    updateFormData(data)
    handleNextStep()
  }

  return (
    <div className="col-span-9 flex flex-col gap-4">
      <div className="flex flex-col border border-gray-200 rounded-md p-4">
        <StepHeader currentStepData={currentStepData} />
      </div>
      <div className="flex justify-between">
        <Button
          size="sm"
          variant="outline"
          onClick={() => handlePreviousStep("social")}
        >
          Previous
        </Button>
        <Button
          size="sm"
          onClick={form.handleSubmit(onSubmit)}
          disabled={!form.formState.isValid}
        >
          Next
        </Button>
      </div>
    </div>
  )
}
