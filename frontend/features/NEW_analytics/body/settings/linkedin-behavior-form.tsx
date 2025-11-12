import { linkedinAgentBehaviorSchema } from "@/schemas/analytics/agent-settings-schema"
import React from "react"
import { useAgentAnalytics } from "../../analytics-provider"
import z from "zod"
import { useForm, UseFormReturn } from "react-hook-form"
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
  ChevronDownIcon,
  MessageSquarePlusIcon,
  XSquareIcon,
  RulerIcon,
} from "lucide-react"
import ActionPreviews from "./action-preview"
import { Slider } from "@/components/ui/slider"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import updateLinkedinAgentBehavior from "@/mutations/agent/settings/updateLinkedInAgentBehavior"
import { toast } from "@/utils/toast"
import { LinkedinAgentSettings } from "@squib/db"
import { LengthControlSlider } from "@/components/custom/length-control-slider"
import { Switch } from "@/components/ui/switch"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"

type GroundingMode = "loose" | "strict"
type LinkedinSettingsWithGrounding = LinkedinAgentSettings & {
  knowledgeGrounding?: {
    auto?: { enabled?: boolean; mode?: GroundingMode }
    manual?: { enabled?: boolean; mode?: GroundingMode }
  }
}

export const LinkedInAgentBehaviorForm = () => {
  const { agentData, setAgentData, user } = useAgentAnalytics()
  const settings = agentData.settings?.settings as LinkedinSettingsWithGrounding
  const character = agentData.character
  const isRestrictedPlan = user.plan === "free" || user.plan === "standard"
  
  // Get current length constraints from character or use defaults (LinkedIn uses larger ranges)
  // Character constraints are stored in CHARACTERS, but form expects WORDS (divide by 5)
  const currentPostLength = character?.postLengthConstraints 
    ? [Math.round(character.postLengthConstraints.min / 5), Math.round(character.postLengthConstraints.max / 5)] as [number, number]
    : [150, 300] as [number, number]
  
  const currentReplyLength = character?.replyLengthConstraints
    ? [Math.round(character.replyLengthConstraints.min / 5), Math.round(character.replyLengthConstraints.max / 5)] as [number, number]
    : [20, 120] as [number, number] // Default: 20-120 words = 100-600 chars
  
  const knowledgeGrounding = settings.knowledgeGrounding ?? {}
  const autoGrounding = knowledgeGrounding.auto ?? { enabled: true, mode: "loose" as const }

  const form = useForm<z.infer<typeof linkedinAgentBehaviorSchema>>({
    defaultValues: {
      postBehavior: settings.postBehavior,
      maxPostsPerWeek: settings.maxPostsPerWeek,
      // Length constraints
      typicalPostLength: currentPostLength,
      typicalReplyLength: currentReplyLength,
      // Community engagement settings
      communityLikeEnabled: settings.communityLikeEnabled || false,
      communityEngagementRate: settings.communityEngagementRate || 0.3,
      communityDelayMinMinutes: settings.communityDelayMinMinutes || 2,
      communityDelayMaxMinutes: settings.communityDelayMaxMinutes || 15,
      knowledgeGroundingAutoEnabled: autoGrounding.enabled,
      knowledgeGroundingAutoMode: autoGrounding.mode,
    },
  })

  const autoGroundingEnabled = form.watch("knowledgeGroundingAutoEnabled")

  const onSubmit = async (values: z.infer<typeof linkedinAgentBehaviorSchema>) => {
    const {
      knowledgeGroundingAutoEnabled,
      knowledgeGroundingAutoMode,
      ...restValues
    } = values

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
            ...restValues,
            // Community engagement settings
            communityLikeEnabled: values.communityLikeEnabled,
            communityEngagementRate: values.communityEngagementRate,
            communityDelayMinMinutes: values.communityDelayMinMinutes,
            communityDelayMaxMinutes: values.communityDelayMaxMinutes,
            knowledgeGrounding: {
              auto: {
                enabled: knowledgeGroundingAutoEnabled,
                mode: knowledgeGroundingAutoMode,
              },
            },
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
          <Accordion
            type="multiple"
            defaultValue={["postBehavior"]}
            className="flex h-fit flex-col md:col-span-2"
          >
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

            <AccordionItem value="knowledge-grounding">
              <AccordionTrigger className="group cursor-pointer px-2 hover:bg-muted">
                <div className="flex w-full items-center justify-between">
                  <span className="flex items-center gap-1.5 text-lg font-medium">
                    <BookOpenIcon className="size-5" />
                    Knowledge base
                  </span>
                  <ChevronDownIcon className="size-4 transition-transform duration-200 group-data-[state=open]:rotate-180" />
                </div>
              </AccordionTrigger>
              <AccordionContent>
                <div className="flex flex-col gap-6 px-4 py-3">
                  <div className="rounded-lg border p-4">
                    <FormField
                      control={form.control}
                      name="knowledgeGroundingAutoEnabled"
                      render={({ field }) => (
                        <FormItem className="flex items-start justify-between gap-4">
                          <div className="space-y-1">
                            <FormLabel className="text-base font-medium">Automated posts</FormLabel>
                            <FormDescription className="text-sm text-muted-foreground">
                              Controls grounding for scheduled or rule-driven LinkedIn posts.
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
                        <FormItem className="mt-4">
                          <FormLabel className="text-xs uppercase tracking-[0.08em] text-muted-foreground">
                            Auto mode
                          </FormLabel>
                          <FormControl>
                            <RadioGroup
                              onValueChange={field.onChange}
                              value={field.value}
                              className="flex flex-col gap-3"
                              disabled={!autoGroundingEnabled}
                            >
                              <FormItem className="flex items-start gap-2 rounded-md border p-3">
                                <FormControl>
                                  <RadioGroupItem value="loose" disabled={!autoGroundingEnabled} />
                                </FormControl>
                                <div className="space-y-1">
                                  <FormLabel className="text-sm font-medium">Flexible</FormLabel>
                                  <FormDescription className="text-xs text-muted-foreground">
                                    Prefer knowledge base; fall back to persona context if needed.
                                  </FormDescription>
                                </div>
                              </FormItem>
                              <FormItem className="flex items-start gap-2 rounded-md border p-3">
                                <FormControl>
                                  <RadioGroupItem value="strict" disabled={!autoGroundingEnabled} />
                                </FormControl>
                                <div className="space-y-1">
                                  <FormLabel className="text-sm font-medium">Strict</FormLabel>
                                  <FormDescription className="text-xs text-muted-foreground">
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
                </div>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
          <ActionPreviews form={form} client="linkedin" />
        </div>
        
        <Separator className="my-6" />
        
        <div className="flex flex-col gap-6">
          <div className="flex items-center gap-2">
            <RulerIcon className="size-5 text-primary" />
            <h3 className="text-lg font-medium">Content Length Settings</h3>
          </div>
          
          <div className="grid grid-cols-1 gap-6">
            <LengthControlSlider
              form={form}
              name="typicalPostLength"
              label="Typical Post Length"
              min={50}
              max={600}
              step={10}
              type="post"
              description="Length in words for your LinkedIn posts (50-600 words)"
              disabled={isRestrictedPlan}
            />
            <LengthControlSlider
              form={form}
              name="typicalReplyLength"
              label="Typical Reply Length"
              min={15}
              max={200}
              step={5}
              type="reply"
              description="Length in words for your LinkedIn replies (15-200 words, ~75-1000 characters)"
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
  form: UseFormReturn<z.infer<typeof linkedinAgentBehaviorSchema>>
  name: keyof z.infer<typeof linkedinAgentBehaviorSchema>
  sliderName: keyof z.infer<typeof linkedinAgentBehaviorSchema>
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
                <div className="flex items-center justify-between mb-2">
                  <FormLabel>Max {sliderLabel}</FormLabel>
                  <span className="text-muted-foreground text-sm">Per week</span>
                </div>
                <FormControl>
                  <Slider
                    min={1}
                    max={7}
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
