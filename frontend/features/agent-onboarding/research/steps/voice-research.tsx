"use client"
import { useForm, UseFormReturn } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { Form, FormLabel, FormItem, FormField, FormMessage } from "@/components/ui/form"
import { z } from "zod"
import { Separator } from "@/components/ui/separator"
import TextareaWithLimit from "@/components/ui/textarea-with-limit"
import { useResearch } from "../research-provider"
import {
  researchVoiceAndToneSchema,
  getVoiceSchemaForPlatform,
} from "@/schemas/onboarding/research-schemas"
import ArrayInput from "@/components/ui/array-input"
import PersonalitySliders from "./personality-sliders"
import { Button } from "@/components/ui/button"
import { ArrowRightIcon, ChevronLeftIcon, ChevronRightIcon } from "lucide-react"
import { Slider } from "@/components/ui/slider"
import PlatformFieldWrapper from "../../configuration/platform-field-wrapper"
import { getPlatformConfig } from "../../configuration/platform-config"
import { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider } from "@/components/ui/tooltip"

export default function VoiceResearch({
  defaultValues,
}: {
  defaultValues: z.infer<typeof researchVoiceAndToneSchema>
}) {
  const { handleInputChange, isPersonal, handleSetFormStep, platform } = useResearch()
  const config = getPlatformConfig(platform)
  const schema = getVoiceSchemaForPlatform(platform)
  const form = useForm({
    defaultValues,
    resolver: zodResolver(schema),
  })

  const onSubmit = async (data: z.infer<typeof schema>) => {
    console.log("=== Voice Form Submit Started ===")
    console.log("Platform:", platform)
    console.log("Form data received:", data)
    console.log("Form is valid:", form.formState.isValid)
    console.log("Form errors:", form.formState.errors)
    
    // Save all form data before navigating
    Object.entries(data).forEach(([key, value]) => {
      console.log(`Saving field ${key}:`, value)
      handleInputChange(value, key as any)
    })
    
    // Small delay to ensure state updates are processed
    console.log("Waiting for state updates...")
    await new Promise(resolve => setTimeout(resolve, 100))
    
    // For Twitter and Reddit, skip post length step (3) and go directly to references (4)
    // For LinkedIn, go to post length step (3)
    const nextStep = platform === "twitter" || platform === "reddit" ? 4 : 3
    console.log(`Navigating to step ${nextStep} (${nextStep === 4 ? 'References' : 'Post Length'})`)
    console.log("=== Calling handleSetFormStep ===")
    handleSetFormStep(nextStep)
    console.log("=== Navigation call completed ===")
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex flex-col gap-2">
          <h2 className="text-2xl font-medium">{config.voice.title}</h2>
          <p className="text-muted-foreground text-sm">{config.voice.description}</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => handleSetFormStep(1)}>
            <ChevronLeftIcon className="size-4" />
            Back
          </Button>
          <Button
            type="submit"
            form="target-form"
            loading={form.formState.isSubmitting}
            onClick={(e) => {
              console.log("=== Save & Continue Button Clicked ===")
              console.log("Button type:", e.currentTarget.type)
              console.log("Form ID:", e.currentTarget.form)
              console.log("Is submitting:", form.formState.isSubmitting)
              console.log("Form validation state:", form.formState.isValid)
              console.log("Current form values:", form.getValues())
              // Don't prevent default - let form submission happen
            }}
          >
            Save & Continue
            <ChevronRightIcon className="size-4" />
          </Button>
        </div>
      </div>
      <Separator className="my-4" />

      <div className="rounded-lg pb-4 lg:border lg:p-4 lg:pb-8">
        <Form {...form}>
          <form
            className="space-y-6 lg:space-y-8"
            id="target-form"
            // @ts-ignore - we can safely ignore this because we are using the form prop
            onSubmit={form.handleSubmit(onSubmit, (errors) => {
              console.error("=== Form Validation Failed ===")
              console.error("Validation errors:", errors)
              console.error("All form values:", form.getValues())
            })}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault()
              }
            }}
          >
            <FormField
              control={form.control}
              name="phrases"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="flex items-start sm:min-h-[2rem] md:min-h-[2rem]">
                    {config.voice.fields.phrases.label ||
                      `Do${isPersonal ? " you " : "es your company "} have any phrases or mottos your agent should use?`}
                  </FormLabel>
                  <ArrayInput
                    placeholder="Building AI to model humans at scale..."
                    maxItems={10}
                    maxLength={255}
                    value={field.value}
                    onValueChange={(value) => {
                      handleInputChange(value, "phrases")
                      field.onChange(value)
                    }}
                  />
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* LinkedIn-specific professional fields */}
            <PlatformFieldWrapper fieldName="communicationApproach" stepName="voice">
              <FormField
                control={form.control}
                name="communicationApproach"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      <span className="flex items-center gap-2">
                        {config.voice.fields.communicationApproach.label}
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
                                  Describe your preferred communication style and approach for
                                  professional interactions.
                                </p>
                                <p className="text-xs">
                                  Examples: "Direct and data-driven", "Collaborative and
                                  consultative", or "Inspiring and visionary".
                                </p>
                              </div>
                            </TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                      </span>
                    </FormLabel>
                    <TextareaWithLimit
                      {...field}
                      className="h-20"
                      placeholder={config.voice.fields.communicationApproach.placeholder}
                      maxLength={400}
                      onBlur={(e) => {
                        handleInputChange(e.target.value, "communicationApproach")
                      }}
                    />
                    <FormMessage />
                  </FormItem>
                )}
              />
            </PlatformFieldWrapper>

            <PlatformFieldWrapper fieldName="professionalTone" stepName="voice">
              <FormField
                control={form.control}
                name="professionalTone"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      <span className="flex items-center gap-2">
                        {config.voice.fields.professionalTone.label}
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
                                  Define the overall tone and emotional quality you want to maintain
                                  in your professional communications.
                                </p>
                                <p className="text-xs">
                                  Examples: "Authoritative but approachable", "Warm and
                                  encouraging", or "Professional yet personable".
                                </p>
                              </div>
                            </TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                      </span>
                    </FormLabel>
                    <TextareaWithLimit
                      {...field}
                      className="h-20"
                      placeholder={config.voice.fields.professionalTone.placeholder}
                      maxLength={400}
                      onBlur={(e) => {
                        handleInputChange(e.target.value, "professionalTone")
                      }}
                    />
                    <FormMessage />
                  </FormItem>
                )}
              />
            </PlatformFieldWrapper>

            <PlatformFieldWrapper fieldName="contentTypes" stepName="voice">
              <FormField
                control={form.control}
                name="contentTypes"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      <span className="flex items-center gap-2">
                        {config.voice.fields.contentTypes.label}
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
                                  Define the types of content your agent should create and share.
                                </p>
                                <p className="text-xs">
                                  Examples: "Educational tutorials", "Industry insights",
                                  "Behind-the-scenes content", or "Product updates".
                                </p>
                              </div>
                            </TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                      </span>
                    </FormLabel>
                    <TextareaWithLimit
                      {...field}
                      className="h-20"
                      placeholder={config.voice.fields.contentTypes.placeholder}
                      maxLength={400}
                      onBlur={(e) => {
                        handleInputChange(e.target.value, "contentTypes")
                      }}
                    />
                    <FormMessage />
                  </FormItem>
                )}
              />
            </PlatformFieldWrapper>

            <div className="my-4">
              <PersonalitySliders form={form} />
            </div>

            <Separator className="my-4" />

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-6">
              <PlatformFieldWrapper fieldName="typicalPostLength" stepName="voice">
                <SliderInputWithPreview
                  label={
                    config.voice.fields.typicalPostLength.label ||
                    "How long should your persona's posts be?"
                  }
                  name="typicalPostLength"
                  form={form}
                />
              </PlatformFieldWrapper>

              <PlatformFieldWrapper fieldName="typicalReplyLength" stepName="voice">
                <SliderInputWithPreview
                  label={
                    config.voice.fields.typicalReplyLength.label ||
                    "How long should your persona's replies be?"
                  }
                  name="typicalReplyLength"
                  form={form}
                />
              </PlatformFieldWrapper>
            </div>

            <FormField
              control={form.control}
              name="additionalVoiceInfo"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="flex items-start sm:min-h-[2rem] md:min-h-[2rem]">
                    <span className="flex items-center gap-2">
                      Anything else you would like to add?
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
                                Add any additional personality traits, quirks, or communication
                                preferences for your agent.
                              </p>
                              <p className="text-xs">
                                Examples: "Always mentions coffee", "Uses sports analogies", or
                                "Prefers data-driven arguments".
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
                    placeholder="Make sure to mention that I love dogs..."
                    maxLength={400}
                    onBlur={(e) => {
                      handleInputChange(e.target.value, "additionalVoiceInfo")
                    }}
                  />
                  <FormMessage />
                </FormItem>
              )}
            />
          </form>
        </Form>
      </div>
      <div className="mt-2 flex items-center justify-start sm:justify-end gap-2">
        <Button variant="outline" onClick={() => handleSetFormStep(1)}>
          <ChevronLeftIcon className="size-4" />
          Back
        </Button>
        <Button
          type="button"
          loading={form.formState.isSubmitting}
          onClick={() => {
            // For Twitter and Reddit, skip post length step (3) and go directly to references (4)
            // For LinkedIn, go to post length step (3)
            const nextStep = platform === "twitter" || platform === "reddit" ? 4 : 3
            handleSetFormStep(nextStep)
          }}
        >
          Save & Continue
          <ChevronRightIcon className="size-4" />
        </Button>
      </div>
    </div>
  )
}

// has 283 total characters
const loremArray =
  "Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat. Duis aute irure dolor in reprehenderit in voluptate".split(
    " ",
  )

const loremIpsumRunningCharacterCount = loremArray.reduce(
  (acc, curr, index) => {
    return [...acc, acc[index] + curr.length + (index === 0 ? 0 : 1)]
  },
  [0] as number[],
)

const loremIpsumUpTo = (minWords: number, maxWords: number) => {
  // For LinkedIn, we might need more text, so let's repeat lorem if needed
  const totalWordsNeeded = maxWords
  const timesToRepeat = Math.ceil(totalWordsNeeded / loremArray.length)
  const expandedLoremArray = Array.from({ length: timesToRepeat }, () => loremArray).flat()

  const minWordIndex = Math.min(minWords, expandedLoremArray.length)
  const maxWordIndex = Math.min(maxWords, expandedLoremArray.length)

  return (
    <>
      <span className="text-foreground">{expandedLoremArray.slice(0, minWordIndex).join(" ")}</span>
      {minWordIndex < maxWordIndex && (
        <>
          {" "}
          <span className="text-muted-foreground/75">
            {expandedLoremArray.slice(minWordIndex, maxWordIndex).join(" ")}
          </span>
        </>
      )}
    </>
  )
}

const SliderInputWithPreview = ({
  label,
  form,
  name,
}: {
  label: string
  form: UseFormReturn<any>
  name: string
}) => {
  const { handleInputChange, platform } = useResearch()
  const config = getPlatformConfig(platform)
  const fieldConfig = config.voice.fields[name as string]

  // Use platform-specific values or defaults
  const minValue = fieldConfig?.min ?? 8
  const maxValue = fieldConfig?.max ?? 70
  const stepValue = fieldConfig?.step ?? 2

  const getTooltipContent = (fieldName: string) => {
    if (fieldName === "typicalPostLength") {
      return {
        main: "Set the typical length range for your agent's posts in words.",
        sub: "This helps your agent create content that matches your preferred style - shorter for quick insights, longer for detailed thoughts."
      }
    } else if (fieldName === "typicalReplyLength") {
      return {
        main: "Set the typical length range for your agent's replies in words.",
        sub: "Shorter replies for quick responses, longer for thoughtful engagement. This only applies to Twitter."
      }
    }
    return { main: "", sub: "" }
  }

  const tooltipContent = getTooltipContent(name)

  return (
    <FormField
      control={form.control}
      name={name as "typicalPostLength" | "typicalReplyLength"}
      render={({ field }) => (
        <FormItem className="flex flex-col gap-4">
          <FormLabel>
            {label}
          </FormLabel>
          <Slider
            min={minValue}
            max={maxValue}
            step={stepValue}
            minStepsBetweenThumbs={1}
            twoThumbs
            value={field.value ? [field.value[0], field.value[1]] : [minValue, maxValue]}
            onValueChange={(value) => {
              field.onChange([value[0], value[1]])
            }}
            onBlur={() => {
              if (field.value) {
                handleInputChange(field.value, name as any)
              }
            }}
          />
          <FormMessage />
          <div className="flex flex-col rounded-md border p-2 pb-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-muted-foreground text-sm">
                {name === "typicalPostLength" ? "Post" : "Reply"} preview
              </p>
              <div className="flex items-center gap-4 text-sm">
                <span className="text-muted-foreground/75 flex items-center gap-1.5">
                  <div className="bg-muted-foreground/75 h-2 w-2 rounded-full" /> Maximum
                </span>
                <span className="flex items-center gap-1.5">
                  <div className="bg-foreground h-2 w-2 rounded-full" /> Minimum
                </span>
              </div>
            </div>
            <Separator className="my-2" />
            {/* for box positioning */}
            <div className="relative max-h-40 overflow-auto">
              <p className="pointer-events-none break-words whitespace-pre-wrap opacity-0 select-none">
                Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor
                incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud
                exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat. Duis aute
                irure dolor in reprehenderit in voluptate
              </p>
              <div className="absolute top-0 right-0 left-0 break-words whitespace-pre-wrap">
                {field.value
                  ? loremIpsumUpTo(field.value[0], field.value[1])
                  : loremIpsumUpTo(minValue, maxValue)}
              </div>
            </div>
          </div>
        </FormItem>
      )}
    />
  )
}
