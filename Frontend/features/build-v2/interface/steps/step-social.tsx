import { PasswordInput } from "@/components/custom/password-input"
import { Button } from "@/components/ui/button"
import { Form, FormControl, FormField, FormItem } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { useAgentBuild } from "@/context/build/agent-build-provider"
import { useToast } from "@/hooks/use-toast"
import { socialSchema } from "@/schemas/build/build-schemas"
import { createScrapeJob } from "@/utils/build/createScrapeJob"
import { zodResolver } from "@hookform/resolvers/zod"
import { useState } from "react"
import { useForm } from "react-hook-form"
import { z } from "zod"
import StepScraping from "./step-scraping"
import FormItemWrapper from "./ui/form-item-wrapper"
import StepHeader from "./ui/step-header"
import StepWrapper, { StepWrapperInner } from "./ui/step-wrapper"

export default function StepSocial() {
  const { setFormData, setStep, formData } = useAgentBuild()
  const { toast } = useToast()

  const [scrapingJobId, setScrapingJobId] = useState<string | null>(null)

  const form = useForm<z.infer<typeof socialSchema>>({
    resolver: zodResolver(socialSchema),
    defaultValues: {
      username: formData.username || "",
      password: formData.password || "",
      email: formData.email || "",
      scrape: true,
    },
  })

  const onSubmit = async (data: z.infer<typeof socialSchema>) => {
    setFormData((prev) => ({
      ...prev,
      username: data.username,
      password: data.password,
      email: data.email,
    }))
    if (data.scrape) {
      const { data: scrapeData, error } = await createScrapeJob({
        username: data.username,
        websites: [],
      })
      if (error) {
        toast({
          title: "Error",
          description: "Failed to create scrape job",
        })
        return
      }
      setScrapingJobId(scrapeData)
    } else {
      setFormData((prev) => ({
        ...prev,
        username: data.username,
        password: data.password,
        email: data.email,
      }))
      setStep(2)
    }
  }

  if (scrapingJobId) {
    return <StepScraping scrapingJobId={scrapingJobId} />
  }

  return (
    <StepWrapper className="col-span-6">
      <StepWrapperInner type="wrapper">
        <StepHeader currentStepData={1} />
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} id="social-form">
            <StepWrapperInner>
              <FormField
                control={form.control}
                name="username"
                render={({ field }) => (
                  <FormItem>
                    <FormItemWrapper
                      label="Username"
                      required
                      direction="column"
                    >
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                    </FormItemWrapper>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="password"
                render={({ field }) => (
                  <FormItem>
                    <FormItemWrapper
                      label="Password"
                      required
                      direction="column"
                    >
                      <FormControl>
                        <PasswordInput className="w-full" {...field} />
                      </FormControl>
                    </FormItemWrapper>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormItemWrapper label="Email" required direction="column">
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                    </FormItemWrapper>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="scrape"
                render={({ field }) => (
                  <FormItem>
                    <FormControl>
                      <div className="flex flex-row items-center gap-2">
                        <FormItemWrapper
                          label="Scrape"
                          description="Clone your Twitter profile and use it to autofill key fields - use this feature to build your agent in seconds"
                          required
                          direction="row"
                          order="reverse"
                        >
                          <Switch
                            checked={field.value}
                            onCheckedChange={field.onChange}
                            className="mt-1"
                          />
                        </FormItemWrapper>
                      </div>
                    </FormControl>
                  </FormItem>
                )}
              />
            </StepWrapperInner>
          </form>
        </Form>
      </StepWrapperInner>
      <div className="flex flex-row justify-end">
        <Button
          size="sm"
          type="submit"
          form="social-form"
          disabled={!form.formState.isValid}
        >
          Next
        </Button>
      </div>
    </StepWrapper>
  )
}
