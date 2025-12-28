"use client"
import ArrayInput from "@/components/ui/array-input"
import { Button } from "@/components/ui/button"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Slider } from "@/components/ui/slider"
import TextareaWithLimit from "@/components/ui/textarea-with-limit"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import updateVoiceAndTone from "@/mutations/agent/settings/updateVoiceAndTone"
import { getVoiceSchemaForPlatform } from "@/schemas/onboarding/research-schemas"
import { toast } from "@/utils/toast"
import { zodResolver } from "@hookform/resolvers/zod"
import { InferSelectModel, onboardingTable } from "@squib/db"
import { useEffect, useState } from "react"
import { useForm } from "react-hook-form"
import { z } from "zod"
import { useAgentAnalytics } from "../../analytics-provider"
import { useSettingsAccess } from "../../hooks/useSettingsAccess"

type OnboardingData = InferSelectModel<typeof onboardingTable>

export const VoiceAndToneSettings = () => {
  const { agentData } = useAgentAnalytics()
  const { canEdit, disabledReason } = useSettingsAccess()
  const [onboardingData, setOnboardingData] = useState<OnboardingData | null>(null)
  const [isLoadingData, setIsLoadingData] = useState(true)

  const platform = onboardingData?.platform || "twitter"
  const isLinkedIn = platform === "linkedin"
  const isPersonal = onboardingData?.personalOrBrand === "personal"
  const schema = getVoiceSchemaForPlatform(platform)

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

  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema as any),
    defaultValues: {
      phrases: [],
      humorScale: 50,
      sarcasmScale: 50,
      imaginationScale: 50,
      optimismScale: 50,
      empathyScale: 50,
      humilityScale: 50,
      languageFormalityScale: 50,
      languageConcisionScale: 50,
      languageComplexityScale: 50,
      languageEmojiScale: 50,
      typicalPostLength: [15, 50],
      typicalReplyLength: [15, 50],
      additionalVoiceInfo: "",
      // LinkedIn-specific
      communicationApproach: "",
      professionalTone: "",
      contentTypes: "",
    },
  })

  // Update form when onboarding data loads
  useEffect(() => {
    if (onboardingData) {
      form.reset({
        phrases: (onboardingData.phrases as string[]) || [],
        humorScale: onboardingData.humorScale || 50,
        sarcasmScale: onboardingData.sarcasmScale || 50,
        imaginationScale: onboardingData.imaginationScale || 50,
        optimismScale: onboardingData.optimismScale || 50,
        empathyScale: onboardingData.empathyScale || 50,
        humilityScale: onboardingData.humilityScale || 50,
        languageFormalityScale: onboardingData.languageFormalityScale || 50,
        languageConcisionScale: onboardingData.languageConcisionScale || 50,
        languageComplexityScale: onboardingData.languageComplexityScale || 50,
        languageEmojiScale: onboardingData.languageEmojiScale || 50,
        typicalPostLength: (onboardingData.typicalPostLength as number[]) || [15, 50],
        typicalReplyLength: (onboardingData.typicalReplyLength as number[]) || [15, 50],
        additionalVoiceInfo: onboardingData.additionalVoiceInfo || "",
        communicationApproach: onboardingData.communicationApproach || "",
        professionalTone: onboardingData.professionalTone || "",
        contentTypes: onboardingData.contentTypes || "",
      })
    }
  }, [onboardingData, form])

  const onSubmit = async (values: z.infer<typeof schema>) => {
    if (!canEdit) return
    const { error } = await updateVoiceAndTone(values, agentData.id)
    if (error) {
      toast({
        title: "Error",
        description: error,
        variant: "destructive",
      })
    } else {
      toast({
        title: "Success",
        description: "Voice & personality updated successfully",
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
        {/* Phrases/Mottos */}
        <FormField
          control={form.control}
          name="phrases"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="flex items-start sm:min-h-[2rem] md:min-h-[2rem]">
                Do{isPersonal ? " you " : "es your company "} have any phrases or mottos your agent
                should use?
              </FormLabel>
              <FormControl>
                <ArrayInput
                  value={(field.value as string[]) || []}
                  onValueChange={field.onChange}
                  placeholder="Building AI to model humans at scale..."
                  maxItems={10}
                  maxLength={255}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Personality Sliders */}
        <div className="flex flex-col gap-4">
          <h3 className="text-sm font-medium">Personality Traits</h3>
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            {/* Humor */}
            <FormField
              control={form.control}
              name="humorScale"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="flex items-center justify-between gap-2">
                    <span className="text-xs">No humor</span>
                    <span className="text-xs">Comedian</span>
                  </FormLabel>
                  <FormControl>
                    <Slider
                      min={0}
                      max={100}
                      step={5}
                      previewValues
                      value={[field.value ?? 50]}
                      onValueChange={(value) => field.onChange(value[0])}
                      className="py-2"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Sarcasm (hide for LinkedIn) */}
            {!isLinkedIn && (
              <FormField
                control={form.control}
                name="sarcasmScale"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="flex items-center justify-between gap-2">
                      <span className="text-xs">No sarcasm</span>
                      <span className="text-xs">Sarcastic</span>
                    </FormLabel>
                    <FormControl>
                      <Slider
                        min={0}
                        max={100}
                        step={5}
                        previewValues
                        value={[field.value ?? 50]}
                        onValueChange={(value) => field.onChange(value[0])}
                        className="py-2"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}

            {/* Imagination/Creativity */}
            <FormField
              control={form.control}
              name="imaginationScale"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="flex items-center justify-between gap-2">
                    <span className="text-xs">{isLinkedIn ? "Fact-based" : "Factual"}</span>
                    <span className="text-xs">
                      {isLinkedIn ? "Highly creative" : "Imaginative"}
                    </span>
                  </FormLabel>
                  <FormControl>
                    <Slider
                      min={0}
                      max={100}
                      step={5}
                      previewValues
                      value={[field.value ?? 50]}
                      onValueChange={(value) => field.onChange(value[0])}
                      className="py-2"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Optimism */}
            <FormField
              control={form.control}
              name="optimismScale"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="flex items-center justify-between gap-2">
                    <span className="text-xs">{isLinkedIn ? "Realistic" : "Pessimistic"}</span>
                    <span className="text-xs">
                      {isLinkedIn ? "Highly optimistic" : "Optimistic"}
                    </span>
                  </FormLabel>
                  <FormControl>
                    <Slider
                      min={0}
                      max={100}
                      step={5}
                      previewValues
                      value={[field.value ?? 50]}
                      onValueChange={(value) => field.onChange(value[0])}
                      className="py-2"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Empathy */}
            <FormField
              control={form.control}
              name="empathyScale"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="flex items-center justify-between gap-2">
                    <span className="text-xs">{isLinkedIn ? "Objective" : "Direct"}</span>
                    <span className="text-xs">
                      {isLinkedIn ? "Highly empathetic" : "Empathetic"}
                    </span>
                  </FormLabel>
                  <FormControl>
                    <Slider
                      min={0}
                      max={100}
                      step={5}
                      previewValues
                      value={[field.value ?? 50]}
                      onValueChange={(value) => field.onChange(value[0])}
                      className="py-2"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Humility */}
            <FormField
              control={form.control}
              name="humilityScale"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="flex items-center justify-between gap-2">
                    <span className="text-xs">{isLinkedIn ? "Very confident" : "Confident"}</span>
                    <span className="text-xs">{isLinkedIn ? "Humble and modest" : "Humble"}</span>
                  </FormLabel>
                  <FormControl>
                    <Slider
                      min={0}
                      max={100}
                      step={5}
                      previewValues
                      value={[field.value ?? 50]}
                      onValueChange={(value) => field.onChange(value[0])}
                      className="py-2"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        </div>

        {/* Language Style Sliders */}
        <div className="flex flex-col gap-4">
          <h3 className="text-sm font-medium">Communication Style</h3>
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            {/* Formality */}
            <FormField
              control={form.control}
              name="languageFormalityScale"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="flex items-center justify-between gap-2">
                    <span className="text-xs">Casual</span>
                    <span className="text-xs">{isLinkedIn ? "Highly formal" : "Formal"}</span>
                  </FormLabel>
                  <FormControl>
                    <Slider
                      min={0}
                      max={100}
                      step={5}
                      previewValues
                      value={[field.value ?? 50]}
                      onValueChange={(value) => field.onChange(value[0])}
                      className="py-2"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Concision */}
            <FormField
              control={form.control}
              name="languageConcisionScale"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="flex items-center justify-between gap-2">
                    <span className="text-xs">{isLinkedIn ? "Comprehensive" : "Detailed"}</span>
                    <span className="text-xs">{isLinkedIn ? "Brief" : "Concise"}</span>
                  </FormLabel>
                  <FormControl>
                    <Slider
                      min={0}
                      max={100}
                      step={5}
                      previewValues
                      value={[field.value ?? 50]}
                      onValueChange={(value) => field.onChange(value[0])}
                      className="py-2"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Complexity */}
            <FormField
              control={form.control}
              name="languageComplexityScale"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="flex items-center justify-between gap-2">
                    <span className="text-xs">{isLinkedIn ? "Simple" : "Simple language"}</span>
                    <span className="text-xs">
                      {isLinkedIn ? "Highly technical" : "Complex vocabulary"}
                    </span>
                  </FormLabel>
                  <FormControl>
                    <Slider
                      min={0}
                      max={100}
                      step={5}
                      previewValues
                      value={[field.value ?? 50]}
                      onValueChange={(value) => field.onChange(value[0])}
                      className="py-2"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Emoji Usage (hide for LinkedIn) */}
            {!isLinkedIn && (
              <FormField
                control={form.control}
                name="languageEmojiScale"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="flex items-center justify-between gap-2">
                      <span className="text-xs">No emojis</span>
                      <span className="text-xs">Many emojis</span>
                    </FormLabel>
                    <FormControl>
                      <Slider
                        min={0}
                        max={100}
                        step={5}
                        previewValues
                        value={[field.value ?? 50]}
                        onValueChange={(value) => field.onChange(value[0])}
                        className="py-2"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}
          </div>
        </div>

        {/* LinkedIn-specific text fields */}
        {isLinkedIn && (
          <div className="flex flex-col gap-6">
            <h3 className="text-sm font-medium">Professional Communication</h3>

            <FormField
              control={form.control}
              name="communicationApproach"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    <span className="flex items-center gap-2">
                      How do you want to communicate?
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
                                Describe your preferred communication style and approach for
                                professional interactions.
                              </p>
                              <p className="text-xs">
                                Examples: "Direct and data-driven", "Collaborative and
                                consultative", or "Inspiring and visionary".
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
                      placeholder="I want to be a thought leader who provides advice on..."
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
              name="professionalTone"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    <span className="flex items-center gap-2">
                      What tone do you want to maintain?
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
                                Define the overall tone and emotional quality you want to maintain
                                in your professional communications.
                              </p>
                              <p className="text-xs">
                                Examples: "Authoritative but approachable", "Warm and encouraging",
                                or "Professional yet personable".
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
                      placeholder="I want to maintain a professional yet approachable tone..."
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
              name="contentTypes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    <span className="flex items-center gap-2">
                      What types of content do you prefer to share?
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
                              <p>Define the types of content your agent should create and share.</p>
                              <p className="text-xs">
                                Examples: "Educational tutorials", "Industry insights",
                                "Behind-the-scenes content", or "Product updates".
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
                      placeholder="Industry insights, personal stories, how-to guides..."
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

        {/* Additional Voice Info */}
        <FormField
          control={form.control}
          name="additionalVoiceInfo"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="flex items-start sm:min-h-[2rem] md:min-h-[2rem]">
                <span className="flex items-center gap-2">
                  Anything else you would like to add?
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
                            Add any additional personality traits, quirks, or communication
                            preferences for your agent.
                          </p>
                          <p className="text-xs">
                            Examples: "Always mentions coffee", "Uses sports analogies", or "Prefers
                            data-driven arguments".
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
                  placeholder="Make sure to mention that I love dogs..."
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
