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
import { Separator } from "@/components/ui/separator"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import { useAgentStatus } from "@/context/agent-status/agent-status-provider"
import { trpc } from "@/lib/trpc/react"
import { twitterAgentBehaviorSchema } from "@/schemas/analytics/agent-settings-schema"
import { toast } from "@/utils/toast"
import { TwitterAgentSettings } from "@squib/db"
import {
  BookOpenIcon,
  BotIcon,
  CheckCircleIcon,
  HeartIcon,
  MailIcon,
  MessageCircleReply,
  MessageSquarePlusIcon,
  MessageSquareQuoteIcon,
  MessagesSquareIcon,
  RepeatIcon,
  RulerIcon,
  SearchIcon,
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

type TwitterSettingsWithGrounding = TwitterAgentSettings & {
  knowledgeGrounding?: {
    auto?: { enabled?: boolean; mode?: "loose" | "strict" }
  }
}

export const TwitterAgentBehaviorFormCompact = () => {
  const { agentData, setAgentData } = useAgentAnalytics()
  const { user } = useAgentStatus()
  const settings = agentData.settings?.settings as TwitterSettingsWithGrounding
  const character = agentData.character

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

  // Get current length constraints from character or use defaults
  // Character constraints are stored in CHARACTERS, but form expects WORDS (divide by 5)
  const currentPostLength = character?.postLengthConstraints
    ? ([
        Math.round(character.postLengthConstraints.min / 5),
        Math.round(character.postLengthConstraints.max / 5),
      ] as [number, number])
    : ([15, 45] as [number, number])

  const currentReplyLength = character?.replyLengthConstraints
    ? ([
        Math.round(character.replyLengthConstraints.min / 5),
        Math.round(character.replyLengthConstraints.max / 5),
      ] as [number, number])
    : ([10, 30] as [number, number])

  const knowledgeGrounding = settings.knowledgeGrounding ?? {}
  const autoGrounding = knowledgeGrounding.auto ?? { enabled: true, mode: "loose" as const }

  const form = useForm<z.infer<typeof twitterAgentBehaviorSchema>>({
    defaultValues: {
      postBehavior: settings.postBehavior,
      maxPostsPerWeek: settings.maxPostsPerWeek,
      replyBehavior: settings.replyBehavior,
      maxRepliesPerWeek: settings.maxRepliesPerWeek,
      repostBehavior: settings.repostBehavior,
      maxRepostsPerWeek: settings.maxRepostsPerWeek,
      likeBehavior: settings.likeBehavior,
      maxLikesPerWeek: settings.maxLikesPerWeek,
      quoteBehavior: settings.quoteBehavior,
      maxQuotesPerWeek: settings.maxQuotesPerWeek,
      canPostImages: (settings as any).canPostImages ?? true,
      typicalPostLength: currentPostLength,
      typicalReplyLength: currentReplyLength,
      communityLikeEnabled: (settings as any).communityLikeEnabled || false,
      communityEngagementRate: (settings as any).communityEngagementRate || 0.3,
      communityDelayMinMinutes: (settings as any).communityDelayMinMinutes || 1,
      communityDelayMaxMinutes: (settings as any).communityDelayMaxMinutes || 10,
      replyRate: (settings as any).replyRate || 1.0,
      minConfidence: (settings as any).minConfidence || 0.6,
      dailyReplyCap: (settings as any).dailyReplyCap || 50,
      dmBehavior: (settings as any).dmBehavior || "disabled",
      maxDmsPerDay: (settings as any).maxDmsPerDay || 10,
      maxDmsPerWeek: (settings as any).maxDmsPerWeek || 50,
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
    typeof twitterAgentBehaviorSchema
  > | null>(null)
  const utils = trpc.useUtils()

  const handleSubmit = async (
    values: z.infer<typeof twitterAgentBehaviorSchema>,
    restartPreference: "now" | "later",
  ) => {
    const { knowledgeGroundingAutoEnabled, knowledgeGroundingAutoMode, ...restValues } = values

    try {
      const result = await utils.client.agentSettings.updateSettings.mutate({
        agentId: agentData.id,
        settingsType: "twitter",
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
            ...prev.settings!.settings,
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

  const onSubmit = async (values: z.infer<typeof twitterAgentBehaviorSchema>) => {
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
      <AgentPendingSettingsBanner agentId={agentData.id} agentStatus={agentData.status} />

      <form className="flex flex-col gap-3 pr-2" onSubmit={form.handleSubmit(onSubmit)}>
        {isDisabledByAgency && (
          <div className="bg-muted/50 text-muted-foreground rounded-md border p-2 text-xs">
            You do not have permission to modify this agent's settings.
          </div>
        )}

        {isAgentLimited && !isDisabledByAgency && (
          <div className="bg-muted/50 text-muted-foreground rounded-md border p-2 text-xs">
            This agent is engagement-only. Posting and quoting controls are disabled.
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
              min: 8,
              max: 56,
              step: 2,
              unit: "words",
            }}
          />

          <CompactSettingsItem
            form={form}
            name="replyBehavior"
            sliderName="maxRepliesPerWeek"
            icon={<MessagesSquareIcon className="size-3.5" />}
            label="Replies"
            disabled={isDisabledByAgency}
            lengthControl={{
              name: "typicalReplyLength",
              min: 8,
              max: 56,
              step: 2,
              unit: "words",
            }}
          />

          {/* Auto-Reply Frequency Settings */}
          <CompactAutoReplyFrequencyItem
            form={form}
            disabled={isDisabledByAgency}
            isAgentLimited={isAgentLimited}
          />

          <CompactSettingsItem
            form={form}
            name="repostBehavior"
            sliderName="maxRepostsPerWeek"
            icon={<RepeatIcon className="size-3.5" />}
            label="Reposts"
            disabled={isDisabledByAgency}
          />

          <CompactSettingsItem
            form={form}
            name="likeBehavior"
            sliderName="maxLikesPerWeek"
            icon={<HeartIcon className="size-3.5" />}
            label="Likes"
            disabled={isDisabledByAgency}
          />

          <CompactSettingsItem
            form={form}
            name="quoteBehavior"
            sliderName="maxQuotesPerWeek"
            icon={<MessageSquareQuoteIcon className="size-3.5" />}
            label="Quotes"
            disabled={isAgentLimited || isDisabledByAgency}
            isFullAccessFeature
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

          <AccordionItem value="dmBehavior" className="rounded-lg border">
            <AccordionTrigger
              className={`px-3 py-2.5 text-sm ${isAgentLimited || isDisabledByAgency ? "cursor-not-allowed opacity-50" : "hover:bg-muted/50"}`}
              disabled={isAgentLimited || isDisabledByAgency}
            >
              <div className="flex w-full items-center gap-2">
                <MailIcon className="size-3.5" />
                <span className="font-medium">Direct Messages</span>
                <Badge
                  variant={!isAgentLimited ? "default" : "secondary"}
                  className="mr-2 ml-auto h-4 px-1.5 text-[10px]"
                >
                  Full Access
                </Badge>
              </div>
            </AccordionTrigger>
            <AccordionContent className="px-3 pb-4">
              <div className="space-y-4">
                {isAgentLimited ? (
                  <div className="bg-muted/50 text-muted-foreground rounded-md p-3 text-xs">
                    <p className="mb-2 font-medium">Direct Messages is a Full Access feature</p>
                    <p className="mb-2">
                      Send automated DMs to engage with your audience and build relationships.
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
                      name="dmBehavior"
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
                                disabled={isDisabledByAgency}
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
                                disabled={isDisabledByAgency}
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
                                disabled={isDisabledByAgency}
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

                    {form.watch("dmBehavior") !== "disabled" && (
                      <>
                        <FormField
                          control={form.control}
                          name="maxDmsPerDay"
                          render={({ field }) => (
                            <FormItem>
                              <div className="mb-1 flex items-center justify-between">
                                <FormLabel className="text-xs">Max DMs per day</FormLabel>
                                <span className="text-muted-foreground text-xs">
                                  {field.value || 10}
                                </span>
                              </div>
                              <FormControl>
                                <Slider
                                  min={1}
                                  max={50}
                                  step={1}
                                  value={[field.value || 10]}
                                  onValueChange={(value) => field.onChange(value[0])}
                                  disabled={isDisabledByAgency}
                                  className="h-1"
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={form.control}
                          name="maxDmsPerWeek"
                          render={({ field }) => (
                            <FormItem>
                              <div className="mb-1 flex items-center justify-between">
                                <FormLabel className="text-xs">Max DMs per week</FormLabel>
                                <span className="text-muted-foreground text-xs">
                                  {field.value || 50}
                                </span>
                              </div>
                              <FormControl>
                                <Slider
                                  min={1}
                                  max={200}
                                  step={1}
                                  value={[field.value || 50]}
                                  onValueChange={(value) => field.onChange(value[0])}
                                  disabled={isDisabledByAgency}
                                  className="h-1"
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </>
                    )}
                  </>
                )}
              </div>
            </AccordionContent>
          </AccordionItem>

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
                          When enabled, scheduled and rule-based posts pull from the knowledge base.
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
  form: UseFormReturn<z.infer<typeof twitterAgentBehaviorSchema>>
  name: keyof z.infer<typeof twitterAgentBehaviorSchema>
  sliderName: keyof z.infer<typeof twitterAgentBehaviorSchema>
  icon: React.ReactNode
  label: string
  disabled?: boolean
  isFullAccessFeature?: boolean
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
                    max={126}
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
                      {lengthControl.name === "typicalPostLength" ? "Post" : "Reply"} Length (
                      {lengthControl.unit})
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
                      <p className="text-muted-foreground text-xs">
                        {lengthControl.name === "typicalPostLength" ? "Post" : "Reply"} preview
                      </p>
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
  form: UseFormReturn<z.infer<typeof twitterAgentBehaviorSchema>>
  disabled: boolean
  isFullAccess: boolean
  onSubmit: (values: z.infer<typeof twitterAgentBehaviorSchema>) => Promise<void>
}

interface CompactAutoReplyFrequencyItemProps {
  form: UseFormReturn<z.infer<typeof twitterAgentBehaviorSchema>>
  disabled: boolean
  isAgentLimited: boolean
}

const CompactAutoReplyFrequencyItem = ({
  form,
  disabled,
  isAgentLimited,
}: CompactAutoReplyFrequencyItemProps) => {
  const replyBehavior = form.watch("replyBehavior")
  const isReplyEnabled = replyBehavior !== "disabled"

  return (
    <AccordionItem value="auto-reply-frequency" className="rounded-lg border">
      <AccordionTrigger
        className={`px-3 py-2.5 text-sm ${isAgentLimited || disabled ? "cursor-not-allowed opacity-50" : "hover:bg-muted/50"}`}
        disabled={isAgentLimited || disabled}
      >
        <div className="flex w-full items-center gap-2">
          <MessageCircleReply className="size-3.5" />
          <span className="font-medium">Auto-reply frequency</span>
          <Badge
            variant={!isAgentLimited ? "default" : "secondary"}
            className="mr-2 ml-auto h-4 px-1.5 text-[10px]"
          >
            Full Access
          </Badge>
        </div>
      </AccordionTrigger>
      <AccordionContent className="px-3 pb-4">
        <div className="space-y-4">
          {isAgentLimited ? (
            <div className="bg-muted/50 text-muted-foreground rounded-md p-3 text-xs">
              <p className="mb-2 font-medium">Auto-reply frequency is a Full Access feature</p>
              <p className="mb-2">
                Configure automated reply frequency, confidence thresholds, and daily caps.
              </p>
              <a href="/dashboard/settings/subscription" className="text-primary hover:underline">
                Upgrade to Full Access
              </a>{" "}
              to unlock this feature.
            </div>
          ) : !isReplyEnabled ? (
            <div className="bg-muted/50 text-muted-foreground rounded-md border p-2 text-xs">
              Enable Replies above to configure auto-reply frequency
            </div>
          ) : null}

          {!isAgentLimited && isReplyEnabled && (
            <>
              {/* Reply Rate Slider */}
              <FormField
                control={form.control}
                name="replyRate"
                render={({ field }) => (
                  <FormItem>
                    <div className="mb-1 flex items-center justify-between">
                      <FormLabel className="text-xs">Reply rate</FormLabel>
                      <span className="text-muted-foreground text-xs">
                        {Math.round((field.value || 1.0) * 100)}%
                      </span>
                    </div>
                    <FormControl>
                      <Slider
                        min={0}
                        max={100}
                        step={5}
                        value={[(field.value || 1.0) * 100]}
                        onValueChange={(value) => field.onChange(value[0] / 100)}
                        disabled={disabled}
                        className="h-1"
                      />
                    </FormControl>
                    <FormDescription className="text-[10px]">
                      Percentage of qualifying replies the agent will respond to
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Min Confidence Slider */}
              <FormField
                control={form.control}
                name="minConfidence"
                render={({ field }) => (
                  <FormItem>
                    <div className="mb-1 flex items-center justify-between">
                      <FormLabel className="text-xs">Min confidence</FormLabel>
                      <span className="text-muted-foreground text-xs">
                        {Math.round((field.value || 0.6) * 100)}%
                      </span>
                    </div>
                    <FormControl>
                      <Slider
                        min={0}
                        max={100}
                        step={5}
                        value={[(field.value || 0.6) * 100]}
                        onValueChange={(value) => field.onChange(value[0] / 100)}
                        disabled={disabled}
                        className="h-1"
                      />
                    </FormControl>
                    <FormDescription className="text-[10px]">
                      Minimum topic similarity threshold for auto-reply (higher = more relevant)
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Daily Reply Cap Input */}
              <FormField
                control={form.control}
                name="dailyReplyCap"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs">Daily reply cap</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        value={field.value || 50}
                        onChange={(e) => field.onChange(parseInt(e.target.value) || 50)}
                        min={1}
                        max={200}
                        disabled={disabled}
                        className="h-8 text-xs"
                      />
                    </FormControl>
                    <FormDescription className="text-[10px]">
                      Maximum number of auto-replies per day (agent-wide)
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Info Box */}
              <div className="text-muted-foreground rounded-md border border-blue-500/20 bg-blue-500/10 p-2 text-xs">
                <p className="text-[10px] leading-relaxed">
                  The system monitors replies to your agent's posts and automatically responds based
                  on topic relevance, spam detection, and these frequency controls.
                </p>
              </div>
            </>
          )}
        </div>
      </AccordionContent>
    </AccordionItem>
  )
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
                  <Label htmlFor="community-toggle" className="text-xs font-medium">
                    Enable Community
                  </Label>
                  <p className="text-muted-foreground text-[10px]">
                    Auto-like posts from other pro agents
                  </p>
                </div>
                <FormField
                  control={form.control}
                  name="communityLikeEnabled"
                  render={({ field }) => (
                    <FormItem>
                      <FormControl>
                        <Switch
                          id="community-toggle"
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
                                value={field.value || 1}
                                onChange={(e) => field.onChange(parseInt(e.target.value))}
                                min={1}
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
                                value={field.value || 10}
                                onChange={(e) => field.onChange(parseInt(e.target.value))}
                                min={2}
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
