"use client"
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import TextareaWithLimit from "@/components/ui/textarea-with-limit"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import updateBasicInformation from "@/mutations/agent/settings/updateBasicInformation"
import { researchBasicInformationSchema } from "@/schemas/onboarding/research-schemas"
import { toast } from "@/utils/toast"
import { zodResolver } from "@hookform/resolvers/zod"
import { InferSelectModel, onboardingTable } from "@squib/db"
import { Building2Icon, UserIcon } from "lucide-react"
import { useEffect, useState } from "react"
import { useForm } from "react-hook-form"
import { z } from "zod"
import { useAgentAnalytics } from "../../analytics-provider"
import { useSettingsAccess } from "../../hooks/useSettingsAccess"

type OnboardingData = InferSelectModel<typeof onboardingTable>

export const BasicInformationSettings = () => {
  const { agentData } = useAgentAnalytics()
  const { canEdit, disabledReason } = useSettingsAccess()
  const [onboardingData, setOnboardingData] = useState<OnboardingData | null>(null)
  const [isLoadingData, setIsLoadingData] = useState(true)

  // Platform is stored in onboarding data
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

  const form = useForm<z.infer<typeof researchBasicInformationSchema>>({
    resolver: zodResolver(researchBasicInformationSchema as any),
    defaultValues: {
      personalOrBrand: "personal",
      name: "",
      shortDescription: "",
      background: "",
      serviceDescription: "",
      location: "",
      industry: "",
      professionalTitle: "",
      companyOrOrganization: "",
      yearsOfExperience: "",
    },
  })

  // Update form when onboarding data loads
  useEffect(() => {
    if (onboardingData) {
      form.reset({
        personalOrBrand: (onboardingData.personalOrBrand || "personal") as "personal" | "brand",
        name: onboardingData.name || "",
        shortDescription: onboardingData.shortDescription || "",
        background: onboardingData.background || "",
        serviceDescription: onboardingData.serviceDescription || "",
        location: onboardingData.location || "",
        industry: onboardingData.industry || "",
        professionalTitle: onboardingData.professionalTitle || "",
        companyOrOrganization: onboardingData.companyOrOrganization || "",
        yearsOfExperience: onboardingData.yearsOfExperience || "",
      })
    }
  }, [onboardingData, form])

  const personalOrBrand = form.watch("personalOrBrand")
  const isPersonal = personalOrBrand === "personal"

  const onSubmit = async (values: z.infer<typeof researchBasicInformationSchema>) => {
    if (!canEdit) return
    console.log("[CLIENT] Saving basic information...")
    const result = await updateBasicInformation(values, agentData.id)
    console.log("[CLIENT] Update result:", result)

    if (result.error) {
      toast({
        title: "Error",
        description: result.error,
        variant: "destructive",
      })
    } else {
      console.log("[CLIENT] Regeneration triggered:", result.regenerating)
      toast({
        title: "Success",
        description: result.regenerating
          ? "Settings saved. Your persona is being updated in the background."
          : "Settings saved successfully",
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
        <div className="grid grid-cols-1 items-start gap-6 sm:grid-cols-2">
          {/* Personal or Brand - READ ONLY */}
          <FormField
            control={form.control}
            name="personalOrBrand"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="flex items-start sm:min-h-[2rem] md:min-h-[2rem]">
                  Is this agent for your personal or your company brand?
                </FormLabel>
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <div>
                        <Select value={field.value} disabled>
                          <FormControl>
                            <SelectTrigger className="w-full cursor-not-allowed opacity-60">
                              <SelectValue placeholder="Select an option" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="personal">
                              <span className="flex items-center gap-2">
                                <UserIcon className="size-4" /> Personal brand
                              </span>
                            </SelectItem>
                            <SelectItem value="brand">
                              <span className="flex items-center gap-2">
                                <Building2Icon className="size-4" />
                                Company/Business brand
                              </span>
                            </SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </TooltipTrigger>
                    <TooltipContent>
                      <p>Agent type cannot be changed after creation</p>
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
                <FormDescription>
                  This cannot be changed as it affects character generation
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />

          {/* Name */}
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="flex items-start sm:min-h-[2rem] md:min-h-[2rem]">
                  What is the name {isPersonal ? "of the person" : "of the business"}?
                </FormLabel>
                <FormControl>
                  <Input
                    {...field}
                    placeholder={isPersonal ? "John Doe..." : "Acme Inc..."}
                    className="bg-background-secondary"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          {/* Short Description */}
          <FormField
            control={form.control}
            name="shortDescription"
            render={({ field }) => (
              <FormItem className="sm:col-span-2">
                <FormLabel className="flex items-start sm:min-h-[2rem] md:min-h-[2rem]">
                  <span className="flex items-center gap-2">
                    In 1-3 sentences, what do{isPersonal ? " you" : "es your business"} do?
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
                              A concise elevator pitch that your agent will use to introduce{" "}
                              {isPersonal ? "you" : "your business"}.
                            </p>
                            <p className="text-xs">
                              Keep it clear and focused - this helps your agent understand its core
                              identity and purpose.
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
                    placeholder={
                      isPersonal
                        ? "I'm a software engineer..."
                        : "We build software for small businesses..."
                    }
                    className="bg-background-secondary min-h-[80px]"
                    maxLength={2000}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          {/* Background (Personal only) */}
          {isPersonal && (
            <FormField
              control={form.control}
              name="background"
              render={({ field }) => (
                <FormItem className="sm:col-span-2">
                  <FormLabel className="flex items-start sm:min-h-[2rem] md:min-h-[2rem]">
                    Briefly, what is your background?
                  </FormLabel>
                  <FormControl>
                    <TextareaWithLimit
                      {...field}
                      placeholder="I grew up in San Francisco and went to Stanford..."
                      className="bg-background-secondary min-h-[80px]"
                      maxLength={2000}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          )}

          {/* Service Description */}
          <FormField
            control={form.control}
            name="serviceDescription"
            render={({ field }) => (
              <FormItem className="sm:col-span-2">
                <FormLabel className="flex items-start sm:min-h-[2rem] md:min-h-[2rem]">
                  <span className="flex items-center gap-2">
                    {isPersonal
                      ? "If applicable, what is the main service or value you offer?"
                      : "What is the main service or value your business offers?"}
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
                              Describe the specific value or service{" "}
                              {isPersonal ? "you provide" : "your business provides"} to{" "}
                              {isPersonal ? "clients or customers" : "customers"}.
                            </p>
                            <p className="text-xs">
                              This helps your agent understand what{" "}
                              {isPersonal ? "you" : "your business"} can offer to others and how to
                              position {isPersonal ? "yourself" : "your business"} in conversations.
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
                    placeholder={
                      isPersonal
                        ? "I help people with their personal branding..."
                        : "We help small businesses with their marketing..."
                    }
                    className="bg-background-secondary min-h-[80px]"
                    maxLength={2000}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          {/* Location */}
          <FormField
            control={form.control}
            name="location"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="flex items-start sm:min-h-[2rem] md:min-h-[2rem]">
                  Where
                  {isPersonal ? " are you " : " is your business "}
                  {isPersonal ? "located?" : "headquartered?"}
                </FormLabel>
                <FormControl>
                  <Input
                    {...field}
                    placeholder="San Francisco, CA..."
                    className="bg-background-secondary"
                    maxLength={100}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          {/* Industry */}
          <FormField
            control={form.control}
            name="industry"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="flex items-start sm:min-h-[2rem] md:min-h-[2rem]">
                  What is the main industry
                  {isPersonal ? " you are " : " your business "}
                  {isPersonal ? "in?" : "operates?"}
                </FormLabel>
                <FormControl>
                  <Input
                    {...field}
                    placeholder="Medical technology..."
                    className="bg-background-secondary"
                    maxLength={100}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          {/* LinkedIn-specific fields - Not collected during onboarding, so hidden for now */}
          {/* TODO: Add these fields to LinkedIn onboarding flow first, then show in settings */}
          {false && isLinkedIn && (
            <>
              <FormField
                control={form.control}
                name="professionalTitle"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Professional Title</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        placeholder="Senior Software Engineer"
                        className="bg-background-secondary"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="companyOrOrganization"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Company or Organization</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        placeholder="Acme Corp"
                        className="bg-background-secondary"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="yearsOfExperience"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Years of Experience</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        placeholder="5+ years"
                        className="bg-background-secondary"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </>
          )}
        </div>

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
