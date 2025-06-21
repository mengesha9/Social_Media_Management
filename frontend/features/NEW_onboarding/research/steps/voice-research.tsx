"use client"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import {
  Form,
  FormLabel,
  FormItem,
  FormField,
  FormMessage,
} from "@/components/ui/form"
import { z } from "zod"
import { Separator } from "@/components/ui/separator"
import TextareaWithLimit from "@/components/ui/textarea-with-limit"
import { useResearch } from "../research-provider"
import { researchVoiceAndToneSchema } from "@/schemas/onboarding/research-schemas"
import ArrayInput from "@/components/ui/array-input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import PersonalitySliders from "./personality-sliders"
import { Button } from "@/components/ui/button"
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react"

export default function VoiceResearch({
  defaultValues,
}: {
  defaultValues: Omit<
    z.infer<typeof researchVoiceAndToneSchema>,
    "typicalPostLength"
  > & { typicalPostLength: "short" | "medium" | "long" | "no-preference" | "" }
}) {
  const { handleInputChange, isPersonal, handleSetFormStep } = useResearch()
  const form = useForm({
    defaultValues,
    resolver: zodResolver(researchVoiceAndToneSchema),
  })

  const onSubmit = async (data: z.infer<typeof researchVoiceAndToneSchema>) => {
    handleSetFormStep(3)
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-col gap-2">
          <h2 className="text-2xl font-medium">Voice & Personality</h2>
          <p className="text-muted-foreground text-sm">
            Please provide some voice and personality for your research.
          </p>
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
          >
            Save & Continue
            <ChevronRightIcon className="size-4" />
          </Button>
        </div>
      </div>
      <Separator className="my-4" />

      <div className="rounded-lg lg:border lg:p-4 lg:pb-8">
        <Form {...form}>
          <form
            className="space-y-4 lg:space-y-6"
            id="target-form"
            // @ts-ignore - we can safely ignore this because we are using the form prop
            onSubmit={form.handleSubmit(onSubmit)}
          >
            <FormField
              control={form.control}
              name="phrases"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    Do{isPersonal ? " you " : "es your company "} have any
                    phrases or mottos your agent should use?
                  </FormLabel>
                  <ArrayInput
                    placeholder="We will LITERALLY clone you..."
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

            <PersonalitySliders form={form} />

            <FormField
              control={form.control}
              name="typicalPostLength"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    How long should your agent's typical posts be?
                  </FormLabel>
                  <Select
                    {...field}
                    onValueChange={(value) => {
                      handleInputChange(value, "typicalPostLength")
                      field.onChange(value)
                    }}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Select a length" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="short">Short</SelectItem>
                      <SelectItem value="medium">Medium</SelectItem>
                      <SelectItem value="long">Long</SelectItem>
                      <SelectItem value="no-preference">
                        No preference
                      </SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="additionalVoiceInfo"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Anything else you would like to add?</FormLabel>
                  <TextareaWithLimit
                    {...field}
                    className="h-24"
                    placeholder="Make sure to mention that you love dogs..."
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
    </div>
  )
}
