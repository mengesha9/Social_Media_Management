"use client"

import { z } from "zod"
import { useForm, useWatch } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"

import { HeaderInfo } from "@/hooks/agents/constants"
import { BuildSchema, SocialSchema } from "@/hooks/agents/types"
import { socialSchema } from "@/hooks/agents/zod"

import { Form, FormField } from "@/components/ui/form"
import SectionWrapper from "@/components/agents/new-build/ui/form/section/section-wrapper"
import GridSection from "@/components/layout/grid/grid-section"
import StandardHeader from "@/components/interface/header/standard-header"
import FieldInput from "@/components/agents/new-build/ui/form/field/field-input"
import FieldSwitch from "@/components/agents/new-build/ui/form/field/field-switch"
import FormMsg from "@/components/agents/new-build/ui/msg/form-msg"
import { Button } from "@/components/ui/button"
import { useEffect } from "react"

type StepSocialProps = {
  mode: "build" | "clone" | "modify"
  values: BuildSchema
  onNext: () => void
  onBack: () => void
  onAuthenticate: (data: SocialSchema) => void
  isAuthenticated: boolean
}

export default function StepSocial({
  mode,
  values,
  onNext,
  onBack,
  onAuthenticate,
  isAuthenticated,
}: StepSocialProps) {
  const form = useForm<z.infer<typeof socialSchema>>({
    resolver: zodResolver(socialSchema),
    defaultValues: {
      username: values.username,
      password: values.password,
      email: values.email,
      xUrl: values.xUrl,
      scrape: values.scrape,
    },
  })

  const scrape = useWatch({
    control: form.control,
    name: "scrape",
  })

  const onSubmit = (data: z.infer<typeof socialSchema>) => {
    onAuthenticate(data)
  }

  useEffect(() => {
    if (form.formState.errors) {
      console.log(form.formState.errors)
    }
  }, [form.formState.errors])

  return (
    <GridSection columns={2} paddingTop="none" gap="sm" paddingBottom="lg">
      <SectionWrapper gap="md">
        <StandardHeader
          title={HeaderInfo.SOCIAL.title}
          subtitle={HeaderInfo.SOCIAL.subtitle}
          size="xs"
        />
        <Form {...form}>
          <SectionWrapper>
            <form className="flex flex-col gap-6">
              <FormField
                control={form.control}
                name="username"
                render={({ field }) => (
                  <FieldInput
                    id="username"
                    label="Username"
                    onChange={field.onChange}
                    value={field.value}
                    direction="column"
                    required
                  />
                )}
              />
              <FormField
                control={form.control}
                name="password"
                render={({ field }) => (
                  <FieldInput
                    id="password"
                    label="Password"
                    onChange={field.onChange}
                    value={field.value}
                    direction="column"
                    required
                    type="password"
                  />
                )}
              />
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FieldInput
                    id="email"
                    label="Email"
                    onChange={field.onChange}
                    value={field.value}
                    direction="column"
                    required
                  />
                )}
              />
              {scrape && (
                <FormField
                  control={form.control}
                  name="xUrl"
                  render={({ field }) => (
                    <FieldInput
                      id="xUrl"
                      label="X URL"
                      onChange={field.onChange}
                      value={field.value || ""}
                      direction="column"
                      required
                    />
                  )}
                />
              )}
              {mode === "build" && (
                <FormField
                  control={form.control}
                  name="scrape"
                  render={({ field }) => (
                    <FieldSwitch
                      id="scrape"
                      label="Scrape"
                      description="Prefill agent's attributes using your Twitter account."
                      onChange={field.onChange}
                      value={field.value}
                    />
                  )}
                />
              )}
              {isAuthenticated ? (
                <FormMsg
                  header="Authentication successful"
                  subheading="We'll analyze data from your account to understand how you interact with content. This helps us personalize your AI agent to reflect your unique preferences."
                />
              ) : (
                <Button
                  onClick={form.handleSubmit(onSubmit)}
                  size="sm"
                  type="button"
                  variant="outline-primary"
                  className="w-fit mt-4"
                >
                  Authenticate Account
                </Button>
              )}
            </form>
          </SectionWrapper>
        </Form>
      </SectionWrapper>
      <div className="flex flex-row justify-between">
        <Button variant="outline" onClick={onBack} size="sm" type="button">
          Cancel
        </Button>
        <Button
          onClick={isAuthenticated ? onNext : form.handleSubmit(onSubmit)}
          size="sm"
          type="button"
          disabled={!isAuthenticated}
        >
          Continue
        </Button>
      </div>
    </GridSection>
  )
}
