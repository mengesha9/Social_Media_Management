import { Button } from "@/components/ui/button"
import { useAgentBuild } from "@/context/build/agent-build-provider"
import { settingsSchema } from "@/schemas/build/build-schemas"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { z } from "zod"
import StepHeader from "./ui/step-header"
import StepWrapper, { StepWrapperInner } from "./ui/step-wrapper"

export default function StepSettings() {
  const {
    setFormData,
    setStep,
    formData,
    mode,
    handleDeployAgent,
    handleUpdateAgent,
  } = useAgentBuild()

  const form = useForm<z.infer<typeof settingsSchema>>({
    resolver: zodResolver(settingsSchema),
    defaultValues: {
      postRate: {
        min: formData.postRate.min || 1,
        max: formData.postRate.max || 10,
      },
    },
  })

  const onSubmit = (data: z.infer<typeof settingsSchema>) => {
    setFormData((prev) => ({
      ...prev,
      postRate: data.postRate,
    }))
    if (mode === "build") {
      handleDeployAgent({ postRate: data.postRate })
      // TODO: Implement Evaluation
      // setStep(6)
    } else {
      handleUpdateAgent({ postRate: data.postRate })
      // TODO: Implement Evaluation
      // setStep(6)
    }
  }

  return (
    <StepWrapper>
      <StepWrapperInner type="wrapper">
        <StepHeader currentStepData={5} />
      </StepWrapperInner>
      <div className="flex justify-between">
        <Button size="sm" variant="outline" onClick={() => setStep(4)}>
          Previous
        </Button>
        <Button
          size="sm"
          onClick={form.handleSubmit(onSubmit)}
          disabled={!form.formState.isValid}
        >
          Deploy Agent
        </Button>
      </div>
    </StepWrapper>
  )
}
