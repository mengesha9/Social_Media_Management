import { redditAgentBehaviorSchema } from "@/schemas/analytics/agent-settings-schema"
import React from "react"
import { useAgentAnalytics } from "../../analytics-provider"
import z from "zod"
import { useForm, UseFormReturn } from "react-hook-form"
import { useBilling } from "@flowglad/react"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
import {
  BotIcon,
  CheckCircleIcon,
  MessageSquareIcon,
  MessageSquarePlusIcon,
  ThumbsUpIcon,
  XSquareIcon,
  Users,
  CompassIcon,
} from "lucide-react"
import { Slider } from "@/components/ui/slider"
import { Button } from "@/components/ui/button"
import updateRedditAgentBehavior from "@/mutations/agent/settings/updateRedditAgentBehavior"
import { toast } from "@/utils/toast"
import { type RedditAgentSettings } from "@squib/db"
import { Switch } from "@/components/ui/switch"
import { Badge } from "@/components/ui/badge"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { RedditSubredditControls } from "../timeline/filters/reddit-subreddit-controls"

export const RedditAgentBehaviorFormCompact = () => {
  const { agentData, setAgentData } = useAgentAnalytics()
  const settings = agentData.settings?.settings as RedditAgentSettings

  // Determine if agent is engagement-only
  const { catalog, currentSubscriptions } = useBilling()
  const subscription = currentSubscriptions?.find((subscription) =>
    subscription.subscriptionItems?.some(
      (item) =>
        !item.expiredAt &&
        (item.metadata?.agentId === agentData.id ||
          item.metadata?.agentId1 === agentData.id ||
          item.metadata?.agentId2 === agentData.id),
    ),
  )
  const priceId = subscription?.priceId
  const product = catalog?.products?.find((product) => product.defaultPrice.id === priceId)
  const isAgentLimited =
    product?.features.some(
      (feature) =>
        feature.type === "usage_credit_grant" &&
        feature.slug?.toLowerCase().includes("engagement_only"),
    ) ?? false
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
    },
  })

  const onSubmit = async (values: z.infer<typeof redditAgentBehaviorSchema>) => {
    const { error } = await updateRedditAgentBehavior(agentData.id, values)
    if (error) {
      toast({
        title: "Error",
        description: error,
        variant: "destructive",
      })
    } else {
      toast({
        title: "Success",
        description: "Behavior updated",
      })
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
    }
  }

  return (
    <Form {...form}>
      <form className="flex flex-col gap-3 max-h-[calc(100vh-12rem)] overflow-y-auto pr-2" onSubmit={form.handleSubmit(onSubmit)}>
        {isAgentLimited && (
          <div className="bg-muted/50 border rounded-md p-2 text-xs text-muted-foreground">
            This agent is engagement-only. Posting and commenting controls are disabled.
          </div>
        )}

        {/* Subreddit Controls Section - Always visible at top */}
        <div className="border rounded-lg p-3 space-y-2">
          <div className="flex items-center gap-2 mb-2">
            <CompassIcon className="size-3.5" />
            <span className="text-sm font-medium">Discovery Settings</span>
          </div>
          <RedditSubredditControls className="mt-2" />
        </div>

        <Accordion type="multiple" defaultValue={["post"]} className="space-y-2">
          {/* Community Engagement - Full Access Feature (at the top) */}
          <CompactCommunityEngagementItem
            form={form}
            disabled={isAgentLimited}
            isFullAccess={!isAgentLimited}
            onSubmit={onSubmit}
          />

          <CompactSettingsItem
            form={form}
            name="postBehavior"
            sliderName="maxPostsPerWeek"
            icon={<MessageSquarePlusIcon className="size-3.5" />}
            label="Posts"
            disabled={isAgentLimited}
          />

          <CompactSettingsItem
            form={form}
            name="commentBehavior"
            sliderName="maxCommentsPerWeek"
            icon={<MessageSquareIcon className="size-3.5" />}
            label="Comments"
            disabled={isAgentLimited}
          />

          <CompactSettingsItem
            form={form}
            name="upvoteBehavior"
            sliderName="maxUpvotesPerWeek"
            icon={<ThumbsUpIcon className="size-3.5" />}
            label="Upvotes"
            disabled={false}
          />
        </Accordion>

        <Button
          type="submit"
          size="sm"
          disabled={!form.formState.isDirty}
          loading={form.formState.isSubmitting}
          className="w-full flex-shrink-0"
        >
          Update behavior
        </Button>
      </form>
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
}

const CompactSettingsItem = ({
  form,
  name,
  sliderName,
  icon,
  label,
  disabled = false,
}: CompactSettingsItemProps) => {
  const maxValue = sliderName === "maxPostsPerWeek" ? 21 :
                   sliderName === "maxCommentsPerWeek" ? 35 : 70
                   
  return (
    <AccordionItem value={name} className="border rounded-lg">
      <AccordionTrigger 
        className={`px-3 py-2.5 text-sm ${disabled ? 'opacity-50 cursor-not-allowed' : 'hover:bg-muted/50'}`} 
        disabled={disabled}
      >
        <div className="flex items-center gap-2">
          {icon}
          <span className="font-medium">{label}</span>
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
                  <div className="grid grid-cols-2 gap-2 p-1 bg-muted/30 rounded-lg">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className={`col-span-2 h-8 text-xs px-2 sm:px-3 transition-[background-color,transform,box-shadow] duration-150 ${
                        field.value === "auto" 
                          ? "!bg-foreground !text-background hover:!bg-foreground/90" 
                          : "hover:bg-muted"
                      }`}
                      onClick={() => field.onChange("auto")}
                      disabled={disabled}
                    >
                      <BotIcon className="size-3.5 mr-1.5 hidden sm:inline-block" />
                      <span>Auto</span>
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className={`flex-1 h-8 text-xs px-2 sm:px-3 transition-[background-color,transform,box-shadow] duration-150 ${
                        field.value === "approval" 
                          ? "!bg-foreground !text-background hover:!bg-foreground/90" 
                          : "hover:bg-muted"
                      }`}
                      onClick={() => field.onChange("approval")}
                      disabled={disabled}
                    >
                      <CheckCircleIcon className="size-3.5 mr-1.5 hidden sm:inline-block" />
                      <span>Approval</span>
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className={`flex-1 h-8 text-xs px-2 sm:px-3 transition-[background-color,transform,box-shadow] duration-150 ${
                        field.value === "disabled" 
                          ? "!bg-foreground !text-background hover:!bg-foreground/90" 
                          : "hover:bg-muted"
                      }`}
                      onClick={() => field.onChange("disabled")}
                      disabled={disabled}
                    >
                      <XSquareIcon className="size-3.5 mr-1.5 hidden sm:inline-block" />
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
                <div className="flex items-center justify-between mb-1">
                  <FormLabel className="text-xs">Max/week</FormLabel>
                  <span className="text-xs text-muted-foreground">{field.value}</span>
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
    <AccordionItem value="community" className="border rounded-lg">
      <AccordionTrigger
        className={`px-3 py-2.5 text-sm ${disabled ? 'opacity-50 cursor-not-allowed' : 'hover:bg-muted/50'}`}
        disabled={disabled}
      >
        <div className="flex items-center gap-2 w-full">
          <Users className="size-3.5" />
          <span className="font-medium">Community</span>
          <Badge variant={isFullAccess ? "default" : "secondary"} className="ml-auto mr-2 text-[10px] px-1.5 h-4">
            Full Access
          </Badge>
        </div>
      </AccordionTrigger>
      <AccordionContent className="px-3 pb-4">
        <div className="space-y-3">
          {!isFullAccess && (
            <div className="rounded-md bg-muted/50 p-2 text-xs text-muted-foreground">
              <a href="/dashboard/settings/subscription" className="text-primary hover:underline">
                Upgrade to Full Access
              </a> to enable community engagement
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
                  <p className="text-[10px] text-muted-foreground">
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
                        <div className="flex items-center justify-between mb-1">
                          <FormLabel className="text-xs">Engagement Rate</FormLabel>
                          <span className="text-xs text-muted-foreground">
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
                        <p className="text-[10px] text-muted-foreground mt-1">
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
                            <FormLabel className="text-[10px] text-muted-foreground">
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
                            <FormLabel className="text-[10px] text-muted-foreground">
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
                    <p className="text-[10px] text-muted-foreground">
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