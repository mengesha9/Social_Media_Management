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
import { LinkedInAgentBehaviorForm } from "./linkedin-behavior-form"
import AgentDangerZoneForm from "./danger-zone"
import { Button } from "@/components/ui/button"
import updateAgentName from "@/mutations/agent/settings/updateAgentName"
import { toast } from "@/utils/toast"
// import { TwitterAgentBehaviorForm } from "./twitter-behavior-form" // Moved to Actions tab

export default function AgentSettings() {
  const { agentData } = useAgentAnalytics()
  return (
    <div className="flex flex-col gap-4">
      <AgentNameForm />
      <Separator />
      {/* Twitter behavior form moved to Actions tab */}
      {agentData.client === "linkedin" && <LinkedInAgentBehaviorForm />}
      <Separator />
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
