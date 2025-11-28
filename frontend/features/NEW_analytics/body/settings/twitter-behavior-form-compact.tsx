import { twitterAgentBehaviorSchema } from "@/schemas/analytics/agent-settings-schema"
import React from "react"
import { useAgentAnalytics } from "../../analytics-provider"
import z from "zod"
import { useForm, UseFormReturn } from "react-hook-form"
import { useBilling } from "@flowglad/react"
import {
  Form,
  FormControl,
  FormDescription,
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
  BookOpenIcon,
  CheckCircleIcon,
  HeartIcon,
  MessageSquarePlusIcon,
  MessageSquareQuoteIcon,
  MessagesSquareIcon,
  RepeatIcon,
  XSquareIcon,
  Users,
  RulerIcon,
  MessageCircleReply,
} from "lucide-react"
import { Slider } from "@/components/ui/slider"
import { Button } from "@/components/ui/button"
import updateTwitterAgentBehavior from "@/mutations/agent/settings/updateTwitterAgentBehavior"
import { toast } from "@/utils/toast"
import { TwitterAgentSettings } from "@squib/db"
import { Switch } from "@/components/ui/switch"
import { Badge } from "@/components/ui/badge"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Separator } from "@/components/ui/separator"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"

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
  const settings = agentData.settings?.settings as TwitterSettingsWithGrounding
  const character = agentData.character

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
  
  // Get current length constraints from character or use defaults
  // Character constraints are stored in CHARACTERS, but form expects WORDS (divide by 5)
  const currentPostLength = character?.postLengthConstraints 
    ? [Math.round(character.postLengthConstraints.min / 5), Math.round(character.postLengthConstraints.max / 5)] as [number, number]
    : [15, 45] as [number, number]
  
  const currentReplyLength = character?.replyLengthConstraints
    ? [Math.round(character.replyLengthConstraints.min / 5), Math.round(character.replyLengthConstraints.max / 5)] as [number, number]
    : [10, 30] as [number, number]
  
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
      knowledgeGroundingAutoEnabled: autoGrounding.enabled,
      knowledgeGroundingAutoMode: autoGrounding.mode,
    },
  })

  const autoGroundingEnabled = form.watch("knowledgeGroundingAutoEnabled")

  const onSubmit = async (values: z.infer<typeof twitterAgentBehaviorSchema>) => {
    const {
      knowledgeGroundingAutoEnabled,
      knowledgeGroundingAutoMode,
      ...restValues
    } = values

    const { error } = await updateTwitterAgentBehavior(agentData.id, values)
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
        character: prev.character ? {
          ...prev.character,
          postLengthConstraints: values.typicalPostLength 
            ? { min: values.typicalPostLength[0] * 5, max: values.typicalPostLength[1] * 5 }
            : prev.character.postLengthConstraints,
          replyLengthConstraints: values.typicalReplyLength
            ? { min: values.typicalReplyLength[0] * 5, max: values.typicalReplyLength[1] * 5 }
            : prev.character.replyLengthConstraints,
        } : prev.character,
      }))
      form.reset(values)
    }
  }

  return (
    <Form {...form}>
      <form className="flex flex-col gap-3 max-h-[calc(100vh-12rem)] overflow-y-auto pr-2" onSubmit={form.handleSubmit(onSubmit)}>
        {isAgentLimited && (
          <div className="bg-muted/50 border rounded-md p-2 text-xs text-muted-foreground">
            This agent is engagement-only. Posting, replying, and quoting controls are disabled.
          </div>
        )}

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
      lengthControl={{
        name: "typicalPostLength",
        min: 8,
        max: 56,
        step: 2,
        unit: "words"
      }}
          />

          <CompactSettingsItem
            form={form}
            name="replyBehavior"
            sliderName="maxRepliesPerWeek"
            icon={<MessagesSquareIcon className="size-3.5" />}
            label="Replies"
            disabled={isAgentLimited}
      lengthControl={{
        name: "typicalReplyLength",
        min: 8,
        max: 56,
        step: 2,
        unit: "words"
      }}
          />

          {/* Auto-Reply Frequency Settings */}
          <CompactAutoReplyFrequencyItem
            form={form}
            disabled={isRestrictedPlan}
          />

          <CompactSettingsItem
            form={form}
            name="repostBehavior"
            sliderName="maxRepostsPerWeek"
            icon={<RepeatIcon className="size-3.5" />}
            label="Reposts"
            disabled={false}
          />

          <CompactSettingsItem
            form={form}
            name="likeBehavior"
            sliderName="maxLikesPerWeek"
            icon={<HeartIcon className="size-3.5" />}
            label="Likes"
            disabled={false}
          />

          <CompactSettingsItem
            form={form}
            name="quoteBehavior"
            sliderName="maxQuotesPerWeek"
            icon={<MessageSquareQuoteIcon className="size-3.5" />}
            label="Quotes"
            disabled={isAgentLimited}
          />

          <AccordionItem value="knowledge-grounding" className="border rounded-lg">
            <AccordionTrigger className="px-3 py-2.5 text-sm hover:bg-muted/50">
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
                        <Switch checked={field.value} onCheckedChange={field.onChange} />
                      </FormControl>
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="knowledgeGroundingAutoMode"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-xs uppercase text-muted-foreground">
                        Auto mode
                      </FormLabel>
                      <FormControl>
                        <RadioGroup
                          onValueChange={field.onChange}
                          value={field.value}
                          className="flex flex-col gap-2"
                          disabled={!autoGroundingEnabled}
                        >
                          <FormItem className="flex items-start gap-2 rounded-md border p-2">
                            <FormControl>
                              <RadioGroupItem value="loose" disabled={!autoGroundingEnabled} />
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
                              <RadioGroupItem value="strict" disabled={!autoGroundingEnabled} />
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
  form: UseFormReturn<z.infer<typeof twitterAgentBehaviorSchema>>
  name: keyof z.infer<typeof twitterAgentBehaviorSchema>
  sliderName: keyof z.infer<typeof twitterAgentBehaviorSchema>
  icon: React.ReactNode
  label: string
  disabled?: boolean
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
  lengthControl,
}: CompactSettingsItemProps) => {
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
                    <FormLabel className="text-xs flex items-center gap-1.5">
                      <RulerIcon className="size-3 text-muted-foreground" />
                      {lengthControl.name === "typicalPostLength" ? "Post" : "Reply"} Length ({lengthControl.unit})
                    </FormLabel>
                    <span className="text-xs text-muted-foreground">
                      {field.value ? `${field.value[0]}-${field.value[1]}` : `${lengthControl.min}-${lengthControl.max}`}
                    </span>
                  </div>
                  <FormControl>
                    <Slider
                      min={lengthControl.min}
                      max={lengthControl.max}
                      step={lengthControl.step}
                      minStepsBetweenThumbs={1}
                      twoThumbs
                      value={field.value ? [field.value[0], field.value[1]] : [lengthControl.min, lengthControl.max]}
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
                          <div className="bg-muted-foreground/75 h-1.5 w-1.5 rounded-full" /> Maximum
                        </span>
                        <span className="flex items-center gap-1.5">
                          <div className="bg-foreground h-1.5 w-1.5 rounded-full" /> Minimum
                        </span>
                      </div>
                    </div>
                    <Separator className="my-2" />
                    {/* for box positioning */}
                    <div className="relative max-h-32 overflow-auto">
                      <p className="pointer-events-none break-words whitespace-pre-wrap opacity-0 select-none text-xs">
                        Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor
                        incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud
                        exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat. Duis aute
                        irure dolor in reprehenderit in voluptate
                      </p>
                      <div className="absolute top-0 right-0 left-0 break-words whitespace-pre-wrap text-xs">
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
}

const CompactAutoReplyFrequencyItem = ({
  form,
  disabled,
}: CompactAutoReplyFrequencyItemProps) => {
  const replyBehavior = form.watch("replyBehavior")
  const isReplyEnabled = replyBehavior !== "disabled"

  return (
    <AccordionItem value="auto-reply-frequency" className="border rounded-lg">
      <AccordionTrigger
        className={`px-3 py-2.5 text-sm ${disabled ? 'opacity-50 cursor-not-allowed' : 'hover:bg-muted/50'}`}
        disabled={disabled}
      >
        <div className="flex items-center gap-2">
          <MessageCircleReply className="size-3.5" />
          <span className="font-medium">Auto-reply frequency</span>
        </div>
      </AccordionTrigger>
      <AccordionContent className="px-3 pb-4">
        <div className="space-y-4">
          {!isReplyEnabled && (
            <div className="rounded-md bg-muted/50 border p-2 text-xs text-muted-foreground">
              Enable Replies above to configure auto-reply frequency
            </div>
          )}

          {isReplyEnabled && (
            <>
              {/* Reply Rate Slider */}
              <FormField
                control={form.control}
                name="replyRate"
                render={({ field }) => (
                  <FormItem>
                    <div className="flex items-center justify-between mb-1">
                      <FormLabel className="text-xs">Reply rate</FormLabel>
                      <span className="text-xs text-muted-foreground">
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
                    <div className="flex items-center justify-between mb-1">
                      <FormLabel className="text-xs">Min confidence</FormLabel>
                      <span className="text-xs text-muted-foreground">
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
              <div className="rounded-md bg-blue-500/10 border border-blue-500/20 p-2 text-xs text-muted-foreground">
                <p className="text-[10px] leading-relaxed">
                  The system monitors replies to your agent's posts and automatically responds based on topic relevance,
                  spam detection, and these frequency controls.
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
                  <Label htmlFor="community-toggle" className="text-xs font-medium">
                    Enable Community
                  </Label>
                  <p className="text-[10px] text-muted-foreground">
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
                            <FormLabel className="text-[10px] text-muted-foreground">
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
