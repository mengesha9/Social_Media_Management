import { agentBehaviorSchema } from "@/schemas/analytics/agent-settings-schema"
import React from "react"
import { useAgentAnalytics } from "../../analytics-provider"
import z from "zod"
import { useForm, UseFormReturn } from "react-hook-form"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
import {
  BotIcon,
  CheckCircleIcon,
  ChevronDownIcon,
  HeartIcon,
  MessageSquarePlusIcon,
  MessageSquareQuoteIcon,
  MessagesSquareIcon,
  RepeatIcon,
  XSquareIcon,
} from "lucide-react"
import ActionPreviews from "./action-preview"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Slider } from "@/components/ui/slider"
import { Button } from "@/components/ui/button"
import updateAgentBehavior from "@/mutations/agent/settings/updateAgentBehavior"
import { toast } from "@/utils/toast"

export const AgentBehaviorForm = () => {
  const { agentData, setAgentData } = useAgentAnalytics()
  const form = useForm<z.infer<typeof agentBehaviorSchema>>({
    defaultValues: {
      postBehavior: agentData.settings.POST_BEHAVIOR,
      maxPostsPerDay: agentData.settings.MAX_POSTS_PER_DAY,
      replyBehavior: agentData.settings.REPLY_BEHAVIOR,
      maxRepliesPerDay: agentData.settings.MAX_REPLIES_PER_DAY,
      repostBehavior: agentData.settings.REPOST_BEHAVIOR,
      maxRepostsPerDay: agentData.settings.MAX_REPOSTS_PER_DAY,
      likeBehavior: agentData.settings.LIKE_BEHAVIOR,
      maxLikesPerDay: agentData.settings.MAX_LIKES_PER_DAY,
      quoteBehavior: agentData.settings.QUOTE_BEHAVIOR,
      maxQuotesPerDay: agentData.settings.MAX_QUOTES_PER_DAY,
    },
  })

  const onSubmit = async (values: z.infer<typeof agentBehaviorSchema>) => {
    const { error } = await updateAgentBehavior(agentData.id, values)
    if (error) {
      toast({
        title: "Error",
        description: error,
        variant: "destructive",
      })
    } else {
      toast({
        title: "Success",
        description: "Behavior updated",
      })
      setAgentData((prev) => ({
        ...prev,
        settings: {
          ...prev.settings,
          POST_BEHAVIOR: values.postBehavior,
          MAX_POSTS_PER_DAY: values.maxPostsPerDay,
          REPLY_BEHAVIOR: values.replyBehavior,
          MAX_REPLIES_PER_DAY: values.maxRepliesPerDay,
          REPOST_BEHAVIOR: values.repostBehavior,
          MAX_REPOSTS_PER_DAY: values.maxRepostsPerDay,
          LIKE_BEHAVIOR: values.likeBehavior,
          MAX_LIKES_PER_DAY: values.maxLikesPerDay,
          QUOTE_BEHAVIOR: values.quoteBehavior,
          MAX_QUOTES_PER_DAY: values.maxQuotesPerDay,
        },
      }))
      form.reset(values)
    }
  }

  return (
    <Form {...form}>
      <form
        className="flex flex-col gap-4"
        onSubmit={form.handleSubmit(onSubmit)}
      >
        <div className="grid grid-cols-3 gap-12">
          <Accordion type="multiple" className="col-span-2 flex h-fit flex-col">
            <AgentSettingsItem
              form={form}
              name="postBehavior"
              sliderName="maxPostsPerDay"
              sliderLabel="posts"
              label={
                <span className="flex items-center gap-1.5 text-lg font-medium">
                  <MessageSquarePlusIcon className="size-5" />
                  Posting
                </span>
              }
            />

            <AgentSettingsItem
              form={form}
              name="replyBehavior"
              sliderName="maxRepliesPerDay"
              sliderLabel="replies"
              label={
                <span className="flex items-center gap-1.5 text-lg font-medium">
                  <MessagesSquareIcon className="size-5" />
                  Replies
                </span>
              }
            />

            <AgentSettingsItem
              form={form}
              name="repostBehavior"
              sliderName="maxRepostsPerDay"
              sliderLabel="reposts"
              label={
                <span className="flex items-center gap-1.5 text-lg font-medium">
                  <RepeatIcon className="size-5" />
                  Reposts
                </span>
              }
            />

            <AgentSettingsItem
              form={form}
              name="likeBehavior"
              sliderName="maxLikesPerDay"
              sliderLabel="likes"
              label={
                <span className="flex items-center gap-1.5 text-lg font-medium">
                  <HeartIcon className="size-5" />
                  Likes
                </span>
              }
            />
            <AgentSettingsItem
              form={form}
              name="quoteBehavior"
              sliderName="maxQuotesPerDay"
              sliderLabel="quotes"
              label={
                <span className="flex items-center gap-1.5 text-lg font-medium">
                  <MessageSquareQuoteIcon className="size-5" />
                  Quotes
                </span>
              }
            />
          </Accordion>
          <ActionPreviews form={form} />
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="submit"
            disabled={!form.formState.isDirty}
            loading={form.formState.isSubmitting}
          >
            Update behavior
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={!form.formState.isDirty || form.formState.isSubmitting}
            onClick={() => form.reset()}
          >
            Undo changes
          </Button>
        </div>
      </form>
    </Form>
  )
}

interface AgentSettingsItemProps {
  form: UseFormReturn<z.infer<typeof agentBehaviorSchema>>
  name: keyof z.infer<typeof agentBehaviorSchema>
  sliderName: keyof z.infer<typeof agentBehaviorSchema>
  label: React.ReactNode
  sliderLabel: string
}

const AgentSettingsItem = ({
  form,
  name,
  sliderName,
  label,
  sliderLabel,
}: AgentSettingsItemProps) => {
  return (
    <AccordionItem value={name}>
      <AccordionTrigger className="group hover:bg-muted cursor-pointer px-2">
        <div className="flex w-full items-center justify-between">
          {label}

          <ChevronDownIcon className="size-4 transition-transform duration-200 group-data-[state=open]:rotate-180" />
        </div>
      </AccordionTrigger>
      <AccordionContent>
        <div className="flex flex-col gap-2 px-4 py-2">
          <FormField
            control={form.control}
            name={name}
            render={({ field }) => (
              <FormItem>
                <FormControl>
                  <RadioGroup
                    onValueChange={field.onChange}
                    defaultValue={field.value as string}
                    className="grid grid-cols-3 gap-2"
                  >
                    <FormItem className="group">
                      <FormControl>
                        <RadioGroupItem value="auto" className="sr-only" />
                      </FormControl>
                      <FormLabel className="group-[:has(input:checked)]:border-primary-border group-[:has(input:checked)]:bg-primary/10 bg-background-secondary hover:bg-muted flex flex-col items-start gap-2 rounded-md border p-2.5 transition-colors duration-75 hover:cursor-pointer">
                        <span className="flex items-center gap-2 text-[15px] group-[:has(input:checked)]:font-medium">
                          <BotIcon className="size-5" />
                          Auto
                        </span>
                      </FormLabel>
                    </FormItem>
                    <FormItem className="group">
                      <FormControl>
                        <RadioGroupItem value="approval" className="sr-only" />
                      </FormControl>
                      <FormLabel className="group-[:has(input:checked)]:border-primary-border group-[:has(input:checked)]:bg-primary/10 bg-background-secondary hover:bg-muted flex flex-col items-start gap-2 rounded-md border p-2.5 transition-colors duration-75 hover:cursor-pointer">
                        <span className="flex items-center gap-2 text-[15px] group-[:has(input:checked)]:font-medium">
                          <CheckCircleIcon className="size-5" />
                          Require Approval
                        </span>
                      </FormLabel>
                    </FormItem>
                    <FormItem className="group">
                      <FormControl>
                        <RadioGroupItem value="disabled" className="sr-only" />
                      </FormControl>
                      <FormLabel className="group-[:has(input:checked)]:border-primary-border group-[:has(input:checked)]:bg-primary/10 bg-background-secondary hover:bg-muted flex flex-col items-start gap-2 rounded-md border p-2.5 transition-colors duration-75 hover:cursor-pointer">
                        <span className="flex items-center gap-2 text-[15px] group-[:has(input:checked)]:font-medium">
                          <XSquareIcon className="size-5" />
                          Disabled
                        </span>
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
              <FormItem className="mt-2">
                <FormLabel>Max {sliderLabel} per day</FormLabel>
                <FormControl>
                  <Slider
                    min={1}
                    max={48}
                    step={1}
                    displayBoundaries
                    previewValues
                    value={[field.value as number]}
                    onValueChange={(value) => field.onChange(value[0])}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
      </AccordionContent>
    </AccordionItem>
  )
}
