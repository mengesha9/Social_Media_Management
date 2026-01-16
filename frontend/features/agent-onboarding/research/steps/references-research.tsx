"use client"
import ArrayInput from "@/components/ui/array-input"
import { Button } from "@/components/ui/button"
import { Form, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Separator } from "@/components/ui/separator"
import TextareaWithLimit from "@/components/ui/textarea-with-limit"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import {
  normalizeUrl,
  researchReferencesSchema,
  twitterUsernameSchema,
  websiteSchema,
} from "@/schemas/onboarding/research-schemas"
import { zodResolver } from "@hookform/resolvers/zod"
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react"
import { useForm } from "react-hook-form"
import { z } from "zod"
import { getPlatformConfig } from "../../configuration/platform-config"
import PlatformFieldWrapper from "../../configuration/platform-field-wrapper"
import { useResearch } from "../research-provider"
import ResearchFileUpload from "./research-file-upload"

export default function ReferencesResearch({
  defaultValues,
}: {
  defaultValues: z.infer<typeof researchReferencesSchema>
}) {
  const { handleInputChange, isReviewAvailable, handleSetFormStep, uploadingFiles, platform } =
    useResearch()

  const config = getPlatformConfig(platform)
  const form = useForm({
    defaultValues,
    resolver: zodResolver(researchReferencesSchema as any),
  })

  const onSubmit = async (data: z.infer<typeof researchReferencesSchema>) => {
    handleSetFormStep(5) // Go to review step
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex flex-col gap-2">
          <h2 className="text-2xl font-medium">{config.references.title}</h2>
          <p className="text-muted-foreground text-sm">{config.references.description}</p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            onClick={() => {
              // For Twitter and Reddit, go back to voice step (2) since post length step (3) is skipped
              // For LinkedIn, go back to post length step (3)
              const previousStep = platform === "twitter" || platform === "reddit" ? 2 : 3
              handleSetFormStep(previousStep)
            }}
            disabled={uploadingFiles.length > 0}
          >
            <ChevronLeftIcon className="size-4" />
            Back
          </Button>
          {isReviewAvailable ? (
            <Button
              type="submit"
              form="target-form"
              disabled={uploadingFiles.length > 0}
              loading={form.formState.isSubmitting}
            >
              Save & Continue
              <ChevronRightIcon className="size-4" />
            </Button>
          ) : (
            <Tooltip>
              <TooltipTrigger asChild>
                <div>
                  <Button disabled={true}>
                    Save & Continue
                    <ChevronRightIcon className="size-4" />
                  </Button>
                </div>
              </TooltipTrigger>
              <TooltipContent>
                <p>All required fields must be completed before you can review your agent.</p>
              </TooltipContent>
            </Tooltip>
          )}
        </div>
      </div>
      <Separator className="my-4" />

      <div className="rounded-lg pb-4 lg:border lg:p-4 lg:pb-8">
        <Form {...form}>
          {/* @ts-ignore - we can safely ignore this because we are using the form prop */}
          <form
            className="space-y-6 lg:space-y-8"
            id="target-form"
            onSubmit={form.handleSubmit(onSubmit)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault()
              }
            }}
          >
            <PlatformFieldWrapper fieldName="mainTwitterAccount" stepName="references">
              <FormField
                control={form.control}
                name="mainTwitterAccount"
                render={({ field }) => {
                  const fieldConfig = config.references.fields.mainTwitterAccount
                  return (
                    <FormItem>
                      <FormLabel className="flex items-start sm:min-h-[2rem] md:min-h-[2rem]">
                        {fieldConfig?.label ||
                          "If you want your persona to clone your X profile, enter your X handle without the '@' (Optional and should be if you have post history)"}
                      </FormLabel>
                      <Input
                        {...field}
                        placeholder="LeoDiCaprio"
                        maxLength={28}
                        onBlur={(e) => {
                          handleInputChange(e.target.value, "mainTwitterAccount")
                        }}
                      />
                      <FormMessage />
                    </FormItem>
                  )
                }}
              />
            </PlatformFieldWrapper>

            <PlatformFieldWrapper fieldName="otherTwitterAccounts" stepName="references">
              <FormField
                control={form.control}
                name="otherTwitterAccounts"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="flex items-start sm:min-h-[2rem] md:min-h-[2rem]">
                      Do you want your persona to take inspiration from any other X accounts? (Enter
                      X handle without '@').
                    </FormLabel>
                    <ArrayInput
                      placeholder="elonmusk"
                      maxItems={10}
                      maxLength={28}
                      value={field.value}
                      formErrors={form.formState.errors.otherTwitterAccounts as any}
                      onValueChange={(value) => {
                        handleInputChange(value, "otherTwitterAccounts")
                        field.onChange(value)
                      }}
                      itemValidationSchema={twitterUsernameSchema}
                    />
                    <FormMessage />
                  </FormItem>
                )}
              />
            </PlatformFieldWrapper>

            <PlatformFieldWrapper fieldName="linkedinUrl" stepName="references">
              <FormField
                control={form.control}
                name="linkedinUrl"
                render={({ field }) => {
                  const fieldConfig = config.references.fields.linkedinUrl
                  return (
                    <FormItem>
                      <FormLabel className="flex items-start sm:min-h-[2rem] md:min-h-[2rem]">
                        {fieldConfig?.label ||
                          "Would you like your agent to analyze your LinkedIn profile? If so, enter your full LinkedIn profile URL."}
                      </FormLabel>
                      <Input
                        {...field}
                        placeholder={fieldConfig?.placeholder || "linkedin.com/in/yourprofile"}
                        maxLength={255}
                        onBlur={(e) => {
                          const normalizedValue =
                            e.target.value.trim() === "" ? "" : normalizeUrl(e.target.value)
                          field.onChange(normalizedValue)
                          handleInputChange(normalizedValue, "linkedinUrl")
                        }}
                      />
                      <FormMessage />
                    </FormItem>
                  )
                }}
              />
            </PlatformFieldWrapper>

            <FormField
              control={form.control}
              name="websites"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="flex items-start sm:min-h-[2rem] md:min-h-[2rem]">
                    What websites do you want your persona to take inspiration from? (Enter website
                    URL)
                  </FormLabel>
                  <ArrayInput
                    placeholder="squiblabs.ai"
                    maxItems={10}
                    displayLikeURLs
                    maxLength={255}
                    value={field.value}
                    formErrors={form.formState.errors.websites as any}
                    onValueChange={(value) => {
                      handleInputChange(value, "websites")
                      field.onChange(value)
                    }}
                    itemValidationSchema={websiteSchema}
                  />
                  <FormMessage />
                </FormItem>
              )}
            />

            <ResearchFileUpload form={form} />

            <FormField
              control={form.control}
              name="additionalReferencesInfo"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="flex items-start sm:min-h-[2rem] md:min-h-[2rem]">
                    <span className="flex items-center gap-2">
                      Anything else you would like your Persona to know?
                      <TooltipProvider>
                        <Tooltip delayDuration={0}>
                          <TooltipTrigger asChild>
                            <span className="border-muted-foreground/40 hover:border-muted-foreground/60 bg-background hover:bg-muted text-muted-foreground hover:text-foreground inline-flex h-4 w-4 cursor-help items-center justify-center rounded-full border text-xs transition-all select-none">
                              ?
                            </span>
                          </TooltipTrigger>
                          <TooltipContent
                            side="top"
                            className="bg-background/95 border-border text-muted-foreground max-w-xs backdrop-blur-sm"
                          >
                            <div className="space-y-2">
                              <p>
                                Share any final details about your personality, interests, or
                                context that would help your agent represent you better.
                              </p>
                              <p className="text-xs">
                                This is your last chance to add important information that wasn't
                                covered in previous sections.
                              </p>
                            </div>
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    </span>
                  </FormLabel>
                  <TextareaWithLimit
                    {...field}
                    className="h-24"
                    placeholder="I love hiking and I'm a big fan of the outdoors..."
                    maxLength={2000}
                    onBlur={(e) => {
                      handleInputChange(e.target.value, "additionalReferencesInfo")
                    }}
                  />
                  <FormMessage />
                </FormItem>
              )}
            />
          </form>
        </Form>
      </div>
      <div className="mt-2 flex items-center justify-start gap-2 sm:justify-end">
        <Button
          variant="outline"
          onClick={() => {
            // For Twitter and Reddit, go back to voice step (2) since post length step (3) is skipped
            // For LinkedIn, go back to post length step (3)
            const previousStep = platform === "twitter" || platform === "reddit" ? 2 : 3
            handleSetFormStep(previousStep)
          }}
          disabled={uploadingFiles.length > 0}
        >
          <ChevronLeftIcon className="size-4" />
          Back
        </Button>
        {isReviewAvailable ? (
          <Button
            type="submit"
            form="target-form"
            disabled={uploadingFiles.length > 0}
            loading={form.formState.isSubmitting}
          >
            Save & Continue
            <ChevronRightIcon className="size-4" />
          </Button>
        ) : (
          <Tooltip>
            <TooltipTrigger asChild>
              <div>
                <Button disabled={true}>
                  Save & Continue
                  <ChevronRightIcon className="size-4" />
                </Button>
              </div>
            </TooltipTrigger>
            <TooltipContent>
              <p>All required fields must be completed before you can review your agent.</p>
            </TooltipContent>
          </Tooltip>
        )}
      </div>
    </div>
  )
}
