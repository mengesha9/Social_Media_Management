"use client"

import { z } from "zod"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"

import { HeaderInfo } from "@/hooks/agents/constants"
import { Model } from "@/hooks/agents/enums"
import { advancedSchema } from "@/hooks/agents/zod"
import { BuildSchema, AdvancedSchema } from "@/hooks/agents/types"

import { useProgress } from "@/store/agents/use-progress"

import { Form, FormField } from "@/components/ui/form"
import SectionWrapper from "@/components/agents/new-build/ui/form/section/section-wrapper"
import GridSection from "@/components/layout/grid/grid-section"
import StandardHeader from "@/components/interface/header/standard-header"
import FieldDropdown from "@/components/agents/new-build/ui/form/field/field-dropdown"
import FieldSlider from "@/components/agents/new-build/ui/form/field/field-slider"
import FieldSwitch from "@/components/agents/new-build/ui/form/field/field-switch"
import { Button } from "@/components/ui/button"

type StepAdvancedProps = {
  values: BuildSchema
  onNext: (data: AdvancedSchema) => void
  onBack: () => void
}

export default function StepAdvanced({
  values,
  onNext,
  onBack,
}: StepAdvancedProps) {
  const { getStageComplete, setIsSubmitting } = useProgress()
  const form = useForm<z.infer<typeof advancedSchema>>({
    resolver: zodResolver(advancedSchema),
    defaultValues: {
      model: values?.model || Model.CLAUDE_3_SONNET,
      suggestedReplies: values?.suggestedReplies || true,
      postRange: {
        min: values?.postRange?.min || 20,
        max: values?.postRange?.max || 80,
      },
    },
  })

  const onSubmit = (data: z.infer<typeof advancedSchema>) => {
    setIsSubmitting(true)
    if (!getStageComplete("stage2")) return
    onNext(data)
  }

  return (
    <GridSection columns={3} paddingTop="none" gap="sm" paddingBottom="lg">
      <SectionWrapper gap="md">
        <StandardHeader
          title={HeaderInfo.ADVANCED.title}
          subtitle={HeaderInfo.ADVANCED.subtitle}
          size="xs"
        />
        <Form {...form}>
          <SectionWrapper>
            <form className="flex flex-col gap-6">
              <FormField
                control={form.control}
                name="model"
                render={({ field }) => (
                  <FieldDropdown
                    label="Model"
                    description="Select the model to use for the agent"
                    onChange={field.onChange}
                    value={field.value}
                    options={Object.values(Model).map((model) => ({
                      label: model,
                      value: model,
                    }))}
                    placeholder="Select Model"
                  />
                )}
              />
            </form>
          </SectionWrapper>
          <SectionWrapper>
            <form className="flex flex-col gap-6">
              <FormField
                control={form.control}
                name="postRange"
                render={({ field }) => (
                  <FieldSlider
                    label="Post range"
                    description="Select the model to use for the agent"
                    onChange={field.onChange}
                    value={field.value}
                  />
                )}
              />
            </form>
          </SectionWrapper>
          <SectionWrapper>
            <form className="flex flex-col gap-6">
              <FormField
                control={form.control}
                name="suggestedReplies"
                render={({ field }) => (
                  <FieldSwitch
                    label="Suggested replies"
                    description="Enable suggested replies"
                    onChange={field.onChange}
                    value={field.value}
                  />
                )}
              />
            </form>
          </SectionWrapper>
        </Form>
      </SectionWrapper>
      <div className="flex flex-row justify-between">
        <Button variant="outline" onClick={onBack} size="sm" type="button">
          Back
        </Button>
        <div className="flex flex-row gap-2">
          <Button
            variant="outline"
            onClick={() => form.reset()}
            size="sm"
            type="button"
          >
            Reset
          </Button>
          <Button onClick={form.handleSubmit(onSubmit)} size="sm" type="button">
            Generate Posts
          </Button>
        </div>
      </div>
    </GridSection>
  )
}
