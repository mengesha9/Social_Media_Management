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
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import { useAgentStatus } from "@/context/agent-status/agent-status-provider"
import { trpc } from "@/lib/trpc/react"
import { redditAgentBehaviorSchema } from "@/schemas/analytics/agent-settings-schema"
import { toast } from "@/utils/toast"
import { type RedditAgentSettings } from "@squib/db"
import {
  BotIcon,
  CheckCircleIcon,
  CompassIcon,
  MessageSquareIcon,
  MessageSquarePlusIcon,
  SearchIcon,
  ThumbsUpIcon,
  Users,
  XIcon,
  XSquareIcon,
} from "lucide-react"
import React, { useState } from "react"
import { useForm, UseFormReturn } from "react-hook-form"
import z from "zod"
import { useAgentAnalytics } from "../../analytics-provider"
import { RedditSubredditControls } from "../timeline/filters/reddit-subreddit-controls"

export const RedditAgentBehaviorFormCompact = () => {
  const { agentData, setAgentData } = useAgentAnalytics()
  const { user } = useAgentStatus()
  const settings = agentData.settings?.settings as RedditAgentSettings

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

  const form = useForm<z.infer<typeof redditAgentBehaviorSchema>>({
    defaultValues: {
      postBehavior: settings?.postBehavior || "approval",
      maxPostsPerWeek: settings?.maxPostsPerWeek || 7,
      commentBehavior: settings?.commentBehavior || "approval",
      maxCommentsPerWeek: settings?.maxCommentsPerWeek || 21,
      upvoteBehavior: settings?.upvoteBehavior || "approval",
      maxUpvotesPerWeek: settings?.maxUpvotesPerWeek || 70,
      communityUpvoteEnabled: (settings as any)?.communityUpvoteEnabled || false,
      communityEngagementRate: (settings as any)?.communityEngagementRate || 0.3,
      communityDelayMinMinutes: (settings as any)?.communityDelayMinMinutes || 2,
      communityDelayMaxMinutes: (settings as any)?.communityDelayMaxMinutes || 15,
      articleDiscoveryEnabled: (settings as any)?.articleDiscoveryEnabled || false,
      articleDiscoverySearchTerms: (settings as any)?.articleDiscoverySearchTerms || [],
      articleDiscoveryMinHours: (settings as any)?.articleDiscoveryMinHours || 2,
      articleDiscoveryMaxHours: (settings as any)?.articleDiscoveryMaxHours || 24,
      articleDiscoveryOnlyMode: (settings as any)?.articleDiscoveryOnlyMode || false,
      articleDiscoveryRatio: (settings as any)?.articleDiscoveryRatio ?? 0.2,
    },
  })

  const [showRestartDialog, setShowRestartDialog] = useState(false)
  const [pendingValues, setPendingValues] = useState<z.infer<
    typeof redditAgentBehaviorSchema
  > | null>(null)
  const utils = trpc.useUtils()

  const handleSubmit = async (
    values: z.infer<typeof redditAgentBehaviorSchema>,
    restartPreference: "now" | "later",
  ) => {
    try {
      const result = await utils.client.agentSettings.updateSettings.mutate({
        agentId: agentData.id,
        settingsType: "reddit",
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
            ...(prev.settings!.settings as RedditAgentSettings),
            ...values,
          },
        },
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

  const onSubmit = async (values: z.infer<typeof redditAgentBehaviorSchema>) => {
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
            This agent is engagement-only. Posting controls are disabled.
          </div>
        )}

        {/* Subreddit Controls Section - Always visible at top */}
        <div
          className={`space-y-2 rounded-lg border p-3 ${isDisabledByAgency ? "pointer-events-none opacity-50" : ""}`}
        >
          <div className="mb-2 flex items-center gap-2">
            <CompassIcon className="size-3.5" />
            <span className="text-sm font-medium">Discovery Settings</span>
          </div>
          <RedditSubredditControls className="mt-2" />
        </div>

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
          />

          <CompactSettingsItem
            form={form}
            name="commentBehavior"
            sliderName="maxCommentsPerWeek"
            icon={<MessageSquareIcon className="size-3.5" />}
            label="Comments"
            disabled={isDisabledByAgency}
          />

          <CompactSettingsItem
            form={form}
            name="upvoteBehavior"
            sliderName="maxUpvotesPerWeek"
            icon={<ThumbsUpIcon className="size-3.5" />}
            label="Upvotes"
            disabled={isDisabledByAgency}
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

                        <div className="mt-3 border-t pt-3">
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
                                <FormItem className="mt-3">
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
                        </div>
                      </>
                    )}
                  </>
                )}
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
  form: UseFormReturn<z.infer<typeof redditAgentBehaviorSchema>>
  name: keyof z.infer<typeof redditAgentBehaviorSchema>
  sliderName: keyof z.infer<typeof redditAgentBehaviorSchema>
  icon: React.ReactNode
  label: string
  disabled?: boolean
  isFullAccessFeature?: boolean
}

const CompactSettingsItem = ({
  form,
  name,
  sliderName,
  icon,
  label,
  disabled = false,
  isFullAccessFeature = false,
}: CompactSettingsItemProps) => {
  const maxValue =
    sliderName === "maxPostsPerWeek" ? 14 : sliderName === "maxCommentsPerWeek" ? 21 : 35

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
        </div>
      </AccordionContent>
    </AccordionItem>
  )
}

interface CompactCommunityEngagementItemProps {
  form: UseFormReturn<z.infer<typeof redditAgentBehaviorSchema>>
  disabled: boolean
  isFullAccess: boolean
  onSubmit: (values: z.infer<typeof redditAgentBehaviorSchema>) => Promise<void>
}

const CompactCommunityEngagementItem = ({
  form,
  disabled,
  isFullAccess,
  onSubmit,
}: CompactCommunityEngagementItemProps) => {
  const isEnabled = form.watch("communityUpvoteEnabled")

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
                  <Label htmlFor="community-toggle-reddit" className="text-xs font-medium">
                    Enable Community
                  </Label>
                  <p className="text-muted-foreground text-[10px]">
                    Auto-upvote posts from other pro agents
                  </p>
                </div>
                <FormField
                  control={form.control}
                  name="communityUpvoteEnabled"
                  render={({ field }) => (
                    <FormItem>
                      <FormControl>
                        <Switch
                          id="community-toggle-reddit"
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
                                value={field.value || 15}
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
