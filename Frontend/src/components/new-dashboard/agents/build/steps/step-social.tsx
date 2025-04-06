import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
} from "@/components/new-dashboard/ui/form"
import { IconInput, Input } from "@/components/new-dashboard/ui/input"
import { Switch } from "@/components/new-dashboard/ui/switch"
import { Button } from "@/components/ui/button"
import { socialSchema } from "@/new-src/hooks/build/schemas"
import {
  BuildSchema,
  InspirationSchema,
  SocialSchema,
} from "@/new-src/hooks/build/types"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { BuildStep, NavigationItem } from "../build-content"
import StepHeader from "./ui/step-header"
import StepWrapper, { StepWrapperInner } from "./ui/step-wrapper"

export default function StepSocial({
  currentStepData,
  handleNextStep,
  updateFormData,
  formData,
  startScrape,
  scrapingStatus,
  resetScrapingStatus,
  mode,
}: {
  currentStepData: NavigationItem
  handleNextStep: (step?: BuildStep) => void
  updateFormData: (data: Partial<SocialSchema>) => void
  formData: BuildSchema
  startScrape: (
    data: Partial<SocialSchema> | Partial<InspirationSchema>
  ) => Promise<void>
  scrapingStatus: "idle" | "scraping" | "done"
  resetScrapingStatus: () => void
  mode: "build" | "edit"
}) {
  const form = useForm<SocialSchema>({
    resolver: zodResolver(socialSchema),
    defaultValues: {
      username: formData.username || "",
      password: formData.password || "",
      email: formData.email || "",
      scrape: formData.scrape || false,
    },
  })

  const onSubmit = async (data: SocialSchema) => {
    updateFormData(data)

    if (data.scrape && mode === "build") {
      await startScrape({
        username: data.username,
        password: data.password,
        email: data.email,
        websites: formData.websites,
        twitterAccount: formData.twitterAccount,
      })
    } else if (mode === "build") {
      handleNextStep()
    } else {
      handleNextStep("profile")
    }
  }

  const handleScrapeDone = () => {
    resetScrapingStatus()
    handleNextStep("profile")
  }

  if (scrapingStatus === "scraping") {
    return (
      <div className="flex flex-col gap-4">
        <div>Scraping...</div>
        <Button size="sm" onClick={handleScrapeDone} disabled={true}>
          Next
        </Button>
      </div>
    )
  }

  if (scrapingStatus === "done") {
    return (
      <div className="flex flex-col gap-4">
        <div>Done</div>
        <Button size="sm" onClick={handleScrapeDone}>
          Next
        </Button>
      </div>
    )
  }

  return (
    <StepWrapper>
      <StepWrapperInner type="wrapper">
        <StepHeader currentStepData={currentStepData} />
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} id="social-form">
            <StepWrapperInner>
              <FormField
                control={form.control}
                name="username"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Username</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="password"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Password</FormLabel>
                    <FormControl>
                      <IconInput
                        type="password"
                        iconPosition="right"
                        className="w-full"
                        {...field}
                      />
                    </FormControl>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="scrape"
                render={({ field }) => (
                  <FormItem>
                    <FormControl>
                      <div className="flex flex-row gap-2 items-center">
                        <FormLabel>Scrape</FormLabel>
                        <Switch
                          checked={field.value}
                          onCheckedChange={field.onChange}
                        />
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
