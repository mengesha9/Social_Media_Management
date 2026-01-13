import { AgentPendingSettingsBanner } from "@/components/agent-pending-settings-banner"
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import { useAgentStatus } from "@/context/agent-status/agent-status-provider"
import { trpc } from "@/lib/trpc/react"
import { linkedinAgentBehaviorSchema } from "@/schemas/analytics/agent-settings-schema"
import { toast } from "@/utils/toast"
import { LinkedinAgentSettings } from "@squib/db"
import { formatDistanceToNow } from "date-fns"
import {
  BookOpenIcon,
  BotIcon,
  CheckCircleIcon,
  GlobeIcon,
  HeartIcon,
  Loader2Icon,
  MessageCircleIcon,
  MessageSquarePlusIcon,
  PlusIcon,
  RefreshCwIcon,
  RulerIcon,
  SearchIcon,
  SparklesIcon,
  TrashIcon,
  Users,
  XIcon,
  XSquareIcon,
} from "lucide-react"
import React, { useState } from "react"
import { useForm, UseFormReturn } from "react-hook-form"
import z from "zod"
import { useAgentAnalytics } from "../../analytics-provider"

// Lorem ipsum text for preview
const loremArray =
  "Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat. Duis aute irure dolor in reprehenderit in voluptate".split(
    " ",
  )

const loremIpsumUpTo = (minWords: number, maxWords: number) => {
  // For LinkedIn, we might need more text, so let's repeat lorem if needed
  const totalWordsNeeded = maxWords
  const timesToRepeat = Math.ceil(totalWordsNeeded / loremArray.length)
  const expandedLoremArray = Array.from({ length: timesToRepeat }, () => loremArray).flat()

  const minWordIndex = Math.min(minWords, expandedLoremArray.length)
  const maxWordIndex = Math.min(maxWords, expandedLoremArray.length)

  return (
    <>
      <span className="text-foreground">{expandedLoremArray.slice(0, minWordIndex).join(" ")}</span>
      {minWordIndex < maxWordIndex && (
        <>
          {" "}
          <span className="text-muted-foreground/75">
            {expandedLoremArray.slice(minWordIndex, maxWordIndex).join(" ")}
          </span>
        </>
      )}
    </>
  )
}

export const LinkedInAgentBehaviorFormCompact = () => {
  const { agentData, setAgentData } = useAgentAnalytics()
  const { user } = useAgentStatus()
  const settings = agentData.settings?.settings as LinkedinAgentSettings & {
    knowledgeGrounding?: {
      auto?: { enabled?: boolean; mode?: "loose" | "strict" }
    }
  }
  const character = agentData.character

  // Determine if agent is engagement-only
  const isAgentLimited = agentData.type === "engagement_only"

  // Agency permission checks
  const userRole = user.agencyRole?.role
  const isAgencyAgent = !!agentData.agencyBucketId
  const isUserInBucket = agentData.agencyBucket?.users?.some((u) => u.userId === user.id) ?? false

  // Determine if user has permission to modify settings
  // Viewers cannot modify, admin/member must be in bucket, owners can modify any
  let hasAgencyEditPermission = true
  if (isAgencyAgent) {
    if (!userRole) {
      hasAgencyEditPermission = false
    } else if (userRole === "viewer") {
      hasAgencyEditPermission = false
    } else if (userRole !== "owner" && !isUserInBucket) {
      hasAgencyEditPermission = false
    }
  }

  // Combined disabled state for agency viewers
  const isDisabledByAgency = isAgencyAgent && !hasAgencyEditPermission

  // Get current length constraints from character or use defaults (LinkedIn uses larger ranges)
  // Character constraints are stored in CHARACTERS, but form expects WORDS (divide by 5)
  const currentPostLength = character?.postLengthConstraints
    ? ([
        Math.round(character.postLengthConstraints.min / 5),
        Math.round(character.postLengthConstraints.max / 5),
      ] as [number, number])
    : ([150, 300] as [number, number])

  const currentReplyLength = character?.replyLengthConstraints
    ? ([
        Math.round(character.replyLengthConstraints.min / 5),
        Math.round(character.replyLengthConstraints.max / 5),
      ] as [number, number])
    : ([20, 120] as [number, number]) // Default: 20-120 words = 100-600 chars

  const knowledgeGrounding = settings.knowledgeGrounding ?? {}
  const autoGrounding = knowledgeGrounding.auto ?? { enabled: true, mode: "loose" as const }

  const form = useForm<z.infer<typeof linkedinAgentBehaviorSchema>>({
    defaultValues: {
      postBehavior: settings.postBehavior,
      maxPostsPerWeek: settings.maxPostsPerWeek,
      replyBehavior: settings.replyBehavior,
      maxRepliesPerWeek: settings.maxRepliesPerWeek,
      reactionBehavior: settings.reactionBehavior,
      maxReactionsPerWeek: settings.maxReactionsPerWeek,
      typicalPostLength: currentPostLength,
      typicalReplyLength: currentReplyLength,
      communityLikeEnabled: (settings as any).communityLikeEnabled || false,
      communityEngagementRate: (settings as any).communityEngagementRate || 0.3,
      communityDelayMinMinutes: (settings as any).communityDelayMinMinutes || 2,
      communityDelayMaxMinutes: (settings as any).communityDelayMaxMinutes || 15,
      knowledgeGroundingAutoEnabled: autoGrounding.enabled,
      knowledgeGroundingAutoMode: autoGrounding.mode,
      articleDiscoveryEnabled: (settings as any).articleDiscoveryEnabled || false,
      articleDiscoverySearchTerms: (settings as any).articleDiscoverySearchTerms || [],
      articleDiscoveryMinHours: (settings as any).articleDiscoveryMinHours || 2,
      articleDiscoveryMaxHours: (settings as any).articleDiscoveryMaxHours || 24,
      articleDiscoveryOnlyMode: (settings as any).articleDiscoveryOnlyMode || false,
      articleDiscoveryRatio: (settings as any).articleDiscoveryRatio ?? 0.2,
    },
  })

  const autoGroundingEnabled = form.watch("knowledgeGroundingAutoEnabled")

  const [showRestartDialog, setShowRestartDialog] = useState(false)
  const [pendingValues, setPendingValues] = useState<z.infer<
    typeof linkedinAgentBehaviorSchema
  > | null>(null)
  const utils = trpc.useUtils()

  const handleSubmit = async (
    values: z.infer<typeof linkedinAgentBehaviorSchema>,
    restartPreference: "now" | "later",
  ) => {
    const { knowledgeGroundingAutoEnabled, knowledgeGroundingAutoMode, ...restValues } = values

    try {
      const result = await utils.client.agentSettings.updateSettings.mutate({
        agentId: agentData.id,
        settingsType: "linkedin",
        settings: values,
        restartPreference,
      })

      // Use the message from the backend response
      toast({
        title: "Success",
        description: result.message,
      })

      // Invalidate pending settings query to update the banner
      utils.agentSettings.getPendingSettings.invalidate({ agentId: agentData.id })
      setAgentData((prev) => ({
        ...prev,
        settings: {
          ...prev.settings!,
          settings: {
            ...(prev.settings!.settings as LinkedinAgentSettings),
            ...restValues,
            knowledgeGrounding: {
              auto: {
                enabled: knowledgeGroundingAutoEnabled,
                mode: knowledgeGroundingAutoMode,
              },
            },
          },
        },
        character: prev.character
          ? {
              ...prev.character,
              postLengthConstraints: values.typicalPostLength
                ? { min: values.typicalPostLength[0] * 5, max: values.typicalPostLength[1] * 5 }
                : prev.character.postLengthConstraints,
              replyLengthConstraints: values.typicalReplyLength
                ? { min: values.typicalReplyLength[0] * 5, max: values.typicalReplyLength[1] * 5 }
                : prev.character.replyLengthConstraints,
            }
          : prev.character,
      }))
      form.reset(values)
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to update behavior",
        variant: "destructive",
      })
    }
  }

  const onSubmit = async (values: z.infer<typeof linkedinAgentBehaviorSchema>) => {
    // If agent is running, show confirmation dialog
    if (agentData.status === "running") {
      setPendingValues(values)
      setShowRestartDialog(true)
      return
    }

    // For stopped/starting agents, apply settings directly
    await handleSubmit(values, "later")
  }

  return (
    <Form {...form}>
      <form className="flex flex-col gap-3 pr-2" onSubmit={form.handleSubmit(onSubmit)}>
        {isDisabledByAgency && (
          <div className="bg-muted/50 text-muted-foreground rounded-md border p-2 text-xs">
            You do not have permission to modify this agent's settings.
          </div>
        )}
        <AgentPendingSettingsBanner agentId={agentData.id} agentStatus={agentData.status} />

        {isAgentLimited && !isDisabledByAgency && (
          <div className="bg-muted/50 text-muted-foreground rounded-md border p-2 text-xs">
            This agent is engagement-only. Posting controls are disabled.
          </div>
        )}

        <Accordion type="multiple" defaultValue={["post"]} className="space-y-2">
          {/* Community Engagement - Full Access Feature (at the top) */}
          <CompactCommunityEngagementItem
            form={form}
            disabled={isAgentLimited || isDisabledByAgency}
            isFullAccess={!isAgentLimited}
            onSubmit={onSubmit}
          />

          <CompactSettingsItem
            form={form}
            name="postBehavior"
            sliderName="maxPostsPerWeek"
            icon={<MessageSquarePlusIcon className="size-3.5" />}
            label="Posts"
            disabled={isAgentLimited || isDisabledByAgency}
            isFullAccessFeature
            lengthControl={{
              name: "typicalPostLength",
              min: 50,
              max: 600,
              step: 10,
              unit: "words",
            }}
          />

          <CompactSettingsItem
            form={form}
            name="replyBehavior"
            sliderName="maxRepliesPerWeek"
            icon={<MessageCircleIcon className="size-3.5" />}
            label="Replies"
            disabled={isDisabledByAgency}
            maxValue={21}
            lengthControl={{
              name: "typicalReplyLength",
              min: 15,
              max: 200,
              step: 5,
              unit: "words",
            }}
          />

          <CompactSettingsItem
            form={form}
            name="reactionBehavior"
            sliderName="maxReactionsPerWeek"
            icon={<HeartIcon className="size-3.5" />}
            label="Reactions"
            disabled={isDisabledByAgency}
            maxValue={70}
          />

          <AccordionItem value="article-discovery" className="rounded-lg border">
            <AccordionTrigger
              className={`px-3 py-2.5 text-sm ${isAgentLimited || isDisabledByAgency ? "cursor-not-allowed opacity-50" : "hover:bg-muted/50"}`}
              disabled={isAgentLimited || isDisabledByAgency}
            >
              <div className="flex w-full items-center gap-2">
                <SearchIcon className="size-3.5" />
                <span className="font-medium">Article Discovery</span>
                <Badge
                  variant={!isAgentLimited ? "default" : "secondary"}
                  className="mr-2 ml-auto h-4 px-1.5 text-[10px]"
                >
                  Full Access
                </Badge>
              </div>
            </AccordionTrigger>
            <AccordionContent className="px-3 pb-4">
              <div className="space-y-3 rounded-md border p-3">
                {isAgentLimited ? (
                  <div className="bg-muted/50 text-muted-foreground rounded-md p-3 text-xs">
                    <p className="mb-2 font-medium">Article Discovery is a Full Access feature</p>
                    <p className="mb-2">
                      Automatically find and post about recent articles matching your search terms.
                    </p>
                    <a
                      href="/dashboard/settings/subscription"
                      className="text-primary hover:underline"
                    >
                      Upgrade to Full Access
                    </a>{" "}
                    to unlock this feature.
                  </div>
                ) : (
                  <>
                    <FormField
                      control={form.control}
                      name="articleDiscoveryEnabled"
                      render={({ field }) => (
                        <FormItem className="flex items-start justify-between gap-3">
                          <div className="space-y-1">
                            <FormLabel className="text-sm font-medium">
                              Enable Article Discovery
                            </FormLabel>
                            <FormDescription className="text-xs">
                              Automatically find and post about recent articles matching your search
                              terms.
                            </FormDescription>
                          </div>
                          <FormControl>
                            <Switch checked={field.value} onCheckedChange={field.onChange} />
                          </FormControl>
                        </FormItem>
                      )}
                    />

                    {form.watch("articleDiscoveryEnabled") && (
                      <>
                        <FormField
                          control={form.control}
                          name="articleDiscoverySearchTerms"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel className="text-sm font-medium">Search Terms</FormLabel>
                              <FormDescription className="mb-2 text-xs">
                                Enter keywords or topics to search for articles. Press Enter to add
                                each term.
                              </FormDescription>
                              <div className="space-y-2">
                                <div className="flex gap-2">
                                  <Input
                                    placeholder="e.g., cybersecurity, AI, blockchain"
                                    onKeyDown={(e) => {
                                      if (e.key === "Enter" && e.currentTarget.value.trim()) {
                                        e.preventDefault()
                                        const newTerm = e.currentTarget.value.trim()
                                        if (!field.value?.includes(newTerm)) {
                                          field.onChange([...(field.value || []), newTerm])
                                        }
                                        e.currentTarget.value = ""
                                      }
                                    }}
                                    className="text-sm"
                                  />
                                </div>
                                {field.value && field.value.length > 0 && (
                                  <div className="flex flex-wrap gap-2">
                                    {field.value.map((term, index) => (
                                      <Badge key={index} variant="secondary" className="text-xs">
                                        {term}
                                        <button
                                          type="button"
                                          onClick={() => {
                                            field.onChange(
                                              field.value?.filter((_, i) => i !== index),
                                            )
                                          }}
                                          className="hover:text-destructive ml-1.5"
                                        >
                                          <XIcon className="size-3" />
                                        </button>
                                      </Badge>
                                    ))}
                                  </div>
                                )}
                              </div>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <div className="grid grid-cols-2 gap-3">
                          <FormField
                            control={form.control}
                            name="articleDiscoveryMinHours"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel className="text-xs">Min Hours Ago</FormLabel>
                                <FormControl>
                                  <Input
                                    type="number"
                                    value={field.value || 2}
                                    onChange={(e) => field.onChange(parseInt(e.target.value) || 2)}
                                    min={1}
                                    max={48}
                                    className="h-8 text-xs"
                                  />
                                </FormControl>
                                <FormDescription className="text-[10px]">
                                  Minimum age of articles (hours)
                                </FormDescription>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                          <FormField
                            control={form.control}
                            name="articleDiscoveryMaxHours"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel className="text-xs">Max Hours Ago</FormLabel>
                                <FormControl>
                                  <Input
                                    type="number"
                                    value={field.value || 24}
                                    onChange={(e) => field.onChange(parseInt(e.target.value) || 24)}
                                    min={2}
                                    max={48}
                                    className="h-8 text-xs"
                                  />
                                </FormControl>
                                <FormDescription className="text-[10px]">
                                  Maximum age of articles (hours)
                                </FormDescription>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                        </div>

                        <Separator />

                        <FormField
                          control={form.control}
                          name="articleDiscoveryOnlyMode"
                          render={({ field }) => (
                            <FormItem className="flex items-start justify-between gap-3">
                              <div className="space-y-1">
                                <FormLabel className="text-sm font-medium">
                                  Only Discovery Mode
                                </FormLabel>
                                <FormDescription className="text-xs">
                                  When enabled, the agent will only create posts from discovered
                                  articles. When disabled, uses the ratio below.
                                </FormDescription>
                              </div>
                              <FormControl>
                                <Switch checked={field.value} onCheckedChange={field.onChange} />
                              </FormControl>
                            </FormItem>
                          )}
                        />

                        {!form.watch("articleDiscoveryOnlyMode") && (
                          <FormField
                            control={form.control}
                            name="articleDiscoveryRatio"
                            render={({ field }) => (
                              <FormItem>
                                <div className="mb-1 flex items-center justify-between">
                                  <FormLabel className="text-sm font-medium">
                                    Article Post Ratio
                                  </FormLabel>
                                  <span className="text-muted-foreground text-xs">
                                    {Math.round((field.value ?? 0.2) * 100)}%
                                  </span>
                                </div>
                                <FormControl>
                                  <Slider
                                    min={0}
                                    max={100}
                                    step={5}
                                    value={[(field.value ?? 0.2) * 100]}
                                    onValueChange={(value) => field.onChange(value[0] / 100)}
                                    className="h-1"
                                  />
                                </FormControl>
                                <FormDescription className="mt-1 text-xs">
                                  Probability that the next post will be article-based (1/5 = 20%
                                  default)
                                </FormDescription>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                        )}
                      </>
                    )}
                  </>
                )}
              </div>
            </AccordionContent>
          </AccordionItem>

          <LinkedInSearchAccordion />

          <AccordionItem value="knowledge-grounding" className="rounded-lg border">
            <AccordionTrigger
              className={`px-3 py-2.5 text-sm ${isDisabledByAgency ? "cursor-not-allowed opacity-50" : "hover:bg-muted/50"}`}
              disabled={isDisabledByAgency}
            >
              <div className="flex items-center gap-2">
                <BookOpenIcon className="size-3.5" />
                <span className="font-medium">Knowledge base</span>
              </div>
            </AccordionTrigger>
            <AccordionContent className="px-3 pb-4">
              <div className="space-y-3 rounded-md border p-3">
                <FormField
                  control={form.control}
                  name="knowledgeGroundingAutoEnabled"
                  render={({ field }) => (
                    <FormItem className="flex items-start justify-between gap-3">
                      <div className="space-y-1">
                        <FormLabel className="text-sm font-medium">Automated posts</FormLabel>
                        <FormDescription className="text-xs">
                          When enabled, scheduled LinkedIn posts pull approved snippets.
                        </FormDescription>
                      </div>
                      <FormControl>
                        <Switch
                          checked={field.value}
                          onCheckedChange={field.onChange}
                          disabled={isDisabledByAgency}
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="knowledgeGroundingAutoMode"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-muted-foreground text-xs uppercase">
                        Auto mode
                      </FormLabel>
                      <FormControl>
                        <RadioGroup
                          onValueChange={field.onChange}
                          value={field.value}
                          className="flex flex-col gap-2"
                          disabled={!autoGroundingEnabled || isDisabledByAgency}
                        >
                          <FormItem className="flex items-start gap-2 rounded-md border p-2">
                            <FormControl>
                              <RadioGroupItem
                                value="loose"
                                disabled={!autoGroundingEnabled || isDisabledByAgency}
                              />
                            </FormControl>
                            <div className="space-y-1">
                              <FormLabel className="text-sm font-medium">Flexible</FormLabel>
                              <FormDescription className="text-xs">
                                Prefer knowledge base; fall back to persona context if needed.
                              </FormDescription>
                            </div>
                          </FormItem>
                          <FormItem className="flex items-start gap-2 rounded-md border p-2">
                            <FormControl>
                              <RadioGroupItem
                                value="strict"
                                disabled={!autoGroundingEnabled || isDisabledByAgency}
                              />
                            </FormControl>
                            <div className="space-y-1">
                              <FormLabel className="text-sm font-medium">Strict</FormLabel>
                              <FormDescription className="text-xs">
                                Use only approved knowledge base facts; stop if no match.
                              </FormDescription>
                            </div>
                          </FormItem>
                        </RadioGroup>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </AccordionContent>
          </AccordionItem>
        </Accordion>

        <Button
          type="submit"
          size="sm"
          disabled={!form.formState.isDirty || isDisabledByAgency || form.formState.isSubmitting}
          loading={form.formState.isSubmitting}
          className="w-full flex-shrink-0"
        >
          Update behavior
        </Button>
      </form>

      <AlertDialog open={showRestartDialog} onOpenChange={setShowRestartDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Agent is Running</AlertDialogTitle>
            <AlertDialogDescription>
              Your agent is currently running. You can either restart it now to apply the changes
              immediately, or queue the changes to apply on the next agent start.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel
              onClick={() => {
                setShowRestartDialog(false)
                setPendingValues(null)
              }}
            >
              Cancel
            </AlertDialogCancel>
            <Button
              variant="outline"
              onClick={async () => {
                if (pendingValues) {
                  setShowRestartDialog(false)
                  await handleSubmit(pendingValues, "later")
                  setPendingValues(null)
                }
              }}
            >
              Apply Later
            </Button>
            <AlertDialogAction
              onClick={async () => {
                if (pendingValues) {
                  setShowRestartDialog(false)
                  await handleSubmit(pendingValues, "now")
                  setPendingValues(null)
                }
              }}
            >
              Restart Now
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Form>
  )
}

interface CompactSettingsItemProps {
  form: UseFormReturn<z.infer<typeof linkedinAgentBehaviorSchema>>
  name: keyof z.infer<typeof linkedinAgentBehaviorSchema>
  sliderName: keyof z.infer<typeof linkedinAgentBehaviorSchema>
  icon: React.ReactNode
  label: string
  disabled?: boolean
  isFullAccessFeature?: boolean
  maxValue?: number
  lengthControl?: {
    name: "typicalPostLength" | "typicalReplyLength"
    min: number
    max: number
    step: number
    unit: string
  }
}

const CompactSettingsItem = ({
  form,
  name,
  sliderName,
  icon,
  label,
  disabled = false,
  isFullAccessFeature = false,
  maxValue = 7,
  lengthControl,
}: CompactSettingsItemProps) => {
  return (
    <AccordionItem value={name} className="rounded-lg border">
      <AccordionTrigger
        className={`px-3 py-2.5 text-sm ${disabled ? "cursor-not-allowed opacity-50" : "hover:bg-muted/50"}`}
        disabled={disabled}
      >
        <div className="flex w-full items-center gap-2">
          {icon}
          <span className="font-medium">{label}</span>
          {isFullAccessFeature && (
            <Badge
              variant={!disabled ? "default" : "secondary"}
              className="mr-2 ml-auto h-4 px-1.5 text-[10px]"
            >
              Full Access
            </Badge>
          )}
        </div>
      </AccordionTrigger>
      <AccordionContent className="px-3 pb-4">
        <div className="space-y-4">
          <FormField
            control={form.control}
            name={name}
            render={({ field }) => (
              <FormItem>
                <FormControl>
                  <div className="bg-muted/30 grid grid-cols-2 gap-2 rounded-lg p-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className={`col-span-2 h-8 px-2 text-xs transition-[background-color,transform,box-shadow] duration-150 sm:px-3 ${
                        field.value === "auto"
                          ? "!bg-foreground !text-background hover:!bg-foreground/90"
                          : "hover:bg-muted"
                      }`}
                      onClick={() => field.onChange("auto")}
                      disabled={disabled}
                    >
                      <BotIcon className="mr-1.5 hidden size-3.5 sm:inline-block" />
                      <span>Auto</span>
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className={`h-8 flex-1 px-2 text-xs transition-[background-color,transform,box-shadow] duration-150 sm:px-3 ${
                        field.value === "approval"
                          ? "!bg-foreground !text-background hover:!bg-foreground/90"
                          : "hover:bg-muted"
                      }`}
                      onClick={() => field.onChange("approval")}
                      disabled={disabled}
                    >
                      <CheckCircleIcon className="mr-1.5 hidden size-3.5 sm:inline-block" />
                      <span>Approval</span>
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className={`h-8 flex-1 px-2 text-xs transition-[background-color,transform,box-shadow] duration-150 sm:px-3 ${
                        field.value === "disabled"
                          ? "!bg-foreground !text-background hover:!bg-foreground/90"
                          : "hover:bg-muted"
                      }`}
                      onClick={() => field.onChange("disabled")}
                      disabled={disabled}
                    >
                      <XSquareIcon className="mr-1.5 hidden size-3.5 sm:inline-block" />
                      <span>Off</span>
                    </Button>
                  </div>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name={sliderName}
            render={({ field }) => (
              <FormItem>
                <div className="mb-1 flex items-center justify-between">
                  <FormLabel className="text-xs">Max/week</FormLabel>
                  <span className="text-muted-foreground text-xs">{field.value}</span>
                </div>
                <FormControl>
                  <Slider
                    min={1}
                    max={maxValue}
                    step={1}
                    value={[field.value as number]}
                    onValueChange={(value) => field.onChange(value[0])}
                    disabled={disabled}
                    className="h-1"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          {lengthControl && (
            <FormField
              control={form.control}
              name={lengthControl.name}
              render={({ field }) => (
                <FormItem className="flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <FormLabel className="flex items-center gap-1.5 text-xs">
                      <RulerIcon className="text-muted-foreground size-3" />
                      Post Length ({lengthControl.unit})
                    </FormLabel>
                    <span className="text-muted-foreground text-xs">
                      {field.value
                        ? `${field.value[0]}-${field.value[1]}`
                        : `${lengthControl.min}-${lengthControl.max}`}
                    </span>
                  </div>
                  <FormControl>
                    <Slider
                      min={lengthControl.min}
                      max={lengthControl.max}
                      step={lengthControl.step}
                      minStepsBetweenThumbs={1}
                      twoThumbs
                      value={
                        field.value
                          ? [field.value[0], field.value[1]]
                          : [lengthControl.min, lengthControl.max]
                      }
                      onValueChange={(value) => {
                        field.onChange([value[0], value[1]])
                      }}
                      disabled={disabled}
                      className="h-1"
                    />
                  </FormControl>
                  <FormMessage />
                  <div className="flex flex-col rounded-md border p-2 pb-4">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-muted-foreground text-xs">Post preview</p>
                      <div className="flex items-center gap-3 text-xs">
                        <span className="text-muted-foreground/75 flex items-center gap-1.5">
                          <div className="bg-muted-foreground/75 h-1.5 w-1.5 rounded-full" />{" "}
                          Maximum
                        </span>
                        <span className="flex items-center gap-1.5">
                          <div className="bg-foreground h-1.5 w-1.5 rounded-full" /> Minimum
                        </span>
                      </div>
                    </div>
                    <Separator className="my-2" />
                    {/* for box positioning */}
                    <div className="relative max-h-32 overflow-auto">
                      <p className="pointer-events-none text-xs break-words whitespace-pre-wrap opacity-0 select-none">
                        Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod
                        tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam,
                        quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo
                        consequat. Duis aute irure dolor in reprehenderit in voluptate
                      </p>
                      <div className="absolute top-0 right-0 left-0 text-xs break-words whitespace-pre-wrap">
                        {field.value
                          ? loremIpsumUpTo(field.value[0], field.value[1])
                          : loremIpsumUpTo(lengthControl.min, lengthControl.max)}
                      </div>
                    </div>
                  </div>
                </FormItem>
              )}
            />
          )}
        </div>
      </AccordionContent>
    </AccordionItem>
  )
}

interface CompactCommunityEngagementItemProps {
  form: UseFormReturn<z.infer<typeof linkedinAgentBehaviorSchema>>
  disabled: boolean
  isFullAccess: boolean
  onSubmit: (values: z.infer<typeof linkedinAgentBehaviorSchema>) => Promise<void>
}

const CompactCommunityEngagementItem = ({
  form,
  disabled,
  isFullAccess,
  onSubmit,
}: CompactCommunityEngagementItemProps) => {
  const isEnabled = form.watch("communityLikeEnabled")

  return (
    <AccordionItem value="community" className="rounded-lg border">
      <AccordionTrigger
        className={`px-3 py-2.5 text-sm ${disabled ? "cursor-not-allowed opacity-50" : "hover:bg-muted/50"}`}
        disabled={disabled}
      >
        <div className="flex w-full items-center gap-2">
          <Users className="size-3.5" />
          <span className="font-medium">Community</span>
          <Badge
            variant={isFullAccess ? "default" : "secondary"}
            className="mr-2 ml-auto h-4 px-1.5 text-[10px]"
          >
            Full Access
          </Badge>
        </div>
      </AccordionTrigger>
      <AccordionContent className="px-3 pb-4">
        <div className="space-y-3">
          {!isFullAccess && (
            <div className="bg-muted/50 text-muted-foreground rounded-md p-2 text-xs">
              <a href="/dashboard/settings/subscription" className="text-primary hover:underline">
                Upgrade to Full Access
              </a>{" "}
              to enable community engagement
            </div>
          )}

          {isFullAccess && (
            <>
              {/* Enable/Disable Toggle */}
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label htmlFor="community-toggle-linkedin" className="text-xs font-medium">
                    Enable Community
                  </Label>
                  <p className="text-muted-foreground text-[10px]">
                    Auto-react to posts from other pro agents
                  </p>
                </div>
                <FormField
                  control={form.control}
                  name="communityLikeEnabled"
                  render={({ field }) => (
                    <FormItem>
                      <FormControl>
                        <Switch
                          id="community-toggle-linkedin"
                          checked={field.value || false}
                          onCheckedChange={(checked) => {
                            field.onChange(checked)
                            // Auto-submit when toggling community engagement
                            form.handleSubmit(onSubmit)()
                          }}
                          disabled={disabled}
                          className="scale-90"
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />
              </div>

              {isEnabled && (
                <>
                  {/* Engagement Rate Slider */}
                  <FormField
                    control={form.control}
                    name="communityEngagementRate"
                    render={({ field }) => (
                      <FormItem>
                        <div className="mb-1 flex items-center justify-between">
                          <FormLabel className="text-xs">Engagement Rate</FormLabel>
                          <span className="text-muted-foreground text-xs">
                            {Math.round((field.value || 0.3) * 100)}%
                          </span>
                        </div>
                        <FormControl>
                          <Slider
                            min={10}
                            max={50}
                            step={5}
                            value={[(field.value || 0.3) * 100]}
                            onValueChange={(value) => field.onChange(value[0] / 100)}
                            disabled={disabled}
                            className="h-1"
                          />
                        </FormControl>
                        <p className="text-muted-foreground mt-1 text-[10px]">
                          Percentage of community posts to engage
                        </p>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  {/* Delay Range */}
                  <div className="space-y-1.5">
                    <Label className="text-xs">Engagement Delay</Label>
                    <div className="grid grid-cols-2 gap-2">
                      <FormField
                        control={form.control}
                        name="communityDelayMinMinutes"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="text-muted-foreground text-[10px]">
                              Min (minutes)
                            </FormLabel>
                            <FormControl>
                              <Input
                                type="number"
                                value={field.value || 2}
                                onChange={(e) => field.onChange(parseInt(e.target.value))}
                                min={2}
                                max={30}
                                disabled={disabled}
                                className="h-7 text-xs"
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="communityDelayMaxMinutes"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="text-muted-foreground text-[10px]">
                              Max (minutes)
                            </FormLabel>
                            <FormControl>
                              <Input
                                type="number"
                                value={field.value || 15}
                                onChange={(e) => field.onChange(parseInt(e.target.value))}
                                min={5}
                                max={60}
                                disabled={disabled}
                                className="h-7 text-xs"
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                    <p className="text-muted-foreground text-[10px]">
                      Random delay before engaging
                    </p>
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </AccordionContent>
    </AccordionItem>
  )
}

const LinkedInSearchAccordion = () => {
  const { agentData } = useAgentAnalytics()
  const [newKeyword, setNewKeyword] = useState("")
  const [newSortBy, setNewSortBy] = useState<"recent" | "relevant">("recent")
  const [scrapingKeywordId, setScrapingKeywordId] = useState<string | null>(null)

  const utils = trpc.useUtils()

  // Fetch keywords
  const { data: keywords, isLoading: keywordsLoading } = trpc.linkedin.getKeywords.useQuery()

  // Mutations
  const addKeywordMutation = trpc.linkedin.addKeyword.useMutation({
    onSuccess: () => {
      toast({ title: "Keyword added", description: "New search keyword has been added" })
      setNewKeyword("")
      utils.linkedin.getKeywords.invalidate()
    },
    onError: (error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" })
    },
  })

  const deleteKeywordMutation = trpc.linkedin.deleteKeyword.useMutation({
    onSuccess: () => {
      toast({ title: "Keyword removed", description: "Search keyword has been removed" })
      utils.linkedin.getKeywords.invalidate()
    },
    onError: (error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" })
    },
  })

  const updateKeywordMutation = trpc.linkedin.updateKeyword.useMutation({
    onSuccess: () => {
      utils.linkedin.getKeywords.invalidate()
    },
    onError: (error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" })
    },
  })

  const generateKeywordsMutation = trpc.linkedin.generateKeywordsForAgent.useMutation({
    onSuccess: (data) => {
      toast({
        title: "Keywords generated",
        description: `Generated ${data.keywords.length} search keywords`,
      })
      utils.linkedin.getKeywords.invalidate()
    },
    onError: (error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" })
    },
  })

  const triggerScrapeMutation = trpc.linkedin.triggerScrape.useMutation({
    onSuccess: (data) => {
      toast({
        title: "Scrape completed",
        description: `Found ${data.postsInserted} new posts`,
      })
      utils.linkedin.getKeywords.invalidate()
      setScrapingKeywordId(null)
    },
    onError: (error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" })
      setScrapingKeywordId(null)
    },
  })

  const handleAddKeyword = () => {
    if (newKeyword.trim()) {
      addKeywordMutation.mutate({ keyword: newKeyword.trim(), sortBy: newSortBy })
    }
  }

  const handleGenerateKeywords = () => {
    if (!agentData.character?.bio || agentData.character.bio.length === 0) {
      toast({
        title: "Cannot generate keywords",
        description: "Agent needs a bio/description to generate keywords",
        variant: "destructive",
      })
      return
    }
    const bioText = Array.isArray(agentData.character.bio)
      ? agentData.character.bio.join(" ")
      : agentData.character.bio
    generateKeywordsMutation.mutate({
      agentId: agentData.id,
      description: bioText,
    })
  }

  return (
    <AccordionItem value="linkedin-search" className="rounded-lg border">
      <AccordionTrigger className="hover:bg-muted/50 px-3 py-2.5 text-sm">
        <div className="flex items-center gap-2">
          <GlobeIcon className="size-3.5" />
          <span className="font-medium">LinkedIn Search</span>
        </div>
      </AccordionTrigger>
      <AccordionContent className="px-3 pb-4">
        <div className="space-y-3 rounded-md border p-3">
          <div className="space-y-1">
            <Label className="text-sm font-medium">Search Keywords</Label>
            <p className="text-muted-foreground text-xs">
              Monitor LinkedIn for posts matching these keywords
            </p>
          </div>

          {/* Add Keyword Input */}
          <div className="flex gap-2">
            <Input
              placeholder="Enter keyword..."
              value={newKeyword}
              onChange={(e) => setNewKeyword(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && newKeyword.trim()) {
                  e.preventDefault()
                  handleAddKeyword()
                }
              }}
              className="flex-1 text-sm"
            />
            <Select
              value={newSortBy}
              onValueChange={(v) => setNewSortBy(v as "recent" | "relevant")}
            >
              <SelectTrigger className="w-[100px] text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="recent">Recent</SelectItem>
                <SelectItem value="relevant">Relevant</SelectItem>
              </SelectContent>
            </Select>
            <Button
              type="button"
              size="icon"
              variant="outline"
              onClick={handleAddKeyword}
              disabled={!newKeyword.trim() || addKeywordMutation.isPending}
              className="shrink-0"
            >
              {addKeywordMutation.isPending ? (
                <Loader2Icon className="size-4 animate-spin" />
              ) : (
                <PlusIcon className="size-4" />
              )}
            </Button>
          </div>

          {/* Generate from Agent Button */}
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="w-full"
            onClick={handleGenerateKeywords}
            disabled={generateKeywordsMutation.isPending}
          >
            {generateKeywordsMutation.isPending ? (
              <Loader2Icon className="mr-2 size-3.5 animate-spin" />
            ) : (
              <SparklesIcon className="mr-2 size-3.5" />
            )}
            Generate from Agent Profile
          </Button>

          {/* Keywords List */}
          {keywordsLoading ? (
            <div className="text-muted-foreground py-4 text-center text-xs">
              Loading keywords...
            </div>
          ) : keywords && keywords.length > 0 ? (
            <div className="space-y-2">
              {keywords.map((keyword) => (
                <div
                  key={keyword.id}
                  className="bg-muted/30 flex items-center justify-between gap-2 rounded-md p-2"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{keyword.keywords}</p>
                    <p className="text-muted-foreground text-[10px]">
                      {keyword.lastScrapedAt
                        ? `Last: ${formatDistanceToNow(new Date(keyword.lastScrapedAt), { addSuffix: true })}`
                        : "Not scraped yet"}
                      {" · "}
                      {keyword.totalPostsScraped} posts
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <Select
                      value={keyword.sortBy || "recent"}
                      onValueChange={(v) =>
                        updateKeywordMutation.mutate({
                          keywordSearchId: keyword.id,
                          sortBy: v as "recent" | "relevant",
                        })
                      }
                    >
                      <SelectTrigger className="h-7 w-[80px] text-[10px]">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="recent">Recent</SelectItem>
                        <SelectItem value="relevant">Relevant</SelectItem>
                      </SelectContent>
                    </Select>
                    <Switch
                      checked={keyword.isActive}
                      onCheckedChange={(checked) =>
                        updateKeywordMutation.mutate({
                          keywordSearchId: keyword.id,
                          isActive: checked,
                        })
                      }
                      className="scale-75"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-7"
                      onClick={() => {
                        setScrapingKeywordId(keyword.id)
                        triggerScrapeMutation.mutate({ keywordSearchId: keyword.id })
                      }}
                      disabled={!keyword.isActive || scrapingKeywordId !== null}
                    >
                      {scrapingKeywordId === keyword.id ? (
                        <Loader2Icon className="size-3.5 animate-spin" />
                      ) : (
                        <RefreshCwIcon className="size-3.5" />
                      )}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="text-destructive hover:text-destructive size-7"
                      onClick={() => deleteKeywordMutation.mutate({ keywordSearchId: keyword.id })}
                      disabled={deleteKeywordMutation.isPending}
                    >
                      <TrashIcon className="size-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-muted-foreground py-4 text-center text-xs">
              No keywords configured yet
            </div>
          )}

          <Separator />

          <p className="text-muted-foreground text-[10px]">
            Keywords are automatically scraped every hour. Posts are stored in a shared pool for
            engagement opportunities.
          </p>
        </div>
      </AccordionContent>
    </AccordionItem>
  )
}
