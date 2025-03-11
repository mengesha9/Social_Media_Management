"use client"

import { useEffect } from "react"
import { z } from "zod"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"

import { HeaderInfo } from "@/hooks/agents/constants"
import { profileSchema } from "@/hooks/agents/zod"
import {
  BuildSchema,
  ProfileSchema,
  MessageExample,
} from "@/hooks/agents/types"

import { useProgress } from "@/store/agents/use-progress"

import { Form, FormField } from "@/components/ui/form"
import SectionWrapper from "@/components/agents/new-build/ui/form/section/section-wrapper"
import GridSection from "@/components/layout/grid/grid-section"
import StandardHeader from "@/components/interface/header/standard-header"
import FieldInput from "@/components/agents/new-build/ui/form/field/field-input"
import FieldCollection from "@/components/agents/new-build/ui/form/field/field-collection"
import FieldMessage from "@/components/agents/new-build/ui/form/field/field-message"
import { Button } from "@/components/ui/button"

type StepProfileProps = {
  values: BuildSchema
  onNext: (data: ProfileSchema) => void
  onBack: () => void
}

export default function StepProfile({
  values,
  onNext,
  onBack,
}: StepProfileProps) {
  const { updateStage } = useProgress()

  console.log("values: ", values)

  const prepareMessageExamples = (): MessageExample[] => {
    if (
      !Array.isArray(values.messageExamples) ||
      values.messageExamples.length === 0
    ) {
      return []
    }

    const agentName = values.name || "itzsuds"

    return values.messageExamples.map((example, index) => {
      const user = index % 2 === 0 ? "community_member" : agentName

      let content = ""
      if (typeof example === "string") {
        content = example
      } else if (example && typeof example === "object") {
        if (typeof example.content === "string") {
          content = example.content
        } else if (
          example.content &&
          typeof example.content === "object" &&
          example.content !== null
        ) {
          const objContent = example.content as Record<string, any>
          if ("text" in objContent) {
            content = String(objContent.text)
          } else {
            content = JSON.stringify(objContent)
          }
        } else if (example.content) {
          content = String(example.content)
        }
      }

      return {
        user: user,
        content: content,
      }
    })
  }

  const form = useForm<z.infer<typeof profileSchema>>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      name: values.name,
      bio: values.bio,
      system: values.system,
      lore: values.lore,
      postExamples: values.postExamples,
      // messageExamples: prepareMessageExamples(),
      messageExamples: [],
    },
  })

  useEffect(() => {
    console.log("messageExamples: ", form.getValues("messageExamples"))
  }, [form])

  useEffect(() => {
    if (form.formState.isDirty) {
      updateStage("stage2", "profile", false)
    }
  }, [form.formState.isDirty, updateStage])

  const onSubmit = (data: z.infer<typeof profileSchema>) => {
    updateStage("stage2", "profile", true)
    onNext(data)
  }

  return (
    <GridSection columns={3} paddingTop="none" gap="sm" paddingBottom="lg">
      <SectionWrapper gap="md">
        <StandardHeader
          title={HeaderInfo.PROFILE.title}
          subtitle={HeaderInfo.PROFILE.subtitle}
          size="xs"
        />
        <Form {...form}>
          <SectionWrapper>
            <form className="flex flex-col gap-6">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FieldInput
                    label="Name"
                    onChange={field.onChange}
                    value={field.value}
                    required
                  />
                )}
              />
              <FormField
                control={form.control}
                name="bio"
                render={({ field }) => (
                  <FieldCollection
                    label="Biography"
                    onChange={field.onChange}
                    values={field.value}
                    required
                    placeholder="New Biography"
                    buttonMessage="Create Biography"
                  />
                )}
              />
              <FormField
                control={form.control}
                name="system"
                render={({ field }) => (
                  <FieldInput
                    label="System"
                    description="What does your agent do?"
                    onChange={field.onChange}
                    value={field.value}
                    required
                    type="textarea"
                  />
                )}
              />
              <FormField
                control={form.control}
                name="lore"
                render={({ field }) => (
                  <FieldCollection
                    label="Lore"
                    onChange={field.onChange}
                    values={field.value}
                    required
                    placeholder="New Lore"
                    buttonMessage="Create Lore"
                  />
                )}
              />
              <FormField
                control={form.control}
                name="postExamples"
                render={({ field }) => (
                  <FieldCollection
                    label="Examples"
                    onChange={field.onChange}
                    values={field.value}
                    required
                    placeholder="New Post Example"
                    buttonMessage="Create Post Example"
                    labelNote="(Post)"
                  />
                )}
              />
              <FormField
                control={form.control}
                name="messageExamples"
                render={({ field }) => (
                  <FieldMessage
                    label="Examples"
                    onChange={field.onChange}
                    values={field.value}
                    required
                    options={[
                      { label: "Community Member", value: "community_member" },
                      { label: "Industry Peer", value: "industry_peer" },
                      { label: "New Founder", value: "new_founder" },
                      { label: "Friend", value: "friend" },
                      { label: "Customer", value: "customer" },
                      { label: "Investor", value: "investor" },
                    ]}
                    labelNote="(Message)"
                    placeholder="Create Message Example"
                    dropdownMessage="Select an user"
                  />
                )}
              />
              {/* <FormField
                control={form.control}
                name="messageExamples"
                render={({ field }) => (
                  <FieldMessageExamples
                    label="Examples"
                    onChange={field.onChange}
                    values={field.value}
                    required
                    labelNote="(Message)"
                    agentName={form.watch("name")}
                  />
                )}
              /> */}
            </form>
          </SectionWrapper>
        </Form>
      </SectionWrapper>
      <div className="flex justify-between">
        <Button type="button" variant="outline" onClick={onBack}>
          Back
        </Button>
        <Button type="button" onClick={form.handleSubmit(onSubmit)}>
          Next
        </Button>
      </div>
    </GridSection>
  )
}
