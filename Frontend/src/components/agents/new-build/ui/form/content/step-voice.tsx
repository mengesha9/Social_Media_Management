"use client"

import { useEffect } from "react"
import Link from "next/link"
import { z } from "zod"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"

import { HeaderInfo } from "@/hooks/agents/constants"
import { voiceSchema } from "@/hooks/agents/zod"
import { BuildSchema, VoiceSchema } from "@/hooks/agents/types"

import { useProgress } from "@/store/agents/use-progress"

import { Form, FormControl, FormField } from "@/components/ui/form"
import SectionWrapper from "@/components/agents/new-build/ui/form/section/section-wrapper"
import GridSection from "@/components/layout/grid/grid-section"
import StandardHeader from "@/components/interface/header/standard-header"
import FieldCheckbox from "@/components/agents/new-build/ui/form/field/field-checkbox"
import FieldCollection from "@/components/agents/new-build/ui/form/field/field-collection"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

type StepVoiceProps = {
  mode: "build" | "modify" | "clone"
  values: BuildSchema
  onNext: (data: VoiceSchema) => void
  onBack: () => void
}

export default function StepVoice({
  values,
  onNext,
  onBack,
  mode,
}: StepVoiceProps) {
  const { updateStage } = useProgress()
  const form = useForm<z.infer<typeof voiceSchema>>({
    resolver: zodResolver(voiceSchema),
    defaultValues: {
      adjectives: values.adjectives,
      knowledge: values.knowledge,
      topics: values.topics,
      styleAll: values.styleAll,
      stylePost: values.stylePost,
      styleChat: values.styleChat,
      template: values.template,
      terms: values.terms,
    },
  })

  useEffect(() => {
    if (form.formState.isDirty) {
      updateStage("stage2", "voice", false)
    }
  }, [form.formState.isDirty, updateStage])

  const onSubmit = (data: z.infer<typeof voiceSchema>) => {
    updateStage("stage2", "voice", true)
    onNext(data)
  }

  return (
    <GridSection columns={3} paddingTop="none" gap="sm" paddingBottom="lg">
      <SectionWrapper gap="md">
        <StandardHeader
          title={HeaderInfo.VOICE.title}
          subtitle={HeaderInfo.VOICE.subtitle}
          size="xs"
        />
        <Form {...form}>
          <SectionWrapper>
            <form className="flex flex-col gap-6">
              <FormField
                control={form.control}
                name="adjectives"
                render={({ field }) => (
                  <>
                    <div className="grid grid-cols-3 gap-2">
                      <div>Form field label</div>
                      <FormControl>
                        <Input />
                      </FormControl>
                    </div>
                    <FieldCollection
                      label="Adjectives"
                      description="Characteristics that define your agent"
                      onChange={field.onChange}
                      values={field.value}
                      required={true}
                      placeholder="New Adjective"
                      buttonMessage="Create Adjective"
                    />
                  </>
                )}
              />
              <FormField
                control={form.control}
                name="knowledge"
                render={({ field }) => (
                  <FieldCollection
                    label="Knowledge"
                    description="What your agent knows"
                    onChange={field.onChange}
                    values={field.value}
                    required={true}
                    placeholder="New Knowledge"
                    buttonMessage="Create Knowledge"
                  />
                )}
              />
              <FormField
                control={form.control}
                name="topics"
                render={({ field }) => (
                  <FieldCollection
                    label="Topics"
                    description="Key topics your agent will engage with"
                    onChange={field.onChange}
                    values={field.value}
                    required={true}
                    placeholder="New Topic"
                    buttonMessage="Create Topic"
                  />
                )}
              />
              <FormField
                control={form.control}
                name="styleAll"
                render={({ field }) => (
                  <FieldCollection
                    label="Styles"
                    description="How your agent talks in general"
                    onChange={field.onChange}
                    values={field.value}
                    required={true}
                    placeholder="New Style"
                    buttonMessage="Create Style (1 to 3 words)"
                    labelNote="(All interactions)"
                  />
                )}
              />
              <FormField
                control={form.control}
                name="stylePost"
                render={({ field }) => (
                  <FieldCollection
                    label="Styles"
                    description="How your agent talks when writing posts"
                    onChange={field.onChange}
                    values={field.value}
                    required={true}
                    placeholder="New Style"
                    buttonMessage="Create Style (1 to 3 words)"
                    labelNote="(Post)"
                  />
                )}
              />
              <FormField
                control={form.control}
                name="styleChat"
                render={({ field }) => (
                  <FieldCollection
                    label="Styles"
                    description="How your agent talks when responding to comments"
                    onChange={field.onChange}
                    values={field.value}
                    required={true}
                    placeholder="New Style"
                    buttonMessage="Create Style (1 to 3 words)"
                    labelNote="(Commenting)"
                  />
                )}
              />
            </form>
          </SectionWrapper>
          {mode !== "modify" && (
            <form className="flex flex-col gap-6">
              <FormField
                control={form.control}
                name="terms"
                render={({ field }) => (
                  <FieldCheckbox
                    content={
                      <span>
                        By completing this process, you accept our{" "}
                        <Link
                          href="/terms"
                          className="text-gray-950 font-semibold hover:underline"
                          target="_blank"
                        >
                          terms and conditions
                        </Link>
                      </span>
                    }
                    onChange={field.onChange}
                    value={field.value}
                    id="terms"
                  />
                )}
              />
            </form>
          )}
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
            Next
          </Button>
        </div>
      </div>
    </GridSection>
  )
}
