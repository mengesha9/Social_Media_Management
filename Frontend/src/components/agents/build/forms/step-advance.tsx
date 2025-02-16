import { zodResolver } from "@hookform/resolvers/zod"
import React, { useEffect } from "react"
import { useForm } from "react-hook-form"
import { z } from "zod"
import Card from "@/components/interface/card/card"
import SectionLayout from "@/components/layout/section-layout"
import { Button } from "@/components/ui/button"
import { ArrowRightIcon } from "@heroicons/react/24/outline"
import StandardHeader from "@/components/interface/header/standard-header"
import SwitchInput from "./items/switch-input"
import { Form } from "@/components/ui/form"
import DropdownInput from "./items/dropdown-input"
import { AdvanceDataType, Model } from "@/hooks/use-agent"
import SliderInput from "./items/slider-input"

const authSchema = z.object({
  model: z.string(),
  suggestedReplies: z.boolean(),
  postRange: z.object({
    min: z.number().min(1).max(100),
    max: z.number().min(1).max(100),
  }),
})

const models: { key: Model; value: string }[] = [
  { key: Model.CLAUDE_3_OPUS, value: Model.CLAUDE_3_OPUS },
  { key: Model.CLAUDE_3_SONNET, value: Model.CLAUDE_3_SONNET },
]

interface StepAdvanceProps {
  defaultData?: AdvanceDataType
  onPrevious: () => void
  onUpdateData: (values: AdvanceDataType) => void
  onCancel: () => void
  mode: "build" | "modify"
  isLastStep: boolean
  isFormComplete?: boolean
}

const StepAdvance = ({
  defaultData,
  onPrevious,
  onUpdateData,
  onCancel,
  mode,
  isLastStep,
  isFormComplete = false,
}: StepAdvanceProps) => {
  const form = useForm<z.infer<typeof authSchema>>({
    resolver: zodResolver(authSchema),
    defaultValues: defaultData,
  })

  useEffect(() => {
    console.log("StepAdvance state:", {
      defaultData,
      formValues: form.getValues(),
      isFormComplete,
      isDirty: form.formState.isDirty,
      isValid: form.formState.isValid,
    })
  }, [defaultData, form, isFormComplete])

  const onSubmitData = (values: z.infer<typeof authSchema>) => {
    console.log("StepAdvance submitting:", {
      values,
      isFormComplete,
      formState: form.formState,
    })
    onUpdateData(values as AdvanceDataType)
  }

  const onCancelBuild = () => {
    form.reset()
    onCancel()
  }

  return (
    <SectionLayout
      flexDirection="column"
      gap="md"
      horizontalPadding="none"
      paddingBottom="md"
    >
      <Card className="h-full">
        <StandardHeader
          title="Advanced settings"
          subtitle="Set preference for performance"
          size="xs"
        />
        <Card>
          <Form {...form}>
            <form className="flex flex-col gap-6">
              <DropdownInput
                control={form.control}
                name="model"
                label="Model"
                labelDescription="Select the model to use for the agent"
                placeholder="Select model"
                displayType="row"
                options={models}
              />
            </form>
          </Form>
        </Card>
        <Card>
          <Form {...form}>
            <form className="flex flex-col gap-6">
              <SliderInput
                label="Range of post"
                labelDescription="The amount of post agent can create per hour"
                control={form.control}
                name="postRange"
                displayType="row"
              />
            </form>
          </Form>
        </Card>
        <Card>
          <Form {...form}>
            <form className="flex flex-col gap-6">
              <SwitchInput
                control={form.control}
                name="suggestedReplies"
                label="Suggested replies"
                labelDescription="Enable suggested replies"
              />
            </form>
          </Form>
        </Card>
      </Card>
      <div className="flex justify-between">
        <Button size="sm" variant="outline" onClick={onPrevious}>
          Previous
        </Button>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={onCancelBuild}>
            Cancel
          </Button>
          <Button
            size="sm"
            onClick={form.handleSubmit(onSubmitData)}
            disabled={!isFormComplete}
          >
            {mode === "build" ? "Continue" : "Review Changes"}
            {mode === "build" && <ArrowRightIcon className="w-4 h-4" />}
          </Button>
        </div>
      </div>
    </SectionLayout>
  )
}

export default StepAdvance
