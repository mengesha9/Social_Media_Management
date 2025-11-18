import React from "react"
import { useAgentAnalytics } from "../../analytics-provider"
import { useForm } from "react-hook-form"
import { agentSettingsSchema } from "@/schemas/analytics/agent-settings-schema"
import z from "zod"
import {
  Form,
  FormField,
  FormItem,
  FormLabel,
  FormControl,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Separator } from "@/components/ui/separator"
import AgentDangerZoneForm from "./danger-zone"
import { Button } from "@/components/ui/button"
import updateAgentName from "@/mutations/agent/settings/updateAgentName"
import { toast } from "@/utils/toast"
import Link from "next/link"
import { ChevronRightIcon } from "lucide-react"
// import { TwitterAgentBehaviorForm } from "./twitter-behavior-form" // Moved to Actions tab

export default function AgentSettings() {
  const { agentData } = useAgentAnalytics()
  return (
    <div className="flex flex-col gap-6">
      <div className="space-y-3">
        <h2 className="text-lg font-semibold">Advanced Settings</h2>
        <div className="grid gap-3">
          <Link
            href={`/dashboard/agents/${agentData.id}/settings/tone`}
            className="border rounded-md p-4 hover:bg-accent transition-colors flex items-center justify-between group"
          >
            <div>
              <div className="font-medium">Tone Variants</div>
              <div className="text-sm text-muted-foreground">
                Manage tone profiles, view performance analytics, and enable auto-learning.
              </div>
            </div>
            <ChevronRightIcon className="size-5 text-muted-foreground group-hover:text-foreground transition-colors" />
          </Link>
          <Link
            href={`/dashboard/agents/${agentData.id}/settings/growth`}
            className="border rounded-md p-4 hover:bg-accent transition-colors flex items-center justify-between group"
          >
            <div>
              <div className="font-medium">Growth (Follow/Unfollow)</div>
              <div className="text-sm text-muted-foreground">
                Configure follow policies, upload candidate lists, and manage whitelist.
              </div>
            </div>
            <ChevronRightIcon className="size-5 text-muted-foreground group-hover:text-foreground transition-colors" />
          </Link>
        </div>
      </div>
      <Separator />
      <AgentNameForm />
      <Separator />
      {/* Twitter and LinkedIn behavior forms moved to Actions tab */}
      <AgentDangerZoneForm />
    </div>
  )
}

export const AgentNameForm = () => {
  const { agentData, setAgentData } = useAgentAnalytics()
  const form = useForm<z.infer<typeof agentSettingsSchema>>({
    defaultValues: {
      name: agentData.name,
    },
  })

  const onSubmit = async (values: z.infer<typeof agentSettingsSchema>) => {
    const { error } = await updateAgentName(values.name, agentData.id)
    if (error) {
      toast({
        title: "Error",
        description: error,
        variant: "destructive",
      })
    } else {
      toast({
        title: "Success",
        description: "Persona name updated",
      })
      setAgentData((prev) => ({
        ...prev,
        name: values.name,
      }))
      form.reset(values)
    }
  }
  return (
    <Form {...form}>
      <form className="flex flex-col gap-2" onSubmit={form.handleSubmit(onSubmit)}>
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem className="flex flex-col gap-2">
              <FormLabel>Persona Name</FormLabel>

              <FormControl>
                <Input {...field} className="bg-background-secondary" />
              </FormControl>

              <FormMessage />
            </FormItem>
          )}
        />
        <div className="flex items-center gap-2">
          <Button
            type="submit"
            disabled={!form.formState.isDirty}
            loading={form.formState.isSubmitting}
          >
            Update name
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
