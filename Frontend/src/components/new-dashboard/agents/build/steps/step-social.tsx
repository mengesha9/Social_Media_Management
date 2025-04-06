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

export default function StepSocial({
  currentStepData,
  handlePreviousStep,
  handleNextStep,
  updateFormData,
  formData,
  startScrape,
  scrapingStatus,
  resetScrapingStatus,
  mode,
}: {
  currentStepData: NavigationItem
  handlePreviousStep: (step?: BuildStep) => void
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
      scrape: false,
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
    <div className="col-span-9 flex flex-col gap-4">
      <div className="flex flex-col border border-gray-200 rounded-md p-4">
        <StepHeader currentStepData={currentStepData} />
      </div>
      <div className="flex justify-between">
        <Button
          size="sm"
          variant="outline"
          onClick={() => handlePreviousStep()}
        >
          Previous
        </Button>
        <Button
          size="sm"
          onClick={form.handleSubmit(onSubmit)}
          disabled={!form.formState.isValid}
        >
          Next
        </Button>
      </div>
    </div>
  )
}
