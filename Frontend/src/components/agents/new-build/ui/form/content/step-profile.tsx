"use client"

import { useEffect } from "react"
import { z } from "zod"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"

import { HeaderInfo } from "@/hooks/agents/constants"
import { profileSchema } from "@/hooks/agents/zod"
import { BuildSchema, ProfileSchema } from "@/hooks/agents/types"
import { transformMessageExamples } from "@/hooks/agents/helper"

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

  const form = useForm<z.infer<typeof profileSchema>>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      name: values.name,
      bio: values.bio,
      system: values.system,
      lore: values.lore,
      postExamples: values.postExamples,
      messageExamples: transformMessageExamples({
        messageExamples: values.messageExamples,
        agentName: values.name,
      }),
    },
  })

  const agentName = form.watch("name")

  // useEffect(() => {
  //   console.log("Errors: ", form.formState.errors)
  // }, [form.formState.errors])

  useEffect(() => {
    console.log("messageExamples: ", form.getValues("messageExamples"))
  }, [form])

  useEffect(() => {
    if (form.formState.isDirty) {
      updateStage("stage2", "profile", false)
    }
  }, [form.formState.isDirty, updateStage])

  const onSubmit = (data: z.infer<typeof profileSchema>) => {
    const transformedMessageExamples = transformMessageExamples({
      messageExamples: data.messageExamples,
      agentName: agentName,
    })
    updateStage("stage2", "profile", true)
    onNext({
      ...data,
      messageExamples: transformedMessageExamples,
    })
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
                    label="Agent Name"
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
                    label="Who is this agent?"
                    onChange={field.onChange}
                    description="If your agent were a person, what would they do? Where would they live? Hobbies? Interests?"
                    values={field.value}
                    required
                    placeholder="New Biography"
                    buttonMessage="Agent Details (1-2 sentences)"
                  />
                )}
              />
              <FormField
                control={form.control}
                name="system"
                render={({ field }) => (
                  <FieldInput
                    label="Agent Role & Purpose"
                    description="What do you want this agent to do? Talking about a product? Sell your services? Provide industry specific advice?"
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
                    label="Agent History & Achievements"
                    onChange={field.onChange}
                    values={field.value}
                    required
                    placeholder="New Lore"
                    buttonMessage="Agent Achievements (6+ entries)"
                    description="What professional or personal accomplishments has your agent achieved? Awards won? Certifications?"
                  />
                )}
              />
              <FormField
                control={form.control}
                name="postExamples"
                render={({ field }) => (
                  <FieldCollection
                    label="Example Posts"
                    description="What are some posts your agent would write?"
                    onChange={field.onChange}
                    values={field.value}
                    required
                    placeholder="New Post Example"
                    buttonMessage="Create Post Example"
                    labelNote="(5+ posts)"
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
                    agentName={agentName}
                    errors={form.formState.errors}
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
        <Button type="button" variant="outline" onClick={onBack} size="sm">
          Back
        </Button>
        <Button type="button" onClick={form.handleSubmit(onSubmit)} size="sm">
          Next
        </Button>
      </div>
    </GridSection>
  )
}
