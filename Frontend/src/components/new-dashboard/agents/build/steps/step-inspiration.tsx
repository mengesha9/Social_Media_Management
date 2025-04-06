import { Form, FormField, FormItem } from "@/components/new-dashboard/ui/form"
import { Button } from "@/components/ui/button"
import { inspirationSchema } from "@/new-src/hooks/build/schemas"
import { BuildSchema, InspirationSchema } from "@/new-src/hooks/build/types"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { BuildStep, NavigationItem } from "../build-content"
import InputCollection from "./inputs/input-collection"
import FormItemWrapper from "./ui/form-item-wrapper"
import StepHeader from "./ui/step-header"
import StepWrapper, { StepWrapperInner } from "./ui/step-wrapper"

export default function StepInspiration({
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
  updateFormData: (data: Partial<InspirationSchema>) => void
  formData: BuildSchema
  startScrape: (data: Partial<InspirationSchema>) => Promise<void>
  scrapingStatus: "idle" | "scraping" | "done"
  resetScrapingStatus: () => void
  mode: "build" | "edit"
}) {
  const form = useForm<InspirationSchema>({
    resolver: zodResolver(inspirationSchema),
    defaultValues: {
      websites: formData.websites || [],
      twitterAccount: formData.twitterAccount || [],
    },
  })

  const onSubmit = async (data: InspirationSchema) => {
    updateFormData(data)

    if (mode === "build") {
      await startScrape({
        websites: data.websites,
        twitterAccount: data.twitterAccount,
      })
    } else {
      handleNextStep()
    }
  }

  const handleScrapeDone = () => {
    resetScrapingStatus()
    handleNextStep()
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
    <StepWrapper className={mode === "build" ? "col-span-7" : ""}>
      <StepWrapperInner type="wrapper">
        <StepHeader currentStepData={currentStepData} />
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} id="inspiration-form">
            <StepWrapperInner>
              <FormField
                control={form.control}
                name="websites"
                render={({ field }) => (
                  <FormItem>
                    <FormItemWrapper
                      label="Websites"
                      direction="column"
                      note="Maximum 3"
                    >
                      <InputCollection
                        field={field}
                        placeholder="Enter website"
                        buttonText="Add Website"
                        limit={3}
                      />
                    </FormItemWrapper>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="twitterAccount"
                render={({ field }) => (
                  <FormItem>
                    <FormItemWrapper
                      label="Twitter Account"
                      direction="column"
                      note="Maximum 2"
                    >
                      <InputCollection
                        field={field}
                        placeholder="Enter Twitter account"
                        buttonText="Add Twitter Account"
                        limit={2}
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
        <Button
          size="sm"
          variant="outline"
          onClick={() => handlePreviousStep()}
        >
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
