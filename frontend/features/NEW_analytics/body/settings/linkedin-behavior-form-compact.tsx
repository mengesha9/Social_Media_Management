import { linkedinAgentBehaviorSchema } from "@/schemas/analytics/agent-settings-schema"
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
  MessageSquarePlusIcon,
  XSquareIcon,
  Users,
  Info,
  MessageCircleIcon,
  HeartIcon,
} from "lucide-react"
import { Slider } from "@/components/ui/slider"
import { Button } from "@/components/ui/button"
import updateLinkedinAgentBehavior from "@/mutations/agent/settings/updateLinkedInAgentBehavior"
import { toast } from "@/utils/toast"
import { LinkedinAgentSettings } from "@squib/db"
import { Switch } from "@/components/ui/switch"
import { Badge } from "@/components/ui/badge"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"

export const LinkedInAgentBehaviorFormCompact = () => {
  const { agentData, setAgentData, user } = useAgentAnalytics()
  const settings = agentData.settings?.settings as LinkedinAgentSettings
  const isProOrProTrial = user.plan === "pro" || (user.plan === "trial" && user.agentLimit === 10)
  const isRestrictedPlan = !isProOrProTrial
  const form = useForm<z.infer<typeof linkedinAgentBehaviorSchema>>({
    defaultValues: {
      postBehavior: settings.postBehavior,
      maxPostsPerWeek: settings.maxPostsPerWeek,
      replyBehavior: settings.replyBehavior,
      maxRepliesPerWeek: settings.maxRepliesPerWeek,
      reactionBehavior: settings.reactionBehavior,
      maxReactionsPerWeek: settings.maxReactionsPerWeek,
      communityLikeEnabled: (settings as any).communityLikeEnabled || false,
      communityEngagementRate: (settings as any).communityEngagementRate || 0.3,
      communityDelayMinMinutes: (settings as any).communityDelayMinMinutes || 2,
      communityDelayMaxMinutes: (settings as any).communityDelayMaxMinutes || 15,
    },
  })

  const onSubmit = async (values: z.infer<typeof linkedinAgentBehaviorSchema>) => {
    const { error } = await updateLinkedinAgentBehavior(agentData.id, values)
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
            ...(prev.settings!.settings as LinkedinAgentSettings),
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
        {isRestrictedPlan && (
          <div className="bg-muted/50 text-muted-foreground rounded-md border p-2 text-xs">
            <a href="/dashboard/settings/subscription" className="text-primary hover:underline">
              Upgrade to Pro
            </a>{" "}
            to customize behavior
          </div>
        )}

        <Accordion type="multiple" defaultValue={["post"]} className="space-y-2">
          {/* Community Engagement - Pro Feature (at the top) */}
          <CompactCommunityEngagementItem
            form={form}
            disabled={!isProOrProTrial}
            isPro={isProOrProTrial}
            onSubmit={onSubmit}
          />

          <CompactSettingsItem
            form={form}
            name="postBehavior"
            sliderName="maxPostsPerWeek"
            icon={<MessageSquarePlusIcon className="size-3.5" />}
            label="Posts"
            disabled={isRestrictedPlan}
          />

          <CompactSettingsItem
            form={form}
            name="replyBehavior"
            sliderName="maxRepliesPerWeek"
            icon={<MessageCircleIcon className="size-3.5" />}
            label="Replies"
            disabled={isRestrictedPlan}
            maxValue={21}
          />

          <CompactSettingsItem
            form={form}
            name="reactionBehavior"
            sliderName="maxReactionsPerWeek"
            icon={<HeartIcon className="size-3.5" />}
            label="Reactions"
            disabled={isRestrictedPlan}
            maxValue={70}
          />
        </Accordion>

        <Button
          type="submit"
          size="sm"
          disabled={!form.formState.isDirty || isRestrictedPlan}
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
  form: UseFormReturn<z.infer<typeof linkedinAgentBehaviorSchema>>
  name: keyof z.infer<typeof linkedinAgentBehaviorSchema>
  sliderName: keyof z.infer<typeof linkedinAgentBehaviorSchema>
  icon: React.ReactNode
  label: string
  disabled?: boolean
  maxValue?: number
}

const CompactSettingsItem = ({
  form,
  name,
  sliderName,
  icon,
  label,
  disabled = false,
  maxValue = 7,
}: CompactSettingsItemProps) => {
  return (
    <AccordionItem value={name} className="rounded-lg border">
      <AccordionTrigger
        className={`px-3 py-2.5 text-sm ${disabled ? "cursor-not-allowed opacity-50" : "hover:bg-muted/50"}`}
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
                  <div className="grid grid-cols-2 bg-muted/30 gap-2 rounded-lg p-1">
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
  form: UseFormReturn<z.infer<typeof linkedinAgentBehaviorSchema>>
  disabled: boolean
  isPro: boolean
  onSubmit: (values: z.infer<typeof linkedinAgentBehaviorSchema>) => Promise<void>
}

const CompactCommunityEngagementItem = ({
  form,
  disabled,
  isPro,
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
            variant={isPro ? "default" : "secondary"}
            className="mr-2 ml-auto h-4 px-1.5 text-[10px]"
          >
            Pro
          </Badge>
        </div>
      </AccordionTrigger>
      <AccordionContent className="px-3 pb-4">
        <div className="space-y-3">
          {!isPro && (
            <div className="bg-muted/50 text-muted-foreground rounded-md p-2 text-xs">
              <a href="/dashboard/settings/subscription" className="text-primary hover:underline">
                Upgrade to Pro
              </a>{" "}
              to enable community engagement
            </div>
          )}

          {isPro && (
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