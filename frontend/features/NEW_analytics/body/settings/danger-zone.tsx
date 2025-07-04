import React, { useState } from "react"
import { useAgentAnalytics } from "../../analytics-provider"
import { agentTwitterCredsSchema } from "@/schemas/analytics/agent-settings-schema"
import z from "zod"
import { useForm } from "react-hook-form"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { PasswordInput } from "@/components/custom/password-input"
import { Button } from "@/components/ui/button"
import { LockIcon } from "lucide-react"
import { toast } from "@/utils/toast"
import updateAgentTwitterCreds from "@/mutations/agent/settings/updateAgentTwitterCreds"
import deleteAgentHistory from "@/mutations/agent/settings/deleteAgentHistory"
import deleteAgent from "@/mutations/agent/settings/deleteAgent"
import { useRouter } from "next/navigation"

export default function AgentDangerZoneForm() {
  const { agentData, setAgentData } = useAgentAnalytics()
  const form = useForm<z.infer<typeof agentTwitterCredsSchema>>({
    defaultValues: {
      username: agentData.settings.TWITTER_USERNAME || "",
      email: agentData.settings.TWITTER_EMAIL || "",
      password: agentData.settings.TWITTER_PASSWORD || "",
    },
  })

  const onSubmit = async (values: z.infer<typeof agentTwitterCredsSchema>) => {
    const { error } = await updateAgentTwitterCreds(agentData.id, values)
    if (error) {
      toast({
        title: "Error",
        description: error,
        variant: "destructive",
      })
    } else {
      toast({
        title: "Success",
        description: "Twitter credentials updated",
      })
      setAgentData((prev) => ({
        ...prev,
        settings: {
          ...prev.settings,
          TWITTER_USERNAME: values.username,
          TWITTER_EMAIL: values.email,
          TWITTER_PASSWORD: "hidden password",
        },
      }))
      form.reset({
        username: values.username,
        email: values.email,
        password: "hidden password",
      })
    }
  }

  return (
    <Form {...form}>
      <form
        className="flex flex-col gap-4 pb-8"
        onSubmit={form.handleSubmit(onSubmit)}
      >
        <h2 className="text-lg font-medium">Danger zone</h2>
        <div className="flex flex-col gap-4 rounded-md border p-4">
          <h3 className="font-medium">X account credentials</h3>
          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-4">
              <FormField
                control={form.control}
                name="username"
                render={({ field }) => (
                  <FormItem className="flex flex-col gap-2">
                    <FormLabel>Username</FormLabel>
                    <FormControl>
                      <Input {...field} className="bg-background-secondary" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem className="flex flex-col gap-2">
                    <FormLabel>Email</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        type="email"
                        className="bg-background-secondary"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="password"
                render={({ field }) => (
                  <FormItem className="flex flex-col gap-2">
                    <FormLabel>Password</FormLabel>
                    <FormControl>
                      <PasswordInput
                        {...field}
                        className="bg-background-secondary"
                      />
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
                  Update credentials
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={
                    !form.formState.isDirty || form.formState.isSubmitting
                  }
                  onClick={() => form.reset()}
                >
                  Undo changes
                </Button>
              </div>
            </div>
            <div className="flex flex-col items-center justify-center gap-4">
              <div className="text-muted-foreground bg-muted/50 rounded-md border p-2">
                <LockIcon className="size-6" />
              </div>
              <h4 className="text-lg font-medium">Security. Always.</h4>
              <p className="text-muted-foreground max-w-md text-center text-sm">
                Your credentials are encrypted using industry-standard AES-256
                encryption before being stored. We never store your password in
                plain text, and all data transmission occurs over secure HTTPS
                connections.
              </p>
            </div>
          </div>
        </div>
        <div className="mt-4 flex items-center gap-2">
          <DeleteAgentHistoryButton />
          <span className="text-muted-foreground text-sm">
            Delete all of your Personas memories, actions, and history and start
            fresh.
          </span>
        </div>
        <div className="flex items-center gap-2">
          <DeleteAgentButton />
          <span className="text-muted-foreground text-sm">
            Delete your Persona and all of its history, memories, and actions.
          </span>
        </div>
      </form>
    </Form>
  )
}

const DeleteAgentHistoryButton = () => {
  const { agentData } = useAgentAnalytics()
  const [isLoading, setIsLoading] = useState(false)

  const handleDeleteHistory = async () => {
    setIsLoading(true)
    const { error } = await deleteAgentHistory(agentData.id)
    if (error) {
      toast({
        title: "Error",
        description: error,
        variant: "destructive",
      })
    } else {
      toast({
        title: "Success",
        description: "History deleted",
      })
      window.location.reload()
    }
    setIsLoading(false)
  }

  return (
    <Button
      variant="destructive"
      onClick={handleDeleteHistory}
      loading={isLoading}
    >
      Delete History
    </Button>
  )
}

const DeleteAgentButton = () => {
  const { agentData } = useAgentAnalytics()
  const [isLoading, setIsLoading] = useState(false)
  const router = useRouter()

  const handleDeleteAgent = async () => {
    setIsLoading(true)
    const { error } = await deleteAgent(agentData.id)
    if (error) {
      toast({
        title: "Error",
        description: error,
        variant: "destructive",
      })
    } else {
      toast({
        title: "Success",
        description: "Agent deleted",
      })
      router.push("/dashboard/agents")
    }
    setIsLoading(false)
  }
  return (
    <Button
      variant="destructive"
      onClick={handleDeleteAgent}
      loading={isLoading}
    >
      Delete Agent
    </Button>
  )
}
