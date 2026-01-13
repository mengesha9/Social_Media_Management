import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Separator } from "@/components/ui/separator"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { trpc } from "@/lib/trpc/react"
import { agentSettingsSchema } from "@/schemas/analytics/agent-settings-schema"
import { toast } from "@/utils/toast"
import { ChevronDownIcon, ChevronRightIcon, InfoIcon } from "lucide-react"
import Link from "next/link"
import { useForm } from "react-hook-form"
import z from "zod"
import { useAgentAnalytics } from "../../analytics-provider"
import { useSettingsAccess } from "../../hooks/useSettingsAccess"
import { BasicInformationSettings } from "./basic-information-settings"
import { SMSSettingsSection } from "./components/sms-settings-section"
import AgentDangerZoneForm from "./danger-zone"
import { GoalsSettings } from "./goals-settings"
import { ReferencesSettings } from "./references-settings"
import { VoiceAndToneSettings } from "./voice-and-tone-settings"
// import { TwitterAgentBehaviorForm } from "./twitter-behavior-form" // Moved to Actions tab

export default function AgentSettings() {
  const { agentData } = useAgentAnalytics()
  const { canEdit, isAgencyAgent } = useSettingsAccess()

  return (
    <div className="flex flex-col gap-6">
      {isAgencyAgent && !canEdit && (
        <Alert>
          <InfoIcon className="size-4" />
          <AlertDescription>
            You are viewing settings in read-only mode. Only admins and owners can modify agency
            agent settings.
          </AlertDescription>
        </Alert>
      )}
      <div className="space-y-3">
        <h2 className="text-lg font-semibold">Advanced Settings</h2>
        <div className="grid gap-3">
          <Link
            href={`/dashboard/agents/${agentData.id}/settings/tone`}
            className="hover:bg-accent group flex items-center justify-between rounded-md border p-4 transition-colors"
          >
            <div>
              <div className="font-medium">Tone Variants</div>
              <div className="text-muted-foreground text-sm">
                Manage tone profiles, view performance analytics, and enable auto-learning.
              </div>
            </div>
            <ChevronRightIcon className="text-muted-foreground group-hover:text-foreground size-5 transition-colors" />
          </Link>
          <Link
            href={`/dashboard/agents/${agentData.id}/settings/growth`}
            className="hover:bg-accent group flex items-center justify-between rounded-md border p-4 transition-colors"
          >
            <div>
              <div className="font-medium">Growth (Follow/Unfollow)</div>
              <div className="text-muted-foreground text-sm">
                Configure follow policies, upload candidate lists, and manage whitelist.
              </div>
            </div>
            <ChevronRightIcon className="text-muted-foreground group-hover:text-foreground size-5 transition-colors" />
          </Link>
        </div>
      </div>
      <Separator />
      <AgentNameForm />
      <Separator />
      <Accordion type="single" collapsible className="flex flex-col gap-4">
        <AccordionItem
          value="basic-information"
          className="bg-card overflow-hidden rounded-xl border"
        >
          <AccordionTrigger className="group hover:bg-muted/50 w-full rounded-t-xl px-4 py-4 text-left hover:no-underline md:px-6">
            <div className="flex w-full items-center justify-between gap-4">
              <div className="flex flex-col">
                <span className="text-base font-semibold">Basic Information</span>
                <span className="text-muted-foreground text-sm">
                  Manage your persona&apos;s foundational profile details
                </span>
              </div>
              <ChevronDownIcon className="text-muted-foreground size-4 transition-transform duration-200 group-data-[state=open]:rotate-180" />
            </div>
          </AccordionTrigger>
          <AccordionContent className="border-t px-4 pt-4 pb-5 md:px-6">
            <BasicInformationSettings />
          </AccordionContent>
        </AccordionItem>

        <AccordionItem value="goals" className="bg-card overflow-hidden rounded-xl border">
          <AccordionTrigger className="group hover:bg-muted/50 w-full rounded-t-xl px-4 py-4 text-left hover:no-underline md:px-6">
            <div className="flex w-full items-center justify-between gap-4">
              <div className="flex flex-col">
                <span className="text-base font-semibold">Goals & Objectives</span>
                <span className="text-muted-foreground text-sm">
                  Define what you want to achieve with your persona
                </span>
              </div>
              <ChevronDownIcon className="text-muted-foreground size-4 transition-transform duration-200 group-data-[state=open]:rotate-180" />
            </div>
          </AccordionTrigger>
          <AccordionContent className="border-t px-4 pt-4 pb-5 md:px-6">
            <GoalsSettings />
          </AccordionContent>
        </AccordionItem>

        <AccordionItem value="voice-and-tone" className="bg-card overflow-hidden rounded-xl border">
          <AccordionTrigger className="group hover:bg-muted/50 w-full rounded-t-xl px-4 py-4 text-left hover:no-underline md:px-6">
            <div className="flex w-full items-center justify-between gap-4">
              <div className="flex flex-col">
                <span className="text-base font-semibold">Voice & Personality</span>
                <span className="text-muted-foreground text-sm">
                  Configure your persona&apos;s communication style and tone
                </span>
              </div>
              <ChevronDownIcon className="text-muted-foreground size-4 transition-transform duration-200 group-data-[state=open]:rotate-180" />
            </div>
          </AccordionTrigger>
          <AccordionContent className="border-t px-4 pt-4 pb-5 md:px-6">
            <VoiceAndToneSettings />
          </AccordionContent>
        </AccordionItem>

        <AccordionItem value="references" className="bg-card overflow-hidden rounded-xl border">
          <AccordionTrigger className="group hover:bg-muted/50 w-full rounded-t-xl px-4 py-4 text-left hover:no-underline md:px-6">
            <div className="flex w-full items-center justify-between gap-4">
              <div className="flex flex-col">
                <span className="text-base font-semibold">Knowledge & References</span>
                <span className="text-muted-foreground text-sm">
                  Manage reference accounts, websites, and additional context
                </span>
              </div>
              <ChevronDownIcon className="text-muted-foreground size-4 transition-transform duration-200 group-data-[state=open]:rotate-180" />
            </div>
          </AccordionTrigger>
          <AccordionContent className="border-t px-4 pt-4 pb-5 md:px-6">
            <ReferencesSettings />
          </AccordionContent>
        </AccordionItem>
      </Accordion>
      <Separator />
      <SMSSettingsSection agentId={agentData.id} agentClient={agentData.client} />
      <Separator />
      {/* Twitter and LinkedIn behavior forms moved to Actions tab */}
      <AgentDangerZoneForm />
    </div>
  )
}

export const AgentNameForm = () => {
  const { agentData, setAgentData } = useAgentAnalytics()
  const { canEdit, disabledReason } = useSettingsAccess()
  const form = useForm<z.infer<typeof agentSettingsSchema>>({
    defaultValues: {
      name: agentData.name,
    },
  })

  const updateAgentNameMutation = trpc.settings.updateAgentName.useMutation({
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Persona name updated",
      })
      setAgentData((prev) => ({
        ...prev,
        name: form.getValues("name"),
      }))
      form.reset(form.getValues())
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update persona name",
        variant: "destructive",
      })
    },
  })

  const onSubmit = async (values: z.infer<typeof agentSettingsSchema>) => {
    if (!canEdit) return
    updateAgentNameMutation.mutate({ agentId: agentData.id, name: values.name })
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
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Input {...field} className="bg-background-secondary" disabled={!canEdit} />
                  </TooltipTrigger>
                  {!canEdit && (
                    <TooltipContent variant="outline">
                      <p>{disabledReason}</p>
                    </TooltipContent>
                  )}
                </Tooltip>
              </FormControl>

              <FormMessage />
            </FormItem>
          )}
        />
        <div className="flex items-center gap-2">
          <Tooltip>
            <TooltipTrigger asChild>
              <span>
                <Button
                  type="submit"
                  disabled={!canEdit || !form.formState.isDirty}
                  loading={updateAgentNameMutation.isPending}
                >
                  Update name
                </Button>
              </span>
            </TooltipTrigger>
            {!canEdit && (
              <TooltipContent variant="outline">
                <p>{disabledReason}</p>
              </TooltipContent>
            )}
          </Tooltip>
          <Button
            type="button"
            variant="outline"
            disabled={!canEdit || !form.formState.isDirty || updateAgentNameMutation.isPending}
            onClick={() => form.reset()}
          >
            Undo changes
          </Button>
        </div>
      </form>
    </Form>
  )
}
