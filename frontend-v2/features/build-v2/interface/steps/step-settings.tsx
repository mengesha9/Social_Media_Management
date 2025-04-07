import { Button } from "@/components/ui/button"
import { useAgentBuild } from "@/context/build/agent-build-provider"
import { useToast } from "@/hooks/use-toast"
import { settingsSchema } from "@/schemas/build/build-schemas"
import { zodResolver } from "@hookform/resolvers/zod"
import { useRouter } from "next/navigation"
import { useForm } from "react-hook-form"
import { z } from "zod"
import StepHeader from "./ui/step-header"
import StepWrapper, { StepWrapperInner } from "./ui/step-wrapper"

export default function StepSettings() {
  const { toast } = useToast()
  const router = useRouter()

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

  const onSubmit = async (data: z.infer<typeof settingsSchema>) => {
    setFormData((prev) => ({
      ...prev,
      postRate: data.postRate,
    }))
    if (mode === "build") {
      const response = await handleDeployAgent({ postRate: data.postRate })
      console.log(response)

      if (response.error) {
        toast({
          title: "Build Error",
          description: response.error,
        })
        return
      }

      if (response.data) {
        toast({
          title: "Build Success",
          description: "Agent deployed successfully",
        })
      }

      router.push(`/dashboard/agents`)

      // TODO: Implement Evaluation
      // setStep(6)
    } else {
      const response = await handleUpdateAgent({ postRate: data.postRate })
      console.log(response)

      if (response.error) {
        toast({
          title: "Build Error",
          description: response.error,
        })
        return
      }

      if (response.data) {
        toast({
          title: "Build Success",
          description: "Agent updated successfully",
        })
      }

      router.push(`/dashboard/agents`)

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
