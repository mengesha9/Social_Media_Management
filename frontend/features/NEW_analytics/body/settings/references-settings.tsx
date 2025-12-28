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
import { Input } from "@/components/ui/input"
import TextareaWithLimit from "@/components/ui/textarea-with-limit"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import updateReferences from "@/mutations/agent/settings/updateReferences"
import {
  researchReferencesSchema,
  twitterUsernameSchema,
  websiteSchema,
} from "@/schemas/onboarding/research-schemas"
import { toast } from "@/utils/toast"
import { zodResolver } from "@hookform/resolvers/zod"
import { InferSelectModel, onboardingTable } from "@squib/db"
import { useEffect, useState } from "react"
import { useForm } from "react-hook-form"
import { z } from "zod"
import { useAgentAnalytics } from "../../analytics-provider"
import { useSettingsAccess } from "../../hooks/useSettingsAccess"

type OnboardingData = InferSelectModel<typeof onboardingTable>

export const ReferencesSettings = () => {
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

  const form = useForm<z.infer<typeof researchReferencesSchema>>({
    resolver: zodResolver(researchReferencesSchema as any),
    defaultValues: {
      mainTwitterAccount: "",
      otherTwitterAccounts: [],
      websites: [],
      referenceFiles: [],
      linkedinUrl: "",
      additionalReferencesInfo: "",
      linkedinInfluencers: "",
      peopleToEmulate: "",
      competitors: "",
    },
  })

  // Update form when onboarding data loads
  useEffect(() => {
    if (onboardingData) {
      form.reset({
        mainTwitterAccount: onboardingData.mainTwitterAccount || "",
        otherTwitterAccounts: (onboardingData.otherTwitterAccounts as string[]) || [],
        websites: (onboardingData.websites as string[]) || [],
        referenceFiles: onboardingData.referenceFiles || [],
        linkedinUrl: onboardingData.linkedinUrl || "",
        additionalReferencesInfo: onboardingData.additionalReferencesInfo || "",
        linkedinInfluencers: onboardingData.linkedinInfluencers || "",
        peopleToEmulate: onboardingData.peopleToEmulate || "",
        competitors: onboardingData.competitors || "",
      })
    }
  }, [onboardingData, form])

  const onSubmit = async (values: z.infer<typeof researchReferencesSchema>) => {
    if (!canEdit) return
    const { error } = await updateReferences(values, agentData.id)
    if (error) {
      toast({
        title: "Error",
        description: error,
        variant: "destructive",
      })
    } else {
      toast({
        title: "Success",
        description: "References updated successfully",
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
        {/* Main Twitter/X Account - READ ONLY */}
        <FormField
          control={form.control}
          name="mainTwitterAccount"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="flex items-start sm:min-h-[2rem] md:min-h-[2rem]">
                If you want your persona to clone your X profile, enter your X handle without the
                '@' (Optional and should be if you have post history)
              </FormLabel>
              <FormControl>
                <Input
                  {...field}
                  placeholder="LeoDiCaprio"
                  className="bg-background-secondary cursor-not-allowed opacity-60"
                  disabled={true}
                  maxLength={28}
                />
              </FormControl>
              <p className="text-muted-foreground mt-1 text-sm">
                Social media accounts cannot be changed after agent creation. To use different
                accounts, please create a new agent.
              </p>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Other Twitter/X Accounts - READ ONLY */}
        <FormField
          control={form.control}
          name="otherTwitterAccounts"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="flex items-start sm:min-h-[2rem] md:min-h-[2rem]">
                Do you want your persona to take inspiration from any other X accounts? (Enter X
                handle without '@').
              </FormLabel>
              <FormControl>
                <ArrayInput
                  value={field.value || []}
                  onValueChange={field.onChange}
                  placeholder="elonmusk"
                  maxItems={10}
                  maxLength={28}
                  itemValidationSchema={twitterUsernameSchema}
                  disabled={true}
                />
              </FormControl>
              <p className="text-muted-foreground mt-1 text-sm">
                Social media accounts cannot be changed after agent creation.
              </p>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* LinkedIn URL - READ ONLY */}
        <FormField
          control={form.control}
          name="linkedinUrl"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="flex items-start sm:min-h-[2rem] md:min-h-[2rem]">
                Would you like your agent to analyze your LinkedIn profile? If so, enter your full
                LinkedIn profile URL.
              </FormLabel>
              <FormControl>
                <Input
                  {...field}
                  placeholder="https://www.linkedin.com/company/squiblabs"
                  className="bg-background-secondary cursor-not-allowed opacity-60"
                  disabled={true}
                  maxLength={255}
                />
              </FormControl>
              <p className="text-muted-foreground mt-1 text-sm">
                Social media accounts cannot be changed after agent creation.
              </p>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Websites */}
        <FormField
          control={form.control}
          name="websites"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="flex items-start sm:min-h-[2rem] md:min-h-[2rem]">
                What websites do you want your persona to take inspiration from? (Enter full website
                URL)
              </FormLabel>
              <FormControl>
                <ArrayInput
                  value={field.value || []}
                  onValueChange={field.onChange}
                  placeholder="https://www.squiblabs.ai"
                  maxItems={10}
                  maxLength={255}
                  itemValidationSchema={websiteSchema}
                  displayLikeURLs
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* LinkedIn-specific fields */}
        {isLinkedIn && (
          <div className="flex flex-col gap-6">
            <h3 className="text-sm font-medium">LinkedIn References</h3>

            <FormField
              control={form.control}
              name="linkedinInfluencers"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>LinkedIn Influencers You Admire</FormLabel>
                  <FormControl>
                    <TextareaWithLimit
                      {...field}
                      placeholder="e.g., Simon Sinek, Brené Brown..."
                      className="bg-background-secondary min-h-[80px] cursor-not-allowed opacity-60"
                      maxLength={2000}
                      disabled={true}
                    />
                  </FormControl>
                  <p className="text-muted-foreground mt-1 text-sm">
                    LinkedIn references cannot be changed after agent creation.
                  </p>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="peopleToEmulate"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Professionals Whose Style You Respect</FormLabel>
                  <FormControl>
                    <TextareaWithLimit
                      {...field}
                      placeholder="Describe communication styles you want to emulate..."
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
              name="competitors"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Competitors or Others in Your Space</FormLabel>
                  <FormControl>
                    <TextareaWithLimit
                      {...field}
                      placeholder="Help differentiate from others in your professional space..."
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

        {/* Additional References Info */}
        <FormField
          control={form.control}
          name="additionalReferencesInfo"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="flex items-start sm:min-h-[2rem] md:min-h-[2rem]">
                <span className="flex items-center gap-2">
                  Anything else you would like your Persona to know?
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
                            Share any final details about your personality, interests, or context
                            that would help your agent represent you better.
                          </p>
                          <p className="text-xs">
                            This is your last chance to add important information that wasn't
                            covered in previous sections.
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
                  placeholder="I love hiking and I'm a big fan of the outdoors..."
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
