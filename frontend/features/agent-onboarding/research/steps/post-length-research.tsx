"use client"
import { useForm, UseFormReturn } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { Form, FormLabel, FormItem, FormField, FormMessage } from "@/components/ui/form"
import { z } from "zod"
import { Separator } from "@/components/ui/separator"
import { useResearch } from "../research-provider"
import { Button } from "@/components/ui/button"
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react"
import { Slider } from "@/components/ui/slider"
import { getPlatformConfig } from "../../configuration/platform-config"

const postLengthSchema = z.object({
  typicalPostLength: z
    .array(z.number().min(50).max(600))
    .length(2, "Must provide a min and max post length")
    .refine(([min, max]) => min < max, "Minimum post length must be less than maximum"),
})

export default function PostLengthResearch({
  defaultValues,
}: {
  defaultValues: z.infer<typeof postLengthSchema>
}) {
  const { handleInputChange, handleSetFormStep, platform } = useResearch()
  const config = getPlatformConfig(platform)

  const form = useForm({
    defaultValues,
    resolver: zodResolver(postLengthSchema),
  })

  const onSubmit = async (data: z.infer<typeof postLengthSchema>) => {
    handleSetFormStep(4) // Go to references step
  }

  return (
    <div className="flex flex-col gap-2 px-2 sm:px-0">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between sm:gap-2">
        <div className="flex flex-col gap-2">
          <h2 className="text-xl leading-tight font-medium sm:text-2xl">Post Length</h2>
          <p className="text-muted-foreground text-sm leading-relaxed">
            Configure the typical length of your LinkedIn posts. LinkedIn allows up to 3,000
            characters.
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-stretch gap-2 sm:flex-row sm:items-center">
          <Button
            variant="outline"
            onClick={() => handleSetFormStep(2)}
            className="min-h-[44px] w-full sm:min-h-0 sm:w-auto"
          >
            <ChevronLeftIcon className="size-4" />
            <span className="sm:inline">Back</span>
          </Button>
          <Button
            type="submit"
            form="post-length-form"
            loading={form.formState.isSubmitting}
            className="min-h-[44px] w-full sm:min-h-0 sm:w-auto"
          >
            <span className="sm:inline">Save & Continue</span>
            <ChevronRightIcon className="size-4" />
          </Button>
        </div>
      </div>
      <Separator className="my-4" />

      <div className="rounded-lg lg:border lg:p-4 lg:pb-8">
        <Form {...form}>
          <form
            className="space-y-6 lg:space-y-8"
            id="post-length-form"
            onSubmit={form.handleSubmit(onSubmit)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault()
              }
            }}
          >
            <div className="space-y-6 lg:space-y-8">
              <SliderInputWithPreview
                label="How long should your Persona's posts be?"
                name="typicalPostLength"
                form={form}
                platform={platform}
              />
            </div>
          </form>
        </Form>
      </div>
    </div>
  )
}

// Enhanced lorem ipsum for LinkedIn with professional terms
const linkedinLoremArray = [
  "Transformative",
  "leadership",
  "drives",
  "organizational",
  "excellence",
  "through",
  "strategic",
  "innovation",
  "and",
  "collaborative",
  "partnerships",
  "that",
  "deliver",
  "measurable",
  "business",
  "impact",
  "across",
  "diverse",
  "industry",
  "verticals",
  "enabling",
  "sustainable",
  "growth",
  "and",
  "competitive",
  "advantage",

  "Digital",
  "transformation",
  "continues",
  "reshaping",
  "how",
  "enterprises",
  "approach",
  "customer",
  "engagement",
  "operational",
  "efficiency",
  "and",
  "competitive",
  "differentiation",
  "in",
  "today's",
  "rapidly",
  "evolving",
  "marketplace",
  "demanding",
  "agile",
  "responses",
  "to",
  "emerging",
  "opportunities",

  "Continuous",
  "learning",
  "mentorship",
  "and",
  "cross-functional",
  "collaboration",
  "remain",
  "fundamental",
  "pillars",
  "for",
  "sustained",
  "professional",
  "growth",
  "career",
  "advancement",
  "and",
  "meaningful",
  "contribution",
  "to",
  "organizational",
  "objectives",
  "while",
  "fostering",
  "innovation",
  "culture",

  "Data-driven",
  "decision",
  "making",
  "empowers",
  "organizations",
  "to",
  "identify",
  "emerging",
  "opportunities",
  "optimize",
  "resource",
  "allocation",
  "accelerate",
  "time-to-market",
  "for",
  "innovative",
  "solutions",
  "and",
  "build",
  "resilient",
  "business",
  "models",
  "that",
  "adapt",
  "to",
  "market",
  "dynamics",

  "Artificial",
  "intelligence",
  "machine",
  "learning",
  "blockchain",
  "cloud",
  "computing",
  "and",
  "automation",
  "technologies",
  "are",
  "revolutionizing",
  "traditional",
  "business",
  "models",
  "creating",
  "unprecedented",
  "value",
  "propositions",
  "and",
  "transforming",
  "entire",
  "industry",
  "ecosystems",

  "Authentic",
  "leadership",
  "emotional",
  "intelligence",
  "adaptive",
  "communication",
  "styles",
  "and",
  "inclusive",
  "management",
  "practices",
  "foster",
  "environments",
  "where",
  "diverse",
  "teams",
  "thrive",
  "achieve",
  "ambitious",
  "objectives",
  "and",
  "drive",
  "meaningful",
  "organizational",
  "change",

  "Understanding",
  "customer",
  "behavior",
  "market",
  "trends",
  "competitive",
  "landscapes",
  "and",
  "stakeholder",
  "expectations",
  "enables",
  "organizations",
  "to",
  "develop",
  "targeted",
  "strategies",
  "that",
  "resonate",
  "with",
  "audiences",
  "and",
  "deliver",
  "superior",
  "value",
  "propositions",

  "Process",
  "optimization",
  "quality",
  "assurance",
  "performance",
  "metrics",
  "and",
  "continuous",
  "improvement",
  "initiatives",
  "drive",
  "operational",
  "excellence",
  "while",
  "maintaining",
  "focus",
  "on",
  "sustainable",
  "growth",
  "profitability",
  "and",
  "stakeholder",
  "satisfaction",

  "Professional",
  "networking",
  "thought",
  "leadership",
  "industry",
  "engagement",
  "and",
  "knowledge",
  "sharing",
  "create",
  "pathways",
  "for",
  "career",
  "advancement",
  "meaningful",
  "contributions",
  "and",
  "positive",
  "impact",
  "on",
  "organizational",
  "and",
  "industry",
  "success",

  "Creative",
  "problem",
  "solving",
  "design",
  "thinking",
  "innovative",
  "approaches",
  "and",
  "entrepreneurial",
  "mindset",
  "distinguish",
  "high-performing",
  "professionals",
  "who",
  "drive",
  "breakthrough",
  "solutions",
  "and",
  "competitive",
  "advantages",
  "in",
  "dynamic",
  "markets",
]

const loremIpsumUpTo = (minWords: number, maxWords: number, lineBreakInterval: number = 50) => {
  // Convert words to approximate characters for LinkedIn (5 chars per word)
  const charsPerWord = 5
  const minChars = minWords * charsPerWord
  const maxChars = Math.min(maxWords * charsPerWord, 3000)

  // Generate continuous text
  const targetChars = Math.max(maxChars, 3000)
  const timesToRepeat = Math.ceil(targetChars / linkedinLoremArray.join(" ").length)
  const expandedTextArray = Array.from({ length: timesToRepeat }, () => linkedinLoremArray).flat()

  const fullText = expandedTextArray.join(" ")

  // Generate text sections
  const minText = fullText.slice(0, Math.min(minChars, 3000))
  const maxText = fullText.slice(Math.min(minChars, 3000), Math.min(maxChars, 3000))

  // Add line breaks every lineBreakInterval words
  const addLineBreaks = (text: string) => {
    const words = text.split(" ")
    const result = []
    for (let i = 0; i < words.length; i += lineBreakInterval) {
      result.push(words.slice(i, i + lineBreakInterval).join(" "))
    }
    return result.join("\n\n")
  }

  const minTextWithBreaks = minText ? addLineBreaks(minText) : ""
  const maxTextWithBreaks = maxText ? addLineBreaks(maxText) : ""

  return (
    <>
      {minTextWithBreaks && (
        <span className="text-foreground font-medium">{minTextWithBreaks}</span>
      )}
      {maxTextWithBreaks && (
        <>
          {minTextWithBreaks ? "\n\n" : ""}
          <span className="text-muted-foreground">{maxTextWithBreaks}</span>
        </>
      )}
    </>
  )
}

const SliderInputWithPreview = ({
  label,
  form,
  name,
  platform,
}: {
  label: string
  form: UseFormReturn<any>
  name: "typicalPostLength"
  platform: "twitter" | "linkedin"
}) => {
  const { handleInputChange } = useResearch()

  // LinkedIn-specific values
  const minValue = 50
  const maxValue = 600
  const stepValue = 10

  // Fixed setMinMax function
  const setMinMax = (min: number, max: number) => {
    const newValue = [min, max]
    form.setValue(name, newValue)
    handleInputChange(newValue, "typicalPostLength")
    form.trigger(name)
  }

  const setToMinimum = () => {
    setMinMax(50, 150)
  }

  const setToMaximum = () => {
    setMinMax(450, 600)
  }

  return (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => {
        const currentValue =
          Array.isArray(field.value) && field.value.length === 2 ? field.value : [150, 400]

        return (
          <FormItem className="flex flex-col gap-3 sm:gap-4">
            <FormLabel className="text-base sm:text-lg">{label}</FormLabel>
            <div className="text-muted-foreground text-xs sm:text-sm">
              {minValue}-{maxValue} words (~{minValue * 5}-3000 characters max)
            </div>

            {/* Quick preset buttons for LinkedIn */}
            <div className="flex flex-col gap-2 text-xs sm:flex-row sm:text-sm">
              <button
                type="button"
                onClick={() => setMinMax(50, 150)}
                className="bg-muted text-muted-foreground hover:bg-muted/80 active:bg-muted/90 flex min-h-[44px] touch-manipulation items-center justify-center rounded-md px-4 py-3 transition-colors sm:min-h-0 sm:px-3 sm:py-2"
              >
                Short (50-150)
              </button>
              <button
                type="button"
                onClick={() => setMinMax(150, 400)}
                className="bg-muted text-muted-foreground hover:bg-muted/80 active:bg-muted/90 flex min-h-[44px] touch-manipulation items-center justify-center rounded-md px-4 py-3 transition-colors sm:min-h-0 sm:px-3 sm:py-2"
              >
                Medium (150-400)
              </button>
              <button
                type="button"
                onClick={() => setMinMax(400, 600)}
                className="bg-muted text-muted-foreground hover:bg-muted/80 active:bg-muted/90 flex min-h-[44px] touch-manipulation items-center justify-center rounded-md px-4 py-3 transition-colors sm:min-h-0 sm:px-3 sm:py-2"
              >
                Long (400-600)
              </button>
            </div>

            {/* Slider */}
            <div className="px-1 py-3 sm:px-2 sm:py-2">
              <Slider
                min={minValue}
                max={maxValue}
                step={stepValue}
                twoThumbs
                value={currentValue}
                onValueChange={(value) => {
                  if (Array.isArray(value) && value.length === 2) {
                    const [min, max] = value
                    // Ensure min < max with at least 10 word gap
                    if (min < max && max - min >= 10) {
                      field.onChange([min, max])
                      handleInputChange([min, max], "typicalPostLength")
                    }
                  }
                }}
                minStepsBetweenThumbs={10}
                // className="touch-manipulation [&_[role=slider]]:h-5 [&_[role=slider]]:w-5 sm:[&_[role=slider]]:h-4 sm:[&_[role=slider]]:w-4"
              />
            </div>
            <FormMessage />

            {/* Preview section */}
            <div className="flex flex-col rounded-md border p-3 sm:p-4">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                <p className="text-muted-foreground text-sm font-medium">Post preview</p>
                <div className="flex items-center gap-2 text-xs sm:gap-4 sm:text-sm">
                  <button
                    type="button"
                    onClick={setToMinimum}
                    className="text-muted-foreground/75 hover:text-muted-foreground flex cursor-pointer touch-manipulation items-center gap-1.5 rounded px-1 py-2 transition-colors sm:px-0 sm:py-1"
                  >
                    <div className="bg-foreground h-2 w-2 rounded-full" />
                    <span className="hidden sm:inline">Minimum</span>
                    <span className="sm:hidden">Min</span>
                  </button>
                  <button
                    type="button"
                    onClick={setToMaximum}
                    className="text-muted-foreground/75 hover:text-muted-foreground flex cursor-pointer touch-manipulation items-center gap-1.5 rounded px-1 py-2 transition-colors sm:px-0 sm:py-1"
                  >
                    <div className="bg-muted-foreground/75 h-2 w-2 rounded-full" />
                    <span className="hidden sm:inline">Maximum</span>
                    <span className="sm:hidden">Max</span>
                  </button>
                </div>
              </div>
              <Separator className="my-2 sm:my-3" />

              {/* Enhanced preview */}
              <div className="relative">
                <div className="text-xs leading-relaxed break-words whitespace-pre-wrap sm:text-sm">
                  {loremIpsumUpTo(currentValue[0], currentValue[1])}
                </div>
              </div>

              {/* Count indicator */}
              <div className="text-muted-foreground mt-2 flex items-center justify-between text-xs sm:mt-3">
                <span>
                  Showing {Math.min(currentValue[0] * 5, 3000)} -{" "}
                  {Math.min(currentValue[1] * 5, 3000)} characters
                </span>
                <span className="text-xs opacity-75">Max 3000 characters</span>
              </div>
            </div>
          </FormItem>
        )
      }}
    />
  )
}
