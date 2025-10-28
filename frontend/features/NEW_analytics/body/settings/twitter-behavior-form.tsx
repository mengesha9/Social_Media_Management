import { twitterAgentBehaviorSchema } from "@/schemas/analytics/agent-settings-schema"
import React from "react"
import { useAgentAnalytics } from "../../analytics-provider"
import z from "zod"
import { useForm, UseFormReturn } from "react-hook-form"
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
  ChevronDownIcon,
  HeartIcon,
  MessageSquarePlusIcon,
  MessageSquareQuoteIcon,
  MessagesSquareIcon,
  RepeatIcon,
  XSquareIcon,
  RulerIcon,
} from "lucide-react"
import ActionPreviews from "./action-preview"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Slider } from "@/components/ui/slider"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import updateTwitterAgentBehavior from "@/mutations/agent/settings/updateTwitterAgentBehavior"
import { toast } from "@/utils/toast"
import { TwitterAgentSettings } from "@squib/db"
import { LengthControlSlider } from "@/components/custom/length-control-slider"

export const TwitterAgentBehaviorForm = () => {
  const { agentData, setAgentData, user } = useAgentAnalytics()
  const settings = agentData.settings?.settings as TwitterAgentSettings
  const character = agentData.character
  const isRestrictedPlan = user.plan === "free" || user.plan === "standard"
  
  // Get current length constraints from character or use defaults
  const currentPostLength = character?.postLengthConstraints 
    ? [Math.round(character.postLengthConstraints.min / 5), Math.round(character.postLengthConstraints.max / 5)] as [number, number]
    : [15, 45] as [number, number]
  
  const currentReplyLength = character?.replyLengthConstraints
    ? [Math.round(character.replyLengthConstraints.min / 5), Math.round(character.replyLengthConstraints.max / 5)] as [number, number]
    : [10, 30] as [number, number]
  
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
      // Length constraints
      typicalPostLength: currentPostLength,
      typicalReplyLength: currentReplyLength,
      // Community engagement settings
      communityLikeEnabled: settings.communityLikeEnabled || false,
      communityEngagementRate: settings.communityEngagementRate || 0.3,
      communityDelayMinMinutes: settings.communityDelayMinMinutes || 1,
      communityDelayMaxMinutes: settings.communityDelayMaxMinutes || 10,
    },
  })

  const onSubmit = async (values: z.infer<typeof twitterAgentBehaviorSchema>) => {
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
            postBehavior: values.postBehavior,
            maxPostsPerWeek: values.maxPostsPerWeek,
            replyBehavior: values.replyBehavior,
            maxRepliesPerWeek: values.maxRepliesPerWeek,
            repostBehavior: values.repostBehavior,
            maxRepostsPerWeek: values.maxRepostsPerWeek,
            likeBehavior: values.likeBehavior,
            maxLikesPerWeek: values.maxLikesPerWeek,
            quoteBehavior: values.quoteBehavior,
            maxQuotesPerWeek: values.maxQuotesPerWeek,
            // Community engagement settings
            communityLikeEnabled: values.communityLikeEnabled,
            communityEngagementRate: values.communityEngagementRate,
            communityDelayMinMinutes: values.communityDelayMinMinutes,
            communityDelayMaxMinutes: values.communityDelayMaxMinutes,
          },
        },
        // Update character length constraints (convert words to characters)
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
      <form className="flex flex-col gap-4" onSubmit={form.handleSubmit(onSubmit)}>
        {isRestrictedPlan && (
          <div className="bg-muted/50 border rounded-lg p-4 text-sm text-muted-foreground">
            Behavior customization is available on the Pro plan. 
            <a href="/dashboard/settings/subscription" className="text-primary hover:underline ml-1">
              Upgrade to unlock
            </a>
          </div>
        )}
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3 md:gap-12">
          <Accordion type="multiple" className="flex h-fit flex-col md:col-span-2">
            <AgentSettingsItem
              form={form}
              name="postBehavior"
              sliderName="maxPostsPerWeek"
              sliderLabel="posts"
              label={
                <span className="flex items-center gap-1.5 text-lg font-medium">
                  <MessageSquarePlusIcon className="size-5" />
                  Posting
                </span>
              }
              disabled={isRestrictedPlan}
            />

            <AgentSettingsItem
              form={form}
              name="replyBehavior"
              sliderName="maxRepliesPerWeek"
              sliderLabel="replies"
              label={
                <span className="flex items-center gap-1.5 text-lg font-medium">
                  <MessagesSquareIcon className="size-5" />
                  Replies
                </span>
              }
              disabled={isRestrictedPlan}
            />

            <AgentSettingsItem
              form={form}
              name="repostBehavior"
              sliderName="maxRepostsPerWeek"
              sliderLabel="reposts"
              label={
                <span className="flex items-center gap-1.5 text-lg font-medium">
                  <RepeatIcon className="size-5" />
                  Reposts
                </span>
              }
              disabled={isRestrictedPlan}
            />

            <AgentSettingsItem
              form={form}
              name="likeBehavior"
              sliderName="maxLikesPerWeek"
              sliderLabel="likes"
              label={
                <span className="flex items-center gap-1.5 text-lg font-medium">
                  <HeartIcon className="size-5" />
                  Likes
                </span>
              }
              disabled={isRestrictedPlan}
            />
            <AgentSettingsItem
              form={form}
              name="quoteBehavior"
              sliderName="maxQuotesPerWeek"
              sliderLabel="quotes"
              label={
                <span className="flex items-center gap-1.5 text-lg font-medium">
                  <MessageSquareQuoteIcon className="size-5" />
                  Quotes
                </span>
              }
              disabled={isRestrictedPlan}
            />
          </Accordion>
          <ActionPreviews form={form} client="twitter" />
        </div>
        
        <Separator className="my-6" />
        
        <div className="flex flex-col gap-6">
          <div className="flex items-center gap-2">
            <RulerIcon className="size-5 text-primary" />
            <h3 className="text-lg font-medium">Content Length Settings</h3>
          </div>
          
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <LengthControlSlider
              form={form}
              name="typicalPostLength"
              label="Typical Post Length"
              min={8}
              max={56}
              step={2}
              type="post"
              description="Length in words for your posts (8-56 words, ~40-280 characters)"
              disabled={isRestrictedPlan}
            />
            
            <LengthControlSlider
              form={form}
              name="typicalReplyLength"
              label="Typical Reply Length"
              min={8}
              max={56}
              step={2}
              type="reply"
              description="Length in words for your replies (8-56 words, ~40-280 characters)"
              disabled={isRestrictedPlan}
            />
          </div>
        </div>
        
        <div className="flex items-center gap-2">
          <Button
            type="submit"
            disabled={!form.formState.isDirty || isRestrictedPlan}
            loading={form.formState.isSubmitting}
          >
            Update behavior
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={!form.formState.isDirty || form.formState.isSubmitting || isRestrictedPlan}
            onClick={() => form.reset()}
          >
            Undo changes
          </Button>
        </div>
      </form>
    </Form>
  )
}

interface AgentSettingsItemProps {
  form: UseFormReturn<z.infer<typeof twitterAgentBehaviorSchema>>
  name: keyof z.infer<typeof twitterAgentBehaviorSchema>
  sliderName: keyof z.infer<typeof twitterAgentBehaviorSchema>
  label: React.ReactNode
  sliderLabel: string
  disabled?: boolean
}

const AgentSettingsItem = ({
  form,
  name,
  sliderName,
  label,
  sliderLabel,
  disabled = false,
}: AgentSettingsItemProps) => {
  return (
    <AccordionItem value={name}>
      <AccordionTrigger className={`group cursor-pointer px-2 ${disabled ? 'opacity-50 cursor-not-allowed' : 'hover:bg-muted'}`} disabled={disabled}>
        <div className="flex w-full items-center justify-between">
          {label}

          <ChevronDownIcon className="size-4 transition-transform duration-200 group-data-[state=open]:rotate-180" />
        </div>
      </AccordionTrigger>
      <AccordionContent>
        <div className="flex flex-col gap-2 px-4 py-2">
          <FormField
            control={form.control}
            name={name}
            render={({ field }) => (
              <FormItem>
                <FormControl>
                  <RadioGroup
                    onValueChange={field.onChange}
                    defaultValue={field.value as string}
                    className="grid grid-cols-1 gap-2 sm:grid-cols-3"
                    disabled={disabled}
                  >
                    <FormItem className="group">
                      <FormControl>
                        <RadioGroupItem value="auto" className="sr-only" />
                      </FormControl>
                      <FormLabel className="group-[:has(input:checked)]:border-primary-border group-[:has(input:checked)]:bg-primary/10 bg-background-secondary hover:bg-muted flex flex-col items-start gap-2 rounded-md border p-2.5 transition-colors duration-75 hover:cursor-pointer">
                        <span className="flex items-center gap-2 text-[15px] group-[:has(input:checked)]:font-medium">
                          <BotIcon className="size-5" />
                          Auto
                        </span>
                      </FormLabel>
                    </FormItem>
                    <FormItem className="group">
                      <FormControl>
                        <RadioGroupItem value="approval" className="sr-only" />
                      </FormControl>
                      <FormLabel className="group-[:has(input:checked)]:border-primary-border group-[:has(input:checked)]:bg-primary/10 bg-background-secondary hover:bg-muted flex flex-col items-start gap-2 rounded-md border p-2.5 transition-colors duration-75 hover:cursor-pointer">
                        <span className="flex items-center gap-2 text-[15px] group-[:has(input:checked)]:font-medium">
                          <CheckCircleIcon className="size-5" />
                          Require Approval
                        </span>
                      </FormLabel>
                    </FormItem>
                    <FormItem className="group">
                      <FormControl>
                        <RadioGroupItem value="disabled" className="sr-only" />
                      </FormControl>
                      <FormLabel className="group-[:has(input:checked)]:border-primary-border group-[:has(input:checked)]:bg-primary/10 bg-background-secondary hover:bg-muted flex flex-col items-start gap-2 rounded-md border p-2.5 transition-colors duration-75 hover:cursor-pointer">
                        <span className="flex items-center gap-2 text-[15px] group-[:has(input:checked)]:font-medium">
                          <XSquareIcon className="size-5" />
                          Disabled
                        </span>
                      </FormLabel>
                    </FormItem>
                  </RadioGroup>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name={sliderName}
            render={({ field }) => (
              <FormItem className="mt-2">
                <div className="mb-2 flex items-center justify-between">
                  <FormLabel>Max {sliderLabel}</FormLabel>
                  <span className="text-muted-foreground text-sm">Per week</span>
                </div>
                <FormControl>
                  <Slider
                    min={1}
                    max={126}
                    step={1}
                    displayBoundaries
                    previewValues
                    value={[field.value as number]}
                    onValueChange={(value) => field.onChange(value[0])}
                    disabled={disabled}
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
