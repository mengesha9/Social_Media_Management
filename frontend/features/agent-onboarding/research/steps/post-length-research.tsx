"use client"
import { Button } from "@/components/ui/button"
import { Form, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Separator } from "@/components/ui/separator"
import { Slider } from "@/components/ui/slider"
import { zodResolver } from "@hookform/resolvers/zod"
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react"
import { useForm, UseFormReturn } from "react-hook-form"
import { z } from "zod"
import { getPlatformConfig } from "../../configuration/platform-config"
import { useResearch } from "../research-provider"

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
    resolver: zodResolver(postLengthSchema as any),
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
      <div className="mt-2 flex items-center justify-start gap-2 sm:justify-end">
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
  )
}

// Standard lorem ipsum text
const loremIpsumArray = [
  "Lorem",
  "ipsum",
  "dolor",
  "sit",
  "amet",
  "consectetur",
  "adipiscing",
  "elit",
  "sed",
  "do",
  "eiusmod",
  "tempor",
  "incididunt",
  "ut",
  "labore",
  "et",
  "dolore",
  "magna",
  "aliqua",
  "Ut",
  "enim",
  "ad",
  "minim",
  "veniam",
  "quis",
  "nostrud",
  "exercitation",
  "ullamco",
  "laboris",
  "nisi",
  "ut",
  "aliquip",
  "ex",
  "ea",
  "commodo",
  "consequat",
  "Duis",
  "aute",
  "irure",
  "dolor",
  "in",
  "reprehenderit",
  "in",
  "voluptate",
  "velit",
  "esse",
  "cillum",
  "dolore",
  "eu",
  "fugiat",
  "nulla",
  "pariatur",
  "Excepteur",
  "sint",
  "occaecat",
  "cupidatat",
  "non",
  "proident",
  "sunt",
  "in",
  "culpa",
  "qui",
  "officia",
  "deserunt",
  "mollit",
  "anim",
  "id",
  "est",
  "laborum",
  "Sed",
  "ut",
  "perspiciatis",
  "unde",
  "omnis",
  "iste",
  "natus",
  "error",
  "sit",
  "voluptatem",
  "accusantium",
  "doloremque",
  "laudantium",
  "totam",
  "rem",
  "aperiam",
  "eaque",
  "ipsa",
  "quae",
  "ab",
  "illo",
  "inventore",
  "veritatis",
  "et",
  "quasi",
  "architecto",
  "beatae",
  "vitae",
  "dicta",
  "sunt",
  "explicabo",
  "Nemo",
  "enim",
  "ipsam",
  "voluptatem",
  "quia",
  "voluptas",
  "sit",
  "aspernatur",
  "aut",
  "odit",
  "aut",
  "fugit",
]

const loremIpsumUpTo = (minWords: number, maxWords: number, lineBreakInterval: number = 50) => {
  // Convert words to approximate characters for LinkedIn (5 chars per word)
  const charsPerWord = 5
  const minChars = minWords * charsPerWord
  const maxChars = Math.min(maxWords * charsPerWord, 3000)

  // Generate continuous text
  const targetChars = Math.max(maxChars, 3000)
  const timesToRepeat = Math.ceil(targetChars / loremIpsumArray.join(" ").length)
  const expandedTextArray = Array.from({ length: timesToRepeat }, () => loremIpsumArray).flat()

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
  platform: "twitter" | "linkedin" | "reddit"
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
              <Button
                type="button"
                variant="secondary"
                onClick={() => setMinMax(50, 150)}
                className="hover:bg-muted/60 min-h-[44px] w-full sm:min-h-0 sm:w-auto"
              >
                Short (50-150)
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => setMinMax(150, 400)}
                className="hover:bg-muted/60 min-h-[44px] w-full sm:min-h-0 sm:w-auto"
              >
                Medium (150-400)
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => setMinMax(400, 600)}
                className="hover:bg-muted/60 min-h-[44px] w-full sm:min-h-0 sm:w-auto"
              >
                Long (400-600)
              </Button>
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
