import { Button } from "@/components/ui/button"
import { Form, FormField } from "@/components/ui/form"
import { Slider } from "@/components/ui/slider"
import { useAgentBuild } from "@/context/build/agent-build-provider"
import { settingsSchema } from "@/schemas/build/build-schemas"
import { zodResolver } from "@hookform/resolvers/zod"
import { useState } from "react"
import { useForm } from "react-hook-form"
import { z } from "zod"
import FormItemWrapper from "./ui/form-item-wrapper"
import StepHeader from "./ui/step-header"
import StepWrapper, { StepWrapperInner } from "./ui/step-wrapper"

export default function StepSettings() {
  const [isLoading, setIsLoading] = useState(false)
  const { setFormData, setStep, formData, handlePrepareEvaluation } =
    useAgentBuild()

  const form = useForm<z.infer<typeof settingsSchema>>({
    resolver: zodResolver(settingsSchema),
    defaultValues: {
      postRate: {
        min: formData.postRate.min || 10,
        max: formData.postRate.max || 50,
      },
    },
  })

  const onSubmit = async (data: z.infer<typeof settingsSchema>) => {
    setIsLoading(true)
    setFormData((prev) => ({
      ...prev,
      postRate: data.postRate,
    }))

    const result = await handlePrepareEvaluation({
      postRate: data.postRate,
    })

    if (!result.error) {
      setIsLoading(false)
      setStep(6)
    } else {
      setIsLoading(false)
    }
  }

  return (
    <StepWrapper>
      <StepWrapperInner type="wrapper">
        <StepHeader currentStepData={5} />
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)}>
            <StepWrapperInner type="form">
              <FormField
                control={form.control}
                name="postRate"
                render={({ field }) => (
                  <FormItemWrapper
                    label="Post Rate"
                    description="The amount of post the agent can create per hour"
                    align="center"
                  >
                    <Slider
                      value={[field.value.min, field.value.max]}
                      twoThumbs
                      min={1}
                      max={100}
                      previewValues
                      onValueChange={(values) =>
                        field.onChange({ min: values[0], max: values[1] })
                      }
                    />
                  </FormItemWrapper>
                )}
              />
            </StepWrapperInner>
          </form>
        </Form>
      </StepWrapperInner>
      <div className="flex justify-between">
        <Button size="sm" variant="outline" onClick={() => setStep(4)}>
          Previous
        </Button>
        <Button
          size="sm"
          onClick={form.handleSubmit(onSubmit)}
          disabled={!form.formState.isValid}
          loading={isLoading}
        >
          Begin Evaluation
        </Button>
      </div>
    </StepWrapper>
  )
}
