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
import {
  LockIcon,
  ChevronDownIcon,
  Trash2Icon,
} from "lucide-react"
import { toast } from "@/utils/toast"
import updateAgentTwitterCreds from "@/mutations/agent/settings/updateAgentTwitterCreds"
import deleteAgentHistory from "@/mutations/agent/settings/deleteAgentHistory"
import deleteAgent from "@/mutations/agent/settings/deleteAgent"
import { useRouter } from "next/navigation"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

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
        className="flex flex-col gap-6 pb-8"
        onSubmit={form.handleSubmit(onSubmit)}
      >
        <h2 className="text-lg font-medium">Danger zone</h2>

        {/* Twitter Credentials Section */}
        <div className="flex flex-col gap-4 rounded-md border p-6">
          <h3 className="font-medium">X account credentials</h3>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Form Fields */}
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
              <div className="flex items-center gap-2 pt-2">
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

            {/* Security Info */}
            <div className="flex flex-col items-center justify-center gap-4 p-4">
              <div className="bg-muted/50 text-muted-foreground rounded-md border p-3">
                <LockIcon className="size-8" />
              </div>
              <div className="space-y-2 text-center">
                <h4 className="text-lg font-medium">Security. Always.</h4>
                <p className="text-muted-foreground max-w-sm text-sm leading-relaxed">
                  Your credentials are encrypted using industry-standard AES-256
                  encryption before being stored. We never store your password
                  in plain text, and all data transmission occurs over secure
                  HTTPS connections.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-4">
          {/* Danger Zone Actions */}
          <div className="flex flex-col gap-4">
            <div className="border-destructive/30 bg-destructive/5 rounded-lg border p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="bg-destructive/10 text-destructive flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full">
                    <Trash2Icon className="h-4 w-4" />
                  </div>
                  <div>
                    <h4 className="text-destructive font-medium">
                      Reset Persona History
                    </h4>
                    <p className="text-muted-foreground text-sm">
                      This option does not delete the persona, only the posts,
                      actions and conversations.
                    </p>
                  </div>
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" size="sm" className="gap-2">
                      Delete
                      <ChevronDownIcon className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-56">
                    <DeleteAgentHistoryDropdownItem />
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>

            <div className="border-destructive/30 bg-destructive/5 rounded-lg border p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="bg-destructive/20 text-destructive flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full">
                    <Trash2Icon className="h-4 w-4" />
                  </div>
                  <div>
                    <h4 className="text-destructive font-medium">
                      Delete Persona
                    </h4>
                    <p className="text-muted-foreground text-sm">
                      This option permanently deletes the persona and all data.
                      This action is irreversible.
                    </p>
                  </div>
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" size="sm" className="gap-2">
                      Delete
                      <ChevronDownIcon className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-56">
                    <DeleteAgentDropdownItem />
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>
          </div>
        </div>
      </form>
    </Form>
  )
}

const DeleteAgentHistoryDropdownItem = () => {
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
    <DropdownMenuItem
      onClick={handleDeleteHistory}
      disabled={isLoading}
      className="text-destructive focus:text-destructive"
    >
      <Trash2Icon className="h-4 w-4" />
      {isLoading ? "Deleting..." : "Delete History"}
    </DropdownMenuItem>
  )
}

const DeleteAgentDropdownItem = () => {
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
    <DropdownMenuItem
      onClick={handleDeleteAgent}
      disabled={isLoading}
      className="text-destructive focus:text-destructive"
    >
      <Trash2Icon className="mr-2 h-4 w-4" />
      {isLoading ? "Deleting..." : "Delete Agent"}
    </DropdownMenuItem>
  )
}
