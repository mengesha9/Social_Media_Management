"use client"
import { zodResolver } from "@hookform/resolvers/zod"
import {
  Form,
  FormLabel,
  FormItem,
  FormField,
  FormControl,
  FormMessage,
} from "@/components/ui/form"
import { z } from "zod"
import { Button } from "@/components/ui/button"
import { useForm, UseFormReturn } from "react-hook-form"
import { configBehaviorSchema } from "@/schemas/onboarding/config-schemas"
import { useConfig } from "./config-provider"
import {
  CheckCircleIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ClockIcon,
  HeartIcon,
  MessageSquarePlusIcon,
  MessageSquareQuoteIcon,
  MessagesSquareIcon,
  RepeatIcon,
  SettingsIcon,
  XSquareIcon,
} from "lucide-react"
import { Separator } from "@/components/ui/separator"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Slider } from "@/components/ui/slider"

const getFrequencyEstimate = (value: number) => {
  // Calculate timeMax based on frequency per week
  // 126 posts per week = ~1 hour between posts
  // 7 posts per week = ~24 hours between posts
  const timeMaxMinutes = (7 * 24 * 60) / value

  // Determine unit and convert if needed
  if (timeMaxMinutes <= 90) {
    const timeMax = Math.round(timeMaxMinutes)
    const timeMin = Math.round(timeMax * 0.8) // 20% less
    return (
      <div className="flex items-end justify-between gap-2">
        <span className="text-xl font-medium">
          {timeMax}-{timeMin}
        </span>
        <span className="text-muted-foreground mb-0.5 text-sm">mins</span>
      </div>
    )
  } else {
    const timeMaxHours = timeMaxMinutes / 60
    if (timeMaxHours <= 24) {
      const timeMax = Math.round(timeMaxHours * 10) / 10 // Round to 1 decimal
      const timeMin = Math.round(timeMax * 0.8 * 10) / 10 // 20% less, rounded to 1 decimal
      return (
        <div className="flex items-end justify-between gap-2">
          <span className="text-xl font-medium">
            {timeMax}-{timeMin}
          </span>
          <span className="text-muted-foreground mb-0.5 text-sm">hrs</span>
        </div>
      )
    } else {
      const timeMaxDays = timeMaxHours / 24
      const timeMax = Math.round(timeMaxDays * 10) / 10
      const timeMin = Math.round(timeMax * 0.8 * 10) / 10
      return (
        <div className="flex items-end justify-between gap-2">
          <span className="text-xl font-medium">
            {timeMax}-{timeMin}
          </span>
          <span className="text-muted-foreground mb-0.5 text-sm">days</span>
        </div>
      )
    }
  }
}

export default function ConfigBehavior({
  defaultValues,
}: {
  defaultValues: z.infer<typeof configBehaviorSchema>
}) {
  const { handleSetFormStep } = useConfig()

  const form = useForm({
    defaultValues,
    resolver: zodResolver(configBehaviorSchema),
  })

  const onSubmit = async (data: z.infer<typeof configBehaviorSchema>) => {
    handleSetFormStep(2)
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-col gap-2">
          <h2 className="text-2xl font-medium">Behavior</h2>
          <p className="text-muted-foreground text-sm">
            Configure the behavior limits of your Persona.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => handleSetFormStep(0)}>
            <ChevronLeftIcon className="size-4" />
            Back
          </Button>
          <Button type="submit" form="target-form" loading={form.formState.isSubmitting}>
            Save & Continue
            <ChevronRightIcon className="size-4" />
          </Button>
        </div>
      </div>

      <Separator className="my-4" />
      <Form {...form}>
        <form
          className="grid grid-cols-1 gap-4 xl:grid-cols-2 xl:gap-6"
          id="target-form"
          // @ts-ignore - we can safely ignore this because we are using the form prop
          onSubmit={form.handleSubmit(onSubmit)}
        >
          <ActionBehaviorItem
            form={form}
            name="postBehavior"
            sliderName="postFrequency"
            wordForDesc="post"
            icon={<MessageSquarePlusIcon className="size-6" />}
          />
          <ActionBehaviorItem
            form={form}
            name="likeBehavior"
            sliderName="likeFrequency"
            wordForDesc="like"
            icon={<HeartIcon className="size-6" />}
          />
          <ActionBehaviorItem
            form={form}
            name="replyBehavior"
            sliderName="replyFrequency"
            wordForDesc="reply"
            icon={<MessagesSquareIcon className="size-6" />}
          />
          <ActionBehaviorItem
            form={form}
            name="quoteBehavior"
            sliderName="quoteFrequency"
            wordForDesc="quote"
            icon={<MessageSquareQuoteIcon className="size-6" />}
          />
          <ActionBehaviorItem
            form={form}
            name="repostBehavior"
            sliderName="repostFrequency"
            wordForDesc="repost"
            icon={<RepeatIcon className="size-6" />}
          />
        </form>
      </Form>
    </div>
  )
}

interface ActionBehaviorItemProps {
  form: UseFormReturn<z.infer<typeof configBehaviorSchema>>
  name: keyof z.infer<typeof configBehaviorSchema>
  sliderName: keyof z.infer<typeof configBehaviorSchema>
  icon: React.ReactNode
  wordForDesc: string
}

const ActionBehaviorItem = ({
  form,
  name,
  sliderName,
  wordForDesc,
  icon,
}: ActionBehaviorItemProps) => {
  const { handleInputChange } = useConfig()
  return (
    <div className="bg-background-secondary flex flex-col gap-2 rounded-md border p-4">
      <h2 className="flex items-center gap-2 text-lg font-medium">
        {icon}
        {`${wordForDesc.charAt(0).toUpperCase()}${wordForDesc.slice(1)}s`}
      </h2>
      <FormField
        control={form.control}
        name={name}
        render={({ field }) => (
          <FormItem className="space-y-2">
            <FormControl>
              <RadioGroup
                onValueChange={(value) => {
                  field.onChange(value)
                  handleInputChange(value, name)
                }}
                defaultValue={field.value as string}
                className="grid gap-2 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-2 2xl:grid-cols-3"
              >
                <FormItem className="group">
                  <FormControl>
                    <RadioGroupItem value="auto" className="sr-only" />
                  </FormControl>
                  <FormLabel className="group-[:has(input:checked)]:border-primary-border group-[:has(input:checked)]:bg-primary/10 hover:bg-muted flex flex-col items-start gap-2 rounded-md border p-2.5 transition-colors duration-75 hover:cursor-pointer">
                    <span className="flex items-center gap-2 text-[15px] group-[:has(input:checked)]:font-medium">
                      <SettingsIcon className="size-5" />
                      Auto
                    </span>
                    <p className="text-muted-foreground text-sm">
                      Automatically {wordForDesc} hands-free.
                    </p>
                  </FormLabel>
                </FormItem>
                <FormItem className="group">
                  <FormControl>
                    <RadioGroupItem value="approval" className="sr-only" />
                  </FormControl>
                  <FormLabel className="group-[:has(input:checked)]:border-primary-border group-[:has(input:checked)]:bg-primary/10 hover:bg-muted flex flex-col items-start gap-2 rounded-md border p-2.5 transition-colors duration-75 hover:cursor-pointer">
                    <span className="flex items-center gap-2 text-[15px] group-[:has(input:checked)]:font-medium">
                      <CheckCircleIcon className="size-5" />
                      Require Approval
                    </span>
                    <p className="text-muted-foreground text-sm">
                      {`${wordForDesc.charAt(0).toUpperCase()}${wordForDesc.slice(1)}s must be reviewed and approved by you.`}
                    </p>
                  </FormLabel>
                </FormItem>
                <FormItem className="group col-span-2 lg:col-span-1 xl:col-span-2">
                  <FormControl>
                    <RadioGroupItem value="disabled" className="sr-only" />
                  </FormControl>
                  <FormLabel className="group-[:has(input:checked)]:border-primary-border group-[:has(input:checked)]:bg-primary/10 hover:bg-muted flex flex-col items-start gap-2 rounded-md border p-2.5 transition-colors duration-75 hover:cursor-pointer">
                    <span className="flex items-center gap-2 text-[15px] group-[:has(input:checked)]:font-medium">
                      <XSquareIcon className="size-5" />
                      Disabled
                    </span>
                    <p className="text-muted-foreground text-sm">
                      Your persona will not make any {wordForDesc}s.
                    </p>
                  </FormLabel>
                </FormItem>
              </RadioGroup>
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={form.control}
        name={sliderName}
        render={({ field }) => (
          <FormItem className="flex items-center gap-2">
            <div className="flex flex-grow flex-col gap-4">
              <FormLabel>
                {`${wordForDesc.charAt(0).toUpperCase()}${wordForDesc.slice(1)}ing frequency`}
              </FormLabel>
              <Slider
                min={1}
                max={126}
                step={1}
                onBlur={() => {
                  handleInputChange(
                    field.value as number,
                    sliderName as keyof z.infer<typeof configBehaviorSchema>,
                  )
                }}
                value={[field.value as number]}
                onValueChange={(value) => field.onChange(value[0])}
              />
              <FormMessage />
            </div>
            <div className="bg-background flex min-w-32 flex-col gap-2 rounded-md border p-2">
              <div className="flex flex-col gap-2">
                <span className="text-muted-foreground flex items-center gap-1 text-sm">
                  <ClockIcon className="size-3.5" />{" "}
                  {`${wordForDesc.charAt(0).toUpperCase()}${wordForDesc.slice(1)} every`}
                </span>
                {getFrequencyEstimate(field.value as number)}
              </div>
            </div>
          </FormItem>
        )}
      />
    </div>
  )
}
