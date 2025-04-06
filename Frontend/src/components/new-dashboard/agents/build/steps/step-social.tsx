import { Button } from "@/components/ui/button"
import { socialSchema } from "@/new-src/hooks/build/schemas"
import { SocialSchema } from "@/new-src/hooks/build/types"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { NavigationItem } from "../build-content"
import StepHeader from "./ui/step-header"

export default function StepSocial({
  currentStepData,
  handlePreviousStep,
  handleNextStep,
  updateFormData,
  formData,
}: {
  currentStepData: NavigationItem
  handlePreviousStep: () => void
  handleNextStep: () => void
  updateFormData: (data: Partial<SocialSchema>) => void
  formData: SocialSchema
}) {
  const form = useForm<SocialSchema>({
    resolver: zodResolver(socialSchema),
    defaultValues: {
      username: formData.username || "",
      password: formData.password || "",
      email: formData.email || "",
      scrape: formData.scrape || false,
    },
  })

  const onSubmit = (data: SocialSchema) => {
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
