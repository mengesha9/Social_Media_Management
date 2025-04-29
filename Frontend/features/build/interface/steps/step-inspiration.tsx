"use client"
import { Button } from "@/components/ui/button"
import { Form, FormField, FormItem } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { useAgentBuild } from "@/context/build/agent-build-provider"
import { useToast } from "@/hooks/use-toast"
import { inspirationSchema } from "@/schemas/build/build-schemas"
import { createScrapeJob } from "@/utils/build/createScrapeJob"
import { zodResolver } from "@hookform/resolvers/zod"
import { useEffect, useState } from "react"
import { useForm } from "react-hook-form"
import { z } from "zod"
import StepScraping from "./step-scraping"
import FormItemWrapper from "./ui/form-item-wrapper"
import StepHeader from "./ui/step-header"
import StepWrapper, { StepWrapperInner } from "./ui/step-wrapper"

export default function StepInspiration() {
  const { setFormData, setStep } = useAgentBuild()
  const { toast } = useToast()

  const [scrapingJobId, setScrapingJobId] = useState<string | null>(null)

  const form = useForm<z.infer<typeof inspirationSchema>>({
    resolver: zodResolver(inspirationSchema),
    defaultValues: {
      websites: "",
      twitterAccounts: "",
    },
  })

  const onSubmit = async (data: z.infer<typeof inspirationSchema>) => {
    const sites: string[] = data.websites?.trim() ? [data.websites.trim()] : []

    setFormData((prev) => ({
      ...prev,
      twitterAccounts: data.twitterAccounts,
      websites: data.websites ?? "",
    }))

    const { data: jobId, error } = await createScrapeJob({
      username: data.twitterAccounts,
      websites: sites,
    })

    if (error) {
      toast({
        title: "Error",
        description: "Failed to create scrape job",
      })
      return
    }

    console.log("Scrape job id", jobId)

    setScrapingJobId(jobId)
  }

  useEffect(() => {
    console.log("Scraping job id", scrapingJobId)
  }, [scrapingJobId])

  if (scrapingJobId) {
    return <StepScraping scrapingJobId={scrapingJobId} />
  }

  return (
    <StepWrapper className="col-span-6">
      <StepWrapperInner type="wrapper">
        <StepHeader currentStepData={2} />
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} id="inspiration-form">
            <StepWrapperInner>
              <FormField
                control={form.control}
                name="twitterAccounts"
                render={({ field }) => (
                  <FormItem>
                    <FormItemWrapper label="Twitter Account" direction="column">
                      <Input
                        {...field}
                        placeholder="Enter Twitter account"
                        className="w-full"
                      />
                    </FormItemWrapper>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="websites"
                render={({ field }) => (
                  <FormItem>
                    <FormItemWrapper label="Website" direction="column">
                      <Input
                        {...field}
                        placeholder="Enter website"
                        className="w-full"
                      />
                    </FormItemWrapper>
                  </FormItem>
                )}
              />
            </StepWrapperInner>
          </form>
        </Form>
      </StepWrapperInner>
      <div className="flex justify-between">
        <Button size="sm" variant="outline" onClick={() => setStep(1)}>
          Previous
        </Button>
        <Button
          size="sm"
          type="submit"
          form="inspiration-form"
          disabled={!form.formState.isValid}
        >
          Next
        </Button>
      </div>
    </StepWrapper>
  )
}
