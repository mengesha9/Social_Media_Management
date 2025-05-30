"use client"

import { Button } from "@/components/ui/button"
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
} from "@/components/ui/form"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import { useAgentStatus } from "@/context/agent-status/agent-status-provider"
import { useAgentAnalytics } from "@/context/analytics-provider"
import { toast } from "@/utils/toast"
import { agentSettingsSchema } from "@/schemas/analytics/agent-behavior-schema"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm, UseFormReturn } from "react-hook-form"
import { z } from "zod"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  ArrowPathIcon,
  ChatBubbleBottomCenterTextIcon,
  HeartIcon,
} from "@heroicons/react/24/outline"
import { PlusCircleIcon, QuoteIcon } from "lucide-react"
import { updateAgentBehaviorLimits } from "@/mutations/agent/updateAgentBehaviorLimits"

const selectOptions = [
  {
    label: "Automatic",
    value: "auto",
  },
  {
    label: "Require approval",
    value: "approval",
  },
  {
    label: "Disabled",
    value: "disabled",
  },
]
export default function AgentSettings() {
  const { agentStatus } = useAgentStatus()
  const { agentData } = useAgentAnalytics()

  const form = useForm<z.infer<typeof agentSettingsSchema>>({
    // resolver: zodResolver(agentSettingsSchema),
    defaultValues: {
      likeBehavior: agentData.settings.LIKE_BEHAVIOR,
      postBehavior: agentData.settings.POST_BEHAVIOR,
      repostBehavior: agentData.settings.REPOST_BEHAVIOR,
      replyBehavior: agentData.settings.REPLY_BEHAVIOR,
      quoteBehavior: agentData.settings.QUOTE_BEHAVIOR,
      maxLikeFrequency: agentData.settings.MAX_LIKES_PER_DAY,
      maxPostFrequency: agentData.settings.MAX_POSTS_PER_DAY,
      maxRepostFrequency: agentData.settings.MAX_REPOSTS_PER_DAY,
      maxReplyFrequency: agentData.settings.MAX_REPLIES_PER_DAY,
      maxQuoteFrequency: agentData.settings.MAX_QUOTES_PER_DAY,
    },
  })

  const onSubmit = async (values: z.infer<typeof agentSettingsSchema>) => {
    const { error } = await updateAgentBehaviorLimits(agentData.id, values)
    if (error) {
      console.error(error)
      toast({
        title: "Error updating agent settings",
        description: "Please try again later.",
      })
    } else {
      if (agentStatus.find((agent) => agent === agentData.id)) {
        toast({
          title: "Agent settings updated",
          description: "Restart the agent to apply changes.",
        })
      } else {
        toast({
          title: "Agent settings updated",
        })
      }
      form.reset(values)
    }
  }

  return (
    <div className="flex flex-col gap-8 px-3">
      <div className="flex justify-between gap-4">
        <div className="flex w-1/2 flex-col">
          <h2 className="text-md font-medium">Agent Settings</h2>
        </div>
      </div>

      <Form {...form}>
        <form
          onSubmit={form.handleSubmit(onSubmit)}
          className="flex w-full flex-col gap-8 pb-6"
          id="agent-settings-form"
        >
          <div className="grid grid-cols-2 gap-8">
            <div className="flex flex-col gap-4 rounded-xl border px-6 py-4">
              <div className="flex w-fit flex-col gap-4">
                <FormField
                  control={form.control}
                  name="postBehavior"
                  render={({ field }) => (
                    <FormItem className="flex justify-between gap-8">
                      <FormLabel className="flex items-center gap-2">
                        <PlusCircleIcon className="h-4 w-4" />
                        Post Behavior
                      </FormLabel>

                      <Select
                        onValueChange={field.onChange}
                        defaultValue={field.value}
                      >
                        <FormControl>
                          <SelectTrigger className="min-w-50">
                            <SelectValue placeholder="Select a behavior" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {selectOptions.map((option) => (
                            <SelectItem
                              key={`post_${option.value}`}
                              value={option.value}
                            >
                              {option.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="likeBehavior"
                  render={({ field }) => (
                    <FormItem className="flex justify-between gap-8">
                      <FormLabel className="flex items-center gap-2">
                        <HeartIcon className="h-4 w-4" />
                        Like Behavior
                      </FormLabel>

                      <Select
                        onValueChange={field.onChange}
                        defaultValue={field.value}
                      >
                        <FormControl>
                          <SelectTrigger className="min-w-50">
                            <SelectValue placeholder="Select a behavior" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {selectOptions.map((option) => (
                            <SelectItem
                              key={`like_${option.value}`}
                              value={option.value}
                            >
                              {option.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="repostBehavior"
                  render={({ field }) => (
                    <FormItem className="flex justify-between gap-8">
                      <FormLabel className="flex items-center gap-2">
                        <ArrowPathIcon className="h-4 w-4" />
                        Repost Behavior
                      </FormLabel>

                      <Select
                        onValueChange={field.onChange}
                        defaultValue={field.value}
                      >
                        <FormControl>
                          <SelectTrigger className="min-w-50">
                            <SelectValue placeholder="Select a behavior" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {selectOptions.map((option) => (
                            <SelectItem
                              key={`repost_${option.value}`}
                              value={option.value}
                            >
                              {option.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="replyBehavior"
                  render={({ field }) => (
                    <FormItem className="flex justify-between gap-8">
                      <FormLabel className="flex items-center gap-2">
                        <ChatBubbleBottomCenterTextIcon className="h-4 w-4" />
                        Reply Behavior
                      </FormLabel>

                      <Select
                        onValueChange={field.onChange}
                        defaultValue={field.value}
                      >
                        <FormControl>
                          <SelectTrigger className="min-w-50">
                            <SelectValue placeholder="Select a behavior" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {selectOptions.map((option) => (
                            <SelectItem
                              key={`reply_${option.value}`}
                              value={option.value}
                            >
                              {option.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="quoteBehavior"
                  render={({ field }) => (
                    <FormItem className="flex justify-between gap-8">
                      <FormLabel className="flex items-center gap-2">
                        <QuoteIcon className="h-4 w-4" />
                        Quote Behavior
                      </FormLabel>

                      <Select
                        onValueChange={field.onChange}
                        defaultValue={field.value}
                      >
                        <FormControl>
                          <SelectTrigger className="min-w-50">
                            <SelectValue placeholder="Select a behavior" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {selectOptions.map((option) => (
                            <SelectItem
                              key={`quote_${option.value}`}
                              value={option.value}
                            >
                              {option.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </FormItem>
                  )}
                />
              </div>
            </div>
            <div className="flex flex-col gap-4 rounded-xl border px-6 py-4">
              <div className="flex w-fit flex-col gap-8">
                <FormField
                  control={form.control}
                  name="maxLikeFrequency"
                  render={({ field }) => (
                    <FormItem className="flex justify-between gap-8">
                      <FormLabel className="flex flex-shrink-0 items-center gap-2">
                        <HeartIcon className="h-4 w-4" />
                        Max Likes
                      </FormLabel>
                      <Slider
                        className="w-75 flex-shrink"
                        displayBoundaries
                        min={1}
                        max={40}
                        value={[field.value]}
                        onValueChange={(value) => field.onChange(value[0])}
                      />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="maxPostFrequency"
                  render={({ field }) => (
                    <FormItem className="flex justify-between gap-8">
                      <FormLabel className="flex flex-shrink-0 items-center gap-2">
                        <PlusCircleIcon className="h-4 w-4" />
                        Max Posts
                      </FormLabel>
                      <Slider
                        className="w-75 flex-shrink"
                        displayBoundaries
                        min={1}
                        max={40}
                        value={[field.value]}
                        onValueChange={(value) => field.onChange(value[0])}
                      />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="maxRepostFrequency"
                  render={({ field }) => (
                    <FormItem className="flex justify-between gap-8">
                      <FormLabel className="flex flex-shrink-0 items-center gap-2">
                        <ArrowPathIcon className="h-4 w-4" />
                        Max Reposts
                      </FormLabel>
                      <Slider
                        className="w-75 flex-shrink"
                        displayBoundaries
                        min={1}
                        max={40}
                        value={[field.value]}
                        onValueChange={(value) => field.onChange(value[0])}
                      />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="maxReplyFrequency"
                  render={({ field }) => (
                    <FormItem className="flex justify-between gap-8">
                      <FormLabel className="flex flex-shrink-0 items-center gap-2">
                        <ChatBubbleBottomCenterTextIcon className="h-4 w-4" />
                        Max Replies
                      </FormLabel>
                      <Slider
                        className="w-75 flex-shrink"
                        displayBoundaries
                        min={1}
                        max={40}
                        value={[field.value]}
                        onValueChange={(value) => field.onChange(value[0])}
                      />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="maxQuoteFrequency"
                  render={({ field }) => (
                    <FormItem className="flex justify-between gap-8">
                      <FormLabel className="flex flex-shrink-0 items-center gap-2">
                        <QuoteIcon className="h-4 w-4" />
                        Max Quotes
                      </FormLabel>
                      <Slider
                        className="w-75 flex-shrink"
                        displayBoundaries
                        min={1}
                        max={40}
                        value={[field.value]}
                        onValueChange={(value) => field.onChange(value[0])}
                      />
                    </FormItem>
                  )}
                />
              </div>
            </div>
          </div>
          <div className="flex flex-col gap-1">
            <Button
              type="submit"
              className="w-fit"
              loading={form.formState.isSubmitting}
              disabled={!form.formState.isDirty || form.formState.isSubmitting}
              size="sm"
            >
              Save changes
            </Button>
            {agentStatus.find((agent) => agent === agentData.id) && (
              <p className="text-muted-foreground text-sm">
                Changes will take effect after the agent is restarted.
              </p>
            )}
          </div>
        </form>
      </Form>
    </div>
  )
}
