import { Button } from "@/components/ui/button"
import {
    Form,
    FormControl,
    FormDescription,
    FormField,
    FormItem,
    FormLabel,
} from "@/components/ui/form"
import { Switch } from "@/components/ui/switch"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { z } from "zod"

const agentSettingsSchema = z.object({
  likeApproval: z.boolean(),
  replyApproval: z.boolean(),
  repostApproval: z.boolean(),
  postApproval: z.boolean(),
})

export default function AnalyticsBodyPermissions() {
  const form = useForm<z.infer<typeof agentSettingsSchema>>({
    resolver: zodResolver(agentSettingsSchema),
    defaultValues: {
      likeApproval: false,
      replyApproval: false,
      repostApproval: false,
      postApproval: false,
    },
  })

  const onSubmit = (values: z.infer<typeof agentSettingsSchema>) => {
    console.log(values)
  }

  return (
    <div className="col-span-12 flex flex-col gap-6 p-6 py-5">
      <h1 className="text-md font-medium">Agent Settings</h1>
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
          <div className="space-y-8">
            <FormField
              control={form.control}
              name="likeApproval"
              render={({ field }) => (
                <FormItem className="flex items-start gap-4">
                  <FormControl>
                    <Switch
                      checked={field.value}
                      onCheckedChange={field.onChange}
                      className="mt-[1px]"
                    />
                  </FormControl>
                  <div className="flex flex-col gap-1">
                    <FormLabel>Like Approval</FormLabel>
                    <FormDescription>
                      If enabled, the agent will only like posts that have been
                      approved by the user.
                    </FormDescription>
                  </div>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="replyApproval"
              render={({ field }) => (
                <FormItem className="flex items-start gap-4">
                  <FormControl>
                    <Switch
                      checked={field.value}
                      onCheckedChange={field.onChange}
                      className="mt-[1px]"
                    />
                  </FormControl>
                  <div className="flex flex-col gap-1">
                    <FormLabel>Reply Approval</FormLabel>
                    <FormDescription>
                      If enabled, the agent will only reply to posts that have
                      been approved by the user.
                    </FormDescription>
                  </div>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="repostApproval"
              render={({ field }) => (
                <FormItem className="flex items-start gap-4">
                  <FormControl>
                    <Switch
                      checked={field.value}
                      onCheckedChange={field.onChange}
                      className="mt-[1px]"
                    />
                  </FormControl>
                  <div className="flex flex-col gap-1">
                    <FormLabel>Repost Approval</FormLabel>
                    <FormDescription>
                      If enabled, the agent will only repost posts that have
                      been approved by the user.
                    </FormDescription>
                  </div>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="postApproval"
              render={({ field }) => (
                <FormItem className="flex items-start gap-4">
                  <FormControl>
                    <Switch
                      checked={field.value}
                      onCheckedChange={field.onChange}
                      className="mt-[1px]"
                    />
                  </FormControl>
                  <div className="flex flex-col gap-1">
                    <FormLabel>Post Approval</FormLabel>
                    <FormDescription>
                      If enabled, the agent will only post posts that have been
                      approved by the user.
                    </FormDescription>
                  </div>
                </FormItem>
              )}
            />
          </div>
          <Button
            type="submit"
            className="w-fit"
            size="sm"
            disabled={!form.formState.isDirty}
          >
            Save Changes
          </Button>
        </form>
      </Form>
    </div>
  )
}
