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
import { Separator } from "@/components/ui/separator"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import { useAgentStatus } from "@/context/agent-status/agent-status-provider"
import { useAgentAnalytics } from "@/context/analytics-provider"
import { useToast } from "@/hooks/use-toast"
import { agentSettingsSchema } from "@/schemas/analytics/agent-behavior-schema"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm, UseFormReturn } from "react-hook-form"
import { z } from "zod"

export default function AgentSettings() {
  const { agentStatus } = useAgentStatus()
  const { agentData, handleUpdateAgentApprovalSettings } = useAgentAnalytics()
  const { toast } = useToast()
  const form = useForm<z.infer<typeof agentSettingsSchema>>({
    resolver: zodResolver(agentSettingsSchema),
    defaultValues: {
      requiresLikeApproval: agentData.agentBehaviorLimits.requiresLikeApproval,
      requiresPostApproval: agentData.agentBehaviorLimits.requiresPostApproval,
      requiresRepostApproval:
        agentData.agentBehaviorLimits.requiresRepostApproval,
      requiresReplyApproval:
        agentData.agentBehaviorLimits.requiresReplyApproval,
      likeFrequency: {
        min: agentData.agentBehaviorLimits.postFrequency?.min || 10,
        max: agentData.agentBehaviorLimits.postFrequency?.max || 30,
      },
      postFrequency: {
        min: agentData.agentBehaviorLimits.postFrequency?.min || 10,
        max: agentData.agentBehaviorLimits.postFrequency?.max || 30,
      },
      repostFrequency: {
        min: agentData.agentBehaviorLimits.repostFrequency?.min || 10,
        max: agentData.agentBehaviorLimits.repostFrequency?.max || 30,
      },
      replyFrequency: {
        min: agentData.agentBehaviorLimits.replyFrequency?.min || 10,
        max: agentData.agentBehaviorLimits.replyFrequency?.max || 30,
      },
    },
  })

  const onSubmit = async (values: z.infer<typeof agentSettingsSchema>) => {
    const { error } = await handleUpdateAgentApprovalSettings(values)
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
      }
      form.reset(values)
    }
  }

  return (
    <div className="flex flex-col gap-8 rounded-md border border-gray-200 p-6">
      <div className="flex justify-between gap-4">
        <div className="flex w-1/2 flex-col">
          <h2 className="text-xl font-medium">Agent Settings</h2>
          <p className="text-muted-foreground text-sm">
            Here you can set the settings for the agent&apos;s behavior. The
            agent must be stopped and started again for changes to take effect.
          </p>
        </div>
        <div className="flex justify-end">
          <Button
            type="submit"
            form="agent-settings-form"
            loading={form.formState.isSubmitting}
            disabled={!form.formState.isDirty || form.formState.isSubmitting}
            size="sm"
          >
            Save changes
          </Button>
        </div>
      </div>
      <Separator />
      <Form {...form}>
        <form
          onSubmit={form.handleSubmit(onSubmit)}
          className="flex w-full flex-col gap-8"
          id="agent-settings-form"
        >
          <div className="flex gap-4">
            <div className="flex flex-grow flex-col gap-6">
              <FormField
                control={form.control}
                name="requiresLikeApproval"
                render={({ field }) => (
                  <FormItem className="flex flex-row-reverse items-start gap-5">
                    <div className="flex flex-1 flex-col gap-2">
                      <FormLabel>Require approval for likes</FormLabel>
                      <FormDescription className="text-muted-foreground text-sm">
                        The agent will ask for permission before liking a post.
                      </FormDescription>
                    </div>
                    <FormControl className="w-fit">
                      <div className="flex items-center gap-2">
                        <Switch
                          checked={field.value}
                          onCheckedChange={field.onChange}
                        />
                      </div>
                    </FormControl>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="requiresPostApproval"
                render={({ field }) => (
                  <FormItem className="flex flex-row-reverse items-start gap-5">
                    <div className="flex flex-1 flex-col gap-2">
                      <FormLabel>Require approval for posts</FormLabel>
                      <FormDescription className="text-muted-foreground text-sm">
                        The agent will ask for permission before creating a
                        post.
                      </FormDescription>
                    </div>
                    <FormControl className="w-fit">
                      <div className="flex items-center gap-2">
                        <Switch
                          checked={field.value}
                          onCheckedChange={field.onChange}
                        />
                      </div>
                    </FormControl>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="requiresRepostApproval"
                render={({ field }) => (
                  <FormItem className="flex flex-row-reverse items-start gap-5">
                    <div className="flex flex-1 flex-col gap-2">
                      <FormLabel>Require approval for reposts</FormLabel>
                      <FormDescription className="text-muted-foreground text-sm">
                        The agent will ask for permission before reposting a
                        post.
                      </FormDescription>
                    </div>
                    <FormControl className="w-fit">
                      <div className="flex items-center gap-2">
                        <Switch
                          checked={field.value}
                          onCheckedChange={field.onChange}
                        />
                      </div>
                    </FormControl>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="requiresReplyApproval"
                render={({ field }) => (
                  <FormItem className="flex flex-row-reverse items-start gap-5">
                    <div className="flex flex-1 flex-col gap-2">
                      <FormLabel>Require approval for replies</FormLabel>
                      <FormDescription className="text-muted-foreground text-sm">
                        The agent will ask for permission before replying to a
                        post.
                      </FormDescription>
                    </div>
                    <FormControl className="w-fit">
                      <div className="flex items-center gap-2">
                        <Switch
                          checked={field.value}
                          onCheckedChange={field.onChange}
                        />
                      </div>
                    </FormControl>
                  </FormItem>
                )}
              />
            </div>
            <Separator orientation="vertical" />
            <div className="flex flex-grow flex-col gap-6">
              <FormField
                control={form.control}
                name="postFrequency"
                render={({ field }) => (
                  <FormItem className="flex flex-col gap-4">
                    <div className="flex items-end justify-between">
                      <div className="flex flex-col gap-2">
                        <FormLabel>Action frequency</FormLabel>
                        <FormDescription className="text-muted-foreground text-sm">
                          How many times the agent will take an action per day.
                        </FormDescription>
                      </div>
                      <FrequencyPreview form={form} />
                    </div>
                    <FormControl className="mt-2 flex-1">
                      <Slider
                        value={[field.value.min, field.value.max]}
                        twoThumbs
                        min={1}
                        max={100}
                        minStepsBetweenThumbs={2}
                        onValueChange={(values) =>
                          field.onChange({ min: values[0], max: values[1] })
                        }
                      />
                    </FormControl>
                  </FormItem>
                )}
              />
            </div>
          </div>
        </form>
      </Form>
    </div>
  )
}

const FrequencyPreview = ({
  form,
}: {
  form: UseFormReturn<z.infer<typeof agentSettingsSchema>>
}) => {
  const min = form.watch("postFrequency.min")
  const max = form.watch("postFrequency.max")

  const roundedMin = Math.ceil(min * 0.4)
  const roundedMax = Math.ceil(max * 0.4)

  return (
    <div className="bg-background-secondary flex w-22 items-center justify-center rounded-lg border px-2.5 py-1.5">
      {roundedMin} - {roundedMax}
    </div>
  )
}
