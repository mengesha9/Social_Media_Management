import React, { useEffect } from "react"
import { z } from "zod"
import { useForm } from "react-hook-form"

import { ArrowRightIcon } from "@heroicons/react/24/outline"

import { zodResolver } from "@hookform/resolvers/zod"

import { Form } from "@/components/ui/form"
import { Button } from "@/components/ui/button"
import Card from "@/components/interface/card/card"
import SectionLayout from "@/components/layout/section-layout"
import StandardHeader from "@/components/interface/header/standard-header"
import StandardInput from "@/components/agents/build/forms/items/standard-input"
import ArrayInput from "@/components/agents/build/forms/items/array-input"
import { ProfileDataType } from "@/hooks/use-agent"

const profileSchema = z.object({
  name: z.string().min(1),
  bio: z.array(z.string()).min(1),
  description: z.string().min(1),
  lore: z.array(z.string()).min(1),
  postExamples: z.array(z.string()).min(1),
})

interface StepProfileProps {
  onContinue: () => void
  onPrevious: () => void
  defaultData?: ProfileDataType
  onUpdateData: (values: ProfileDataType) => void
  onCancel: () => void
  mode: "build" | "modify"
  isLastStep: boolean
}

const StepProfile = ({
  onContinue,
  onPrevious,
  defaultData,
  onUpdateData,
  onCancel,
  mode,
  isLastStep,
}: StepProfileProps) => {
  const form = useForm<z.infer<typeof profileSchema>>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      name: defaultData?.name || "",
      bio: defaultData?.bio || [],
      description: defaultData?.system || "",
      lore: defaultData?.lore || [],
      postExamples: defaultData?.postExamples || [],
    },
  })

  useEffect(() => {
    if (defaultData) {
      form.reset({
        name: defaultData.name || "",
        bio: defaultData.bio || [],
        description: defaultData.system || "",
        lore: defaultData.lore || [],
        postExamples: defaultData.postExamples || [],
      })
    }
  }, [defaultData, form])

  const onSubmitData = (values: z.infer<typeof profileSchema>) => {
    onUpdateData({
      name: values.name,
      bio: values.bio,
      system: values.description,
      lore: values.lore,
      postExamples: values.postExamples,
    })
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
          title="Agent profile"
          subtitle="Build profile to personalize your agent"
          size="xs"
        />
        <Card>
          <Form {...form}>
            <form className="flex flex-col gap-6">
              <StandardInput
                label="Name"
                control={form.control}
                name="name"
                type="text"
                displayType="row"
                required
              />
              <ArrayInput
                label="Bio"
                control={form.control}
                name="bio"
                displayType="row"
                required
              />
              <StandardInput
                label="System"
                labelDescription="What does your agent do?"
                control={form.control}
                name="description"
                type="textarea"
                displayType="row"
                required
              />
              <ArrayInput
                label="Lore"
                control={form.control}
                name="lore"
                displayType="row"
                required
              />
              <ArrayInput
                label="Post Examples"
                control={form.control}
                name="postExamples"
                displayType="row"
                required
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

export default StepProfile
