"use client"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import TextareaWithLimit from "@/components/ui/textarea-with-limit"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import updateGoals from "@/mutations/agent/settings/updateGoals"
import { researchGoalsSchema } from "@/schemas/onboarding/research-schemas"
import researchGoalsCheckboxItems from "@/types/onboarding-goal-object"
import { toast } from "@/utils/toast"
import { LightBulbIcon } from "@heroicons/react/24/outline"
import { zodResolver } from "@hookform/resolvers/zod"
import { InferSelectModel, onboardingTable } from "@squib/db"
import { ChartBarIcon, ChartLineIcon, ShoppingBagIcon } from "lucide-react"
import { useEffect, useState } from "react"
import { useForm } from "react-hook-form"
import { z } from "zod"
import { useAgentAnalytics } from "../../analytics-provider"
import { useSettingsAccess } from "../../hooks/useSettingsAccess"

type OnboardingData = InferSelectModel<typeof onboardingTable>

export const GoalsSettings = () => {
  const { agentData } = useAgentAnalytics()
  const { canEdit, disabledReason } = useSettingsAccess()
  const [onboardingData, setOnboardingData] = useState<OnboardingData | null>(null)
  const [isLoadingData, setIsLoadingData] = useState(true)

  const isLinkedIn = onboardingData?.platform === "linkedin"

  // Fetch onboarding data
  useEffect(() => {
    const fetchOnboardingData = async () => {
      try {
        setIsLoadingData(true)
        const response = await fetch(`/api/agent/${agentData.id}/onboarding`)
        const result = await response.json()

        if (!response.ok || result.error) {
          throw new Error(result.error || "Failed to fetch onboarding data")
        }

        setOnboardingData(result.data)
      } catch (error) {
        toast({
          title: "Error",
          description: error instanceof Error ? error.message : "Failed to load settings",
          variant: "destructive",
        })
      } finally {
        setIsLoadingData(false)
      }
    }

    fetchOnboardingData()
  }, [agentData.id])

  const form = useForm<z.infer<typeof researchGoalsSchema>>({
    resolver: zodResolver(researchGoalsSchema as any),
    defaultValues: {
      overallGoals: [],
      audienceTarget: "",
      targetFunnel: "",
      accountGrowthGoals: "",
      productDescription: "",
      productValueProposition: "",
      brandAwarenessFeatures: "",
      additionalGoals: "",
      thoughtLeadershipFocus: "",
      professionalObjectives: "",
      contentStrategy: "",
    },
  })

  // Update form when onboarding data loads
  useEffect(() => {
    if (onboardingData) {
      form.reset({
        overallGoals: (onboardingData.overallGoals as string[]) || [],
        audienceTarget: onboardingData.audienceTarget || "",
        targetFunnel: onboardingData.targetFunnel || "",
        accountGrowthGoals: onboardingData.accountGrowthGoals || "",
        productDescription: onboardingData.productDescription || "",
        productValueProposition: onboardingData.productValueProposition || "",
        brandAwarenessFeatures: onboardingData.brandAwarenessFeatures || "",
        additionalGoals: onboardingData.additionalGoals || "",
        thoughtLeadershipFocus: onboardingData.thoughtLeadershipFocus || "",
        professionalObjectives: onboardingData.professionalObjectives || "",
        contentStrategy: onboardingData.contentStrategy || "",
      })
    }
  }, [onboardingData, form])

  const selectedGoals = form.watch("overallGoals")

  const onSubmit = async (values: z.infer<typeof researchGoalsSchema>) => {
    if (!canEdit) return
    const { error } = await updateGoals(values, agentData.id)
    if (error) {
      toast({
        title: "Error",
        description: error,
        variant: "destructive",
      })
    } else {
      toast({
        title: "Success",
        description: "Goals updated successfully",
      })
      form.reset(values)
    }
  }

  if (isLoadingData) {
    return (
      <div className="flex items-center justify-center py-8">
        <p className="text-muted-foreground text-sm">Loading settings...</p>
      </div>
    )
  }

  return (
    <Form {...form}>
      <form className="flex flex-col gap-6" onSubmit={form.handleSubmit(onSubmit)}>
        {/* Overall Goals Checkboxes */}
        <FormField
          control={form.control}
          name="overallGoals"
          render={() => (
            <FormItem>
              <FormLabel className="flex items-start sm:min-h-[2rem] md:min-h-[2rem]">
                What are your overall goals you hope to achieve using Persona by Squib?
              </FormLabel>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {researchGoalsCheckboxItems.map((item) => (
                  <FormField
                    key={item.value}
                    control={form.control}
                    name="overallGoals"
                    render={({ field }) => (
                      <FormItem key={item.value} className="group">
                        <FormControl>
                          <Checkbox
                            className="sr-only"
                            checked={field.value?.includes(item.value)}
                            onCheckedChange={(checked) => {
                              const newValues = checked
                                ? [...(field.value ?? []), item.value]
                                : (field.value?.filter((value) => value !== item.value) ?? [])
                              field.onChange(newValues)
                            }}
                          />
                        </FormControl>
                        <FormLabel className="group-[:has(input:checked)]:border-primary-border group-[:has(input:checked)]:bg-primary/10 bg-background-secondary hover:bg-muted flex cursor-pointer flex-col items-start gap-1 rounded-md border p-3 transition-colors duration-100">
                          <div className="flex items-center gap-2">
                            <div className="group-[:has(input:checked)]:border-primary-border group-[:has(input:checked)]:text-primary group-[:has(input:checked)]:bg-primary/20 text-foreground/80 rounded border p-1.5 transition-colors duration-100">
                              {item.icon}
                            </div>
                            <span className="text-foreground/80 group-[:has(input:checked)]:text-foreground text-sm font-medium transition-colors duration-100">
                              {item.label}
                            </span>
                          </div>
                          <p className="text-muted-foreground/80 group-[:has(input:checked)]:text-muted-foreground text-xs transition-colors duration-100">
                            {item.description}
                          </p>
                        </FormLabel>
                      </FormItem>
                    )}
                  />
                ))}
              </div>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Audience Target */}
        <FormField
          control={form.control}
          name="audienceTarget"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="flex items-start sm:min-h-[2rem] md:min-h-[2rem]">
                <span className="flex items-center gap-2">
                  Who is your target audience?
                  <TooltipProvider>
                    <Tooltip delayDuration={0}>
                      <TooltipTrigger asChild>
                        <span className="border-muted-foreground/40 hover:border-muted-foreground/60 bg-background hover:bg-muted text-muted-foreground hover:text-foreground inline-flex h-4 w-4 cursor-help items-center justify-center rounded-full border text-xs transition-all select-none">
                          ?
                        </span>
                      </TooltipTrigger>
                      <TooltipContent
                        side="top"
                        className="bg-background/95 border-border text-muted-foreground max-w-xs backdrop-blur-sm"
                      >
                        <div className="space-y-2">
                          <p>
                            Describe who you want to reach and engage with through your content.
                          </p>
                          <p className="text-xs">
                            Be specific about demographics, interests, or professional roles. This
                            helps your agent tailor its communication style and topics.
                          </p>
                        </div>
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                </span>
              </FormLabel>
              <FormControl>
                <TextareaWithLimit
                  {...field}
                  placeholder="Founders, business owners, and entrepreneurs who are..."
                  className="bg-background-secondary min-h-[80px]"
                  maxLength={2000}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Conditional fields based on selected goals */}
        {selectedGoals?.includes("funnel") && (
          <FormField
            control={form.control}
            name="targetFunnel"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="flex items-center gap-2">
                  <ChartLineIcon className="size-3" />
                  What is the target funnel you are looking to drive users to through your socials?
                </FormLabel>
                <FormControl>
                  <TextareaWithLimit
                    {...field}
                    placeholder="We want to organically drive users to our website, then we want to..."
                    className="bg-background-secondary min-h-[80px]"
                    maxLength={2000}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        )}

        {selectedGoals?.includes("account growth") && (
          <FormField
            control={form.control}
            name="accountGrowthGoals"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="flex items-center gap-2">
                  <ChartBarIcon className="size-3" />
                  What kind of audience are you looking to build with your socials?
                </FormLabel>
                <FormControl>
                  <TextareaWithLimit
                    {...field}
                    placeholder="I want to grow a following of entrepreneurs focused on..."
                    className="bg-background-secondary min-h-[80px]"
                    maxLength={2000}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        )}

        {selectedGoals?.includes("sales") && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <FormField
              control={form.control}
              name="productDescription"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="flex items-center gap-2">
                    <ShoppingBagIcon className="size-3" />
                    How would you describe the product or service you are selling?
                  </FormLabel>
                  <FormControl>
                    <TextareaWithLimit
                      {...field}
                      placeholder="Our product is a high-quality drone that is easy to use and has a long battery life..."
                      className="bg-background-secondary min-h-[80px]"
                      maxLength={2000}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="productValueProposition"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="flex items-center gap-2">
                    <ShoppingBagIcon className="size-3" />
                    What is the value proposition of your product or service?
                  </FormLabel>
                  <FormControl>
                    <TextareaWithLimit
                      {...field}
                      placeholder="Our drone can be flown autonomously..."
                      className="bg-background-secondary min-h-[80px]"
                      maxLength={2000}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        )}

        {selectedGoals?.includes("brand awareness") && (
          <FormField
            control={form.control}
            name="brandAwarenessFeatures"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="flex items-center gap-2">
                  <LightBulbIcon className="size-3" />
                  What aspects of your brand are you looking to bring awareness to?
                </FormLabel>
                <FormControl>
                  <TextareaWithLimit
                    {...field}
                    placeholder="I want to highlight our brands commitment to sustainability..."
                    className="bg-background-secondary min-h-[80px]"
                    maxLength={2000}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        )}

        {/* LinkedIn-specific fields - Not shown in onboarding, so hidden here too */}
        {/* TODO: Add these to LinkedIn onboarding goals step first */}
        {false && isLinkedIn && (
          <>
            <FormField
              control={form.control}
              name="thoughtLeadershipFocus"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Thought Leadership Focus Areas</FormLabel>
                  <FormControl>
                    <TextareaWithLimit
                      {...field}
                      placeholder="e.g., AI/ML trends, Digital transformation..."
                      className="bg-background-secondary min-h-[80px]"
                      maxLength={2000}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="professionalObjectives"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Professional Objectives</FormLabel>
                  <FormControl>
                    <TextareaWithLimit
                      {...field}
                      placeholder="e.g., Build personal brand, Generate leads..."
                      className="bg-background-secondary min-h-[80px]"
                      maxLength={2000}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="contentStrategy"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Content Strategy</FormLabel>
                  <FormControl>
                    <TextareaWithLimit
                      {...field}
                      placeholder="e.g., Share industry insights, Personal experiences..."
                      className="bg-background-secondary min-h-[80px]"
                      maxLength={2000}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </>
        )}

        {/* Additional Goals */}
        <FormField
          control={form.control}
          name="additionalGoals"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="flex items-start sm:min-h-[2rem] md:min-h-[2rem]">
                <span className="flex items-center gap-2">
                  Any additional goals or KPIs you would like to add?
                  <TooltipProvider>
                    <Tooltip delayDuration={0}>
                      <TooltipTrigger asChild>
                        <span className="border-muted-foreground/40 hover:border-muted-foreground/60 bg-background hover:bg-muted text-muted-foreground hover:text-foreground inline-flex h-4 w-4 cursor-help items-center justify-center rounded-full border text-xs transition-all select-none">
                          ?
                        </span>
                      </TooltipTrigger>
                      <TooltipContent
                        side="top"
                        className="bg-background/95 border-border text-muted-foreground max-w-xs backdrop-blur-sm"
                      >
                        <div className="space-y-2">
                          <p>
                            Share measurable objectives or outcomes you want to achieve with your
                            agent.
                          </p>
                          <p className="text-xs">
                            Examples: "Increase engagement by 20%", "Generate 10 leads per month",
                            or "Build thought leadership in AI".
                          </p>
                        </div>
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                </span>
              </FormLabel>
              <FormControl>
                <TextareaWithLimit
                  {...field}
                  placeholder="I want to get Nikita Biers to repost one of my posts..."
                  className="bg-background-secondary min-h-[80px]"
                  maxLength={2000}
                />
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
                  loading={form.formState.isSubmitting}
                >
                  Save changes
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
            disabled={!canEdit || !form.formState.isDirty || form.formState.isSubmitting}
            onClick={() => form.reset()}
          >
            Undo changes
          </Button>
        </div>
      </form>
    </Form>
  )
}
