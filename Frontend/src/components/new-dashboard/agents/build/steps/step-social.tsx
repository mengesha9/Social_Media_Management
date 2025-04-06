import {
  Form,
  FormControl,
  FormField,
  FormItem,
} from "@/components/new-dashboard/ui/form"
import { IconInput, Input } from "@/components/new-dashboard/ui/input"
import { Progress } from "@/components/new-dashboard/ui/progress"
import { Switch } from "@/components/new-dashboard/ui/switch"
import { Button } from "@/components/ui/button"
import { socialSchema } from "@/new-src/hooks/build/schemas"
import { BuildSchema, SocialSchema } from "@/new-src/hooks/build/types"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { BuildStep, NavigationItem } from "../build-content"
import FormItemWrapper from "./ui/form-item-wrapper"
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
  scrapingProgress,
}: {
  currentStepData: NavigationItem
  handleNextStep: (step?: BuildStep) => void
  updateFormData: (data: Partial<SocialSchema>) => void
  formData: BuildSchema
  startScrape: (data: Partial<SocialSchema>) => Promise<void>
  scrapingStatus: "idle" | "scraping" | "done"
  resetScrapingStatus: () => void
  mode: "build" | "edit"
  scrapingProgress: number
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
      <div className="flex flex-col gap-4 w-[600px]">
        <div className="flex flex-col gap-2">
          <div>Scraping...</div>
          <div className="flex flex-row gap-2 items-center w-full">
            <Progress value={scrapingProgress} />
            <div>{scrapingProgress}%</div>
          </div>
          <Button size="sm" onClick={handleScrapeDone} disabled={true}>
            Next
          </Button>
        </div>
      </div>
    )
  }

  if (scrapingStatus === "done") {
    return (
      <div className="flex flex-col gap-4">
        <div>Done</div>
        <Progress value={scrapingProgress} />
        <div>{scrapingProgress}%</div>
        <Button size="sm" onClick={handleScrapeDone}>
          Next
        </Button>
      </div>
    )
  }

  return (
    <StepWrapper className={mode === "build" ? "col-span-7" : ""}>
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
                        <IconInput
                          type="password"
                          iconPosition="right"
                          className="w-full"
                          {...field}
                        />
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
              {mode === "build" && (
                <FormField
                  control={form.control}
                  name="scrape"
                  render={({ field }) => (
                    <FormItem>
                      <FormControl>
                        <div className="flex flex-row gap-2 items-center">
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
              )}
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
