import React, { useEffect } from "react"
import { z } from "zod"
import { useForm } from "react-hook-form"
import Link from "next/link"

import { cn } from "@/lib/utils"
import { addHiddenStyleAttributes } from "@/hooks/agents/utils/hidden-instructions"

import { ArrowRightIcon } from "@heroicons/react/24/outline"

import { zodResolver } from "@hookform/resolvers/zod"

import { Button, buttonVariants } from "@/components/ui/button"
import { Form } from "@/components/ui/form"
import Card from "@/components/interface/card/card"
import SectionLayout from "@/components/layout/section-layout"
import StandardHeader from "@/components/interface/header/standard-header"
import ArrayInput from "@/components/agents/build/forms/items/array-input"
import CheckboxInput from "@/components/agents/build/forms/items/checkbox-input"
import SwitchInput from "@/components/agents/build/forms/items/switch-input"
import { VoiceDataType } from "@/lib/types/agent"

const voiceSchema = z.object({
  adjectives: z.array(z.string()).min(1),
  knowledge: z.array(z.string()).min(1),
  topics: z.array(z.string()).min(1),
  style: z.array(z.string()).min(1),
  template: z.boolean(),
  terms: z.boolean().refine((data) => data === true, {
    message: "You must agree to the terms and conditions",
  }),
})

interface StepVoiceProps {
  onContinue: () => void
  onPrevious: () => void
  defaultData?: VoiceDataType
  onUpdateData: (values: VoiceDataType) => void
  onCancel: () => void
  mode: "build" | "modify"
  isLastStep: boolean
}

const StepVoice = ({
  onContinue,
  onPrevious,
  defaultData,
  onUpdateData,
  onCancel,
  mode,
  isLastStep,
}: StepVoiceProps) => {
  const form = useForm<z.infer<typeof voiceSchema>>({
    resolver: zodResolver(voiceSchema),
    defaultValues: {
      adjectives: defaultData?.adjectives || [],
      knowledge: defaultData?.knowledge || [],
      topics: defaultData?.topics || [],
      style: defaultData?.style || [],
      template: defaultData?.template || false,
      terms: defaultData?.terms || false,
    },
  })

  useEffect(() => {
    if (defaultData) {
      form.reset(defaultData)
    }
  }, [defaultData, form])

  const onSubmitData = (values: z.infer<typeof voiceSchema>) => {
    const enhancedValues = {
      ...values,
      style: addHiddenStyleAttributes(values.style),
    }

    onUpdateData(enhancedValues as VoiceDataType)
    if (!isLastStep) {
      onContinue()
    }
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
          title="Define voice"
          subtitle="Tell us how you want your agent to interact with users"
          size="xs"
        />
        <Card>
          <Form {...form}>
            <form className="flex flex-col gap-6">
              <ArrayInput
                label="Adjectives"
                labelDescription="Characteristics that define your agent"
                control={form.control}
                name="adjectives"
                displayType="row"
                required
              />
              <ArrayInput
                label="Knowledge"
                labelDescription="What your agent knows about"
                control={form.control}
                name="knowledge"
                displayType="row"
                required
              />
              <ArrayInput
                label="Topics"
                labelDescription="Key topics your agent would engage with"
                control={form.control}
                name="topics"
                displayType="row"
                required
              />
              <ArrayInput
                label="Style"
                labelDescription="How your agent talks"
                control={form.control}
                name="style"
                displayType="row"
                required
              />
            </form>
          </Form>
        </Card>
        <Card>
          <Form {...form}>
            <form className="flex flex-col gap-6">
              <SwitchInput
                label="Template this agent"
                labelDescription="Save this build as a template"
                control={form.control}
                name="template"
              />
            </form>
          </Form>
        </Card>
        {mode === "build" && (
          <Form {...form}>
            <form className="flex flex-col gap-6">
              <CheckboxInput
                label={
                  <div>
                    By completing this process, you accept our{" "}
                    <Link
                      href="/dashboard/ai-agents"
                      className={cn(
                        buttonVariants({ variant: "link" }),
                        "text-sm p-0"
                      )}
                    >
                      terms and conditions
                    </Link>
                  </div>
                }
                control={form.control}
                name="terms"
              />
            </form>
          </Form>
        )}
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
            disabled={
              mode === "modify" && isLastStep && !form.formState.isDirty
            }
          >
            {mode === "build" ? "Continue" : isLastStep ? "Update" : "Continue"}
            {mode === "build" && <ArrowRightIcon className="w-4 h-4" />}
          </Button>
        </div>
      </div>
    </SectionLayout>
  )
}

export default StepVoice
