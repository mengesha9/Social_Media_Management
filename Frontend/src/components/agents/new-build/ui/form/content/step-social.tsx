"use client"

import { z } from "zod"
import { useState } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"

import { useProgress } from "@/store/agents/use-progress"

import { HeaderInfo } from "@/hooks/agents/constants"
import { BuildSchema, SocialSchema } from "@/hooks/agents/types"
import { socialSchema } from "@/hooks/agents/zod"

import { Form, FormField } from "@/components/ui/form"
import SectionWrapper from "@/components/agents/new-build/ui/form/section/section-wrapper"
import GridSection from "@/components/layout/grid/grid-section"
import StandardHeader from "@/components/interface/header/standard-header"
import FieldInput from "@/components/agents/new-build/ui/form/field/field-input"
import FieldSwitch from "@/components/agents/new-build/ui/form/field/field-switch"
import { Button } from "@/components/ui/button"
import { useToast } from "@/hooks/use-toast"
import ScraperHandler from "@/components/agents/new-build/ui/scraper/scraper-handler"

type StepSocialProps = {
  mode: "build" | "clone" | "modify"
  values: BuildSchema
  onNext: (data: SocialSchema) => void
  onBack: () => void
}

export default function StepSocial({
  mode,
  values,
  onNext,
  onBack,
}: StepSocialProps) {
  const { updateStage } = useProgress()
  const { toast } = useToast()
  const [isScrapingActive, setIsScrapingActive] = useState(false)
  const [formData, setFormData] = useState<BuildSchema | null>(null)

  const form = useForm<z.infer<typeof socialSchema>>({
    resolver: zodResolver(socialSchema),
    defaultValues: {
      username: values.username,
      password: values.password,
      email: values.email,
      scrape: values.scrape,
    },
  })

  const onSubmit = (data: z.infer<typeof socialSchema>) => {
    if (data.scrape && mode === "build") {
      setFormData({
        ...values,
        ...data,
      })
      setIsScrapingActive(true)
      return
    }

    if (data.scrape || mode !== "build") {
      updateStage("stage1", "social", true)
      updateStage("stage1", "cloning", true)
      onNext(data)
    } else {
      updateStage("stage1", "social", true)
      onNext(data)
    }
  }

  const handleScrapingComplete = (scrapedData: Partial<BuildSchema>) => {
    const mergedData = {
      ...formData,
      ...scrapedData,
      scrape: true,
    }

    updateStage("stage1", "social", true)
    updateStage("stage1", "cloning", true)

    toast({
      title: "Scraping Complete",
      description:
        "Your agent data has been successfully populated from your Twitter profile.",
    })

    onNext(mergedData as SocialSchema)
  }

  const handleScrapingError = (error: string) => {
    setIsScrapingActive(false)

    toast({
      title: "Scraping Failed",
      description: error,
      variant: "destructive",
    })
  }

  if (isScrapingActive && formData) {
    return (
      <ScraperHandler
        formData={formData}
        onScrapingComplete={handleScrapingComplete}
        onScrapingError={handleScrapingError}
      />
    )
  }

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
              {mode === "build" && (
                <FormField
                  control={form.control}
                  name="scrape"
                  render={({ field }) => (
                    <FieldSwitch
                      id="scrape"
                      label="Scrape"
                      description="Clone your Twitter profile and use it to autofill key fields - use this feature to build your agent in seconds"
                      onChange={field.onChange}
                      value={field.value}
                    />
                  )}
                />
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
          onClick={() => {
            // Trigger validation on all fields
            form.trigger().then((isValid) => {
              console.log(
                "Form validation result:",
                isValid,
                form.formState.errors
              )
              if (isValid) {
                form.handleSubmit(onSubmit)()
              } else {
                toast({
                  title: "Form Incomplete",
                  description:
                    "Please fill out all required fields (username, password, and email) before continuing.",
                  variant: "destructive",
                })
              }
            })
          }}
          size="sm"
          type="button"
        >
          Continue
        </Button>
      </div>
    </GridSection>
  )
}
