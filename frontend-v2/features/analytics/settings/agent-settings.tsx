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
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { z } from "zod"

const agentSettingsSchema = z.object({
  requiredApprovalLiking: z.boolean(),
  requiredApprovalPosting: z.boolean(),
  requiredApprovalReposting: z.boolean(),
  requiredApprovalReplying: z.boolean(),
  likingFrequency: z.object({
    min: z.number().min(0),
    max: z.number().min(0),
  }),
  postingFrequency: z.object({
    min: z.number().min(0),
    max: z.number().min(0),
  }),
  repostingFrequency: z.object({
    min: z.number().min(0),
    max: z.number().min(0),
  }),
  replyingFrequency: z.object({
    min: z.number().min(0),
    max: z.number().min(0),
  }),
})

export default function AgentSettings() {
  const form = useForm<z.infer<typeof agentSettingsSchema>>({
    resolver: zodResolver(agentSettingsSchema),
    defaultValues: {
      requiredApprovalLiking: false,
      requiredApprovalPosting: false,
      requiredApprovalReposting: false,
      requiredApprovalReplying: false,
      likingFrequency: {
        min: 10,
        max: 30,
      },
      postingFrequency: {
        min: 10,
        max: 30,
      },
      repostingFrequency: {
        min: 10,
        max: 30,
      },
      replyingFrequency: {
        min: 10,
        max: 30,
      },
    },
  })

  const onSubmit = (values: z.infer<typeof agentSettingsSchema>) => {
    console.log(values)
    // TODO: Update the agent settings
  }

  return (
    <div className="mt-6 flex flex-col gap-8 rounded-md border border-gray-200 p-6">
      <div className="flex justify-between gap-4">
        <div className="flex w-1/2 flex-col">
          <h2 className="text-xl font-medium">Agent Settings</h2>
          <p className="text-muted-foreground text-sm">
            Here you can set the settings for the agent. These settings will be
            used to determine the frequency of the agent&apos;s actions.
          </p>
        </div>
        <div className="flex justify-end">
          <Button
            type="submit"
            form="agent-settings-form"
            disabled={!form.formState.isDirty}
            size="sm"
          >
            {form.formState.isSubmitting
              ? "Updating..."
              : "Update Agent Settings"}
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
          <div className="flex flex-col gap-6">
            <FormField
              control={form.control}
              name="requiredApprovalLiking"
              render={({ field }) => (
                <FormItem className="flex flex-row-reverse items-start gap-5">
                  <div className="flex flex-1 flex-col gap-2">
                    <FormLabel>Required Approval Liking</FormLabel>
                    <FormDescription className="text-muted-foreground text-sm">
                      The agent will only like posts that are approved by the
                      user.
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
              name="requiredApprovalPosting"
              render={({ field }) => (
                <FormItem className="flex flex-row-reverse items-start gap-5">
                  <div className="flex flex-1 flex-col gap-2">
                    <FormLabel>Required Approval Posting</FormLabel>
                    <FormDescription className="text-muted-foreground text-sm">
                      The agent will only post posts that are approved by the
                      user.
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
              name="requiredApprovalReposting"
              render={({ field }) => (
                <FormItem className="flex flex-row-reverse items-start gap-5">
                  <div className="flex flex-1 flex-col gap-2">
                    <FormLabel>Required Approval Reposting</FormLabel>
                    <FormDescription className="text-muted-foreground text-sm">
                      The agent will only repost posts that are approved by the
                      user.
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
              name="requiredApprovalReplying"
              render={({ field }) => (
                <FormItem className="flex flex-row-reverse items-start gap-5">
                  <div className="flex flex-1 flex-col gap-2">
                    <FormLabel>Required Approval Replying</FormLabel>
                    <FormDescription className="text-muted-foreground text-sm">
                      The agent will only reply to posts that are approved by
                      the user.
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
          <Separator />
          <div className="flex flex-col gap-6">
            <FormField
              control={form.control}
              name="likingFrequency"
              render={({ field }) => (
                <FormItem className="flex flex-row items-center gap-12">
                  <div className="flex w-1/4 flex-col gap-2">
                    <FormLabel>Liking Frequency</FormLabel>
                    <FormDescription className="text-muted-foreground text-sm">
                      The minimum and maximum amount of likes the agent will
                      make per hour.
                    </FormDescription>
                  </div>
                  <FormControl className="mt-2 flex-1">
                    <Slider
                      value={[field.value.min, field.value.max]}
                      twoThumbs
                      min={1}
                      max={100}
                      previewValues
                      onValueChange={(values) =>
                        field.onChange({ min: values[0], max: values[1] })
                      }
                    />
                  </FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="postingFrequency"
              render={({ field }) => (
                <FormItem className="flex flex-row items-center gap-12">
                  <div className="flex w-1/4 flex-col gap-2">
                    <FormLabel>Posting Frequency</FormLabel>
                    <FormDescription className="text-muted-foreground text-sm">
                      The minimum and maximum amount of posts the agent will
                      make per hour.
                    </FormDescription>
                  </div>
                  <FormControl className="mt-2 flex-1">
                    <Slider
                      value={[field.value.min, field.value.max]}
                      twoThumbs
                      min={1}
                      max={100}
                      previewValues
                      onValueChange={(values) =>
                        field.onChange({ min: values[0], max: values[1] })
                      }
                    />
                  </FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="repostingFrequency"
              render={({ field }) => (
                <FormItem className="flex flex-row items-center gap-12">
                  <div className="flex w-1/4 flex-col gap-2">
                    <FormLabel>Reposting Frequency</FormLabel>
                    <FormDescription className="text-muted-foreground text-sm">
                      The minimum and maximum amount of reposts the agent will
                      make per hour.
                    </FormDescription>
                  </div>
                  <FormControl className="mt-2 flex-1">
                    <Slider
                      value={[field.value.min, field.value.max]}
                      twoThumbs
                      min={1}
                      max={100}
                      previewValues
                      onValueChange={(values) =>
                        field.onChange({ min: values[0], max: values[1] })
                      }
                    />
                  </FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="replyingFrequency"
              render={({ field }) => (
                <FormItem className="flex flex-row items-center gap-12">
                  <div className="flex w-1/4 flex-col gap-2">
                    <FormLabel>Replying Frequency</FormLabel>
                    <FormDescription className="text-muted-foreground text-sm">
                      The minimum and maximum amount of replies the agent will
                      make per hour.
                    </FormDescription>
                  </div>
                  <FormControl className="mt-2 flex-1">
                    <Slider
                      value={[field.value.min, field.value.max]}
                      twoThumbs
                      min={1}
                      max={100}
                      previewValues
                      onValueChange={(values) =>
                        field.onChange({ min: values[0], max: values[1] })
                      }
                    />
                  </FormControl>
                </FormItem>
              )}
            />
          </div>
        </form>
      </Form>
    </div>
  )
}
