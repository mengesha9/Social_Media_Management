import { Button } from "@/components/ui/button"
import { voiceSchema } from "@/new-src/hooks/build/schemas"
import { VoiceSchema } from "@/new-src/hooks/build/types"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { BuildStep, NavigationItem } from "../build-content"
import StepHeader from "./ui/step-header"

export default function StepVoice({
  currentStepData,
  handlePreviousStep,
  handleNextStep,
  updateFormData,
  formData,
}: {
  currentStepData: NavigationItem
  handlePreviousStep: (step?: BuildStep) => void
  handleNextStep: (step?: BuildStep) => void
  updateFormData: (data: Partial<VoiceSchema>) => void
  formData: VoiceSchema
}) {
  const form = useForm<VoiceSchema>({
    resolver: zodResolver(voiceSchema),
    defaultValues: {
      adjectives: formData.adjectives || [],
      knowledge: formData.knowledge || [],
      topics: formData.topics || [],
      styleAll: formData.styleAll || [],
      stylePost: formData.stylePost || [],
      styleChat: formData.styleChat || [],
      terms: formData.terms || false,
    },
  })

  const onSubmit = (data: VoiceSchema) => {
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
          onClick={() => handlePreviousStep()}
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
