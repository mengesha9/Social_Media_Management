"use client"

import { z } from "zod"
import { useState, useRef, useEffect } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"

import { useProgress } from "@/store/agents/use-progress"

import { HeaderInfo } from "@/hooks/agents/constants"
import { CloningSchema, BuildSchema } from "@/hooks/agents/types"
import { cloningSchema } from "@/hooks/agents/zod"
import { validateTwitterUsername } from "@/hooks/agents/utils/twitter-validation"

import { Form, FormField } from "@/components/ui/form"
import SectionWrapper from "@/components/agents/new-build/ui/form/section/section-wrapper"
import GridSection from "@/components/layout/grid/grid-section"
import StandardHeader from "@/components/interface/header/standard-header"
import FieldCollection from "@/components/agents/new-build/ui/form/field/field-collection"
import { Button } from "@/components/ui/button"
import { useToast } from "@/hooks/use-toast"
import ScraperHandler from "@/components/agents/new-build/ui/scraper/scraper-handler"

type StepCloningProps = {
  values: BuildSchema
  onNext: (data: CloningSchema) => void
  onBack: () => void
}

export default function StepCloning({
  values,
  onNext,
  onBack,
}: StepCloningProps) {
  const { updateStage } = useProgress()
  const { toast } = useToast()
  const [isScrapingActive, setIsScrapingActive] = useState(false)
  const [formData, setFormData] = useState<BuildSchema | null>(null)
  const formSubmissionRef = useRef<boolean>(false)

  useEffect(() => {
    return () => {
      formSubmissionRef.current = false
    }
  }, [])

  const form = useForm<z.infer<typeof cloningSchema>>({
    resolver: zodResolver(cloningSchema),
    defaultValues: {
      websites: values.websites,
      twitterAccount: values.twitterAccount,
    },
  })

  const onSubmit = (data: z.infer<typeof cloningSchema>) => {
    if (formSubmissionRef.current) return

    const hasWebsites = Array.isArray(data.websites) && data.websites.length > 0
    const twitterAccount = data.twitterAccount ?? []
    const hasTwitterAccount = twitterAccount.length > 0

    if (hasTwitterAccount) {
      const validationResult = validateTwitterUsername(twitterAccount[0])
      if (!validationResult.valid) {
        toast({
          title: "Invalid Twitter Account",
          description:
            validationResult.error || "Please check your Twitter username",
          variant: "destructive",
        })
        return
      }
    }

    formSubmissionRef.current = true

    if (hasWebsites || hasTwitterAccount) {
      setFormData({
        ...values,
        ...data,
      })
      setIsScrapingActive(true)
      return
    }

    updateStage("stage1", "cloning", true)
    onNext(data)
  }

  const handleScrapingComplete = (scrapedData: Partial<BuildSchema>) => {
    const mergedData = {
      ...formData,
      ...scrapedData,
    }

    updateStage("stage1", "cloning", true)

    toast({
      title: "Scraping Complete",
      description:
        "Your agent data has been successfully populated from the provided sources.",
    })

    onNext(mergedData as CloningSchema)
  }

  const handleScrapingError = (error: string) => {
    formSubmissionRef.current = false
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
          title={HeaderInfo.CLONING.title}
          subtitle={HeaderInfo.CLONING.subtitle}
          size="xs"
        />
        <Form {...form}>
          <SectionWrapper>
            <form className="flex flex-col gap-6">
              <FormField
                control={form.control}
                name="websites"
                render={({ field }) => (
                  <FieldCollection
                    label="Websites"
                    onChange={field.onChange}
                    values={field.value || []}
                    direction="column"
                    placeholder="Enter website URL"
                    buttonMessage="Add Website"
                    labelNote="(Maximum 2)"
                    maxItems={2}
                  />
                )}
              />
              <FormField
                control={form.control}
                name="twitterAccount"
                render={({ field }) => (
                  <FieldCollection
                    label="Twitter Account"
                    onChange={field.onChange}
                    values={field.value || []}
                    direction="column"
                    placeholder="Enter Twitter username (without @)"
                    buttonMessage="Add Account"
                    labelNote="(Maximum 1)"
                    maxItems={1}
                    validateInput={validateTwitterUsername}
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
        <Button onClick={form.handleSubmit(onSubmit)} size="sm" type="button">
          Begin Build
        </Button>
      </div>
    </GridSection>
  )
}
