"use client"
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Slider } from "@/components/ui/slider"
import { Textarea } from "@/components/ui/textarea"
import saveBusinessGoals from "@/mutations/onboarding/saveBusinessGoals"
import {
  behaviorSliders,
  brandPurpose,
  contentDirection,
  fullBusinessGoalsSchema,
} from "@/schemas/onboarding/form-schemas"
import { UserInfo } from "@/types/user"
import { toast } from "@/utils/toast"
import { zodResolver } from "@hookform/resolvers/zod"
import { InferSelectModel, onboardingTable } from "@squib/db"
import { BuildingIcon, InfoIcon, UserIcon } from "lucide-react"
import { SetStateAction, Dispatch, useRef, useState } from "react"
import { useForm } from "react-hook-form"
import { z } from "zod"

type GlobalFormData = {
  brandType: "personal" | "business" | ""
  name: string
  website: string
  industry: string
  ageRangeTarget: string

  vertical: string
  postLength: "short" | "medium" | "long" | "no-preference" | ""
  perspective: "first-person" | "third-person" | "no-preference" | ""
  formality: number
  creativity: number
  educative: number
  conversational: number
  friendly: number
  humorous: number

  targetAudience: string
  conversionFunnel: string
  productDescription: string
  audienceInformation: string
}

export default function BusinessGoalsForm({
  onboarding,
  setCompletedSteps,
  onComplete,
}: {
  onboarding?: InferSelectModel<typeof onboardingTable>
  setCompletedSteps: Dispatch<
    SetStateAction<{
      socialMedia: boolean
      businessGoals: boolean
      contentResearch: boolean
      demoRegistration: boolean
    }>
  >
  onComplete: () => void
}) {
  const [formStep, setFormStep] = useState(1)
  const [transitionState, setTransitionState] = useState<
    "next" | "prev" | null
  >(null)
  const prevTransitionState = useRef<"next" | "prev" | null>(null)
  const [globalFormData, setGlobalFormData] = useState<GlobalFormData>({
    brandType: (onboarding?.brandType as GlobalFormData["brandType"]) || "",
    name: onboarding?.brandName || "",
    website: onboarding?.brandWebsiteUrl || "",
    industry: onboarding?.brandIndustry || "",
    ageRangeTarget: onboarding?.ageRangeTarget || "",

    vertical: onboarding?.topicPreference || "",
    postLength:
      (onboarding?.postLengthPreference as GlobalFormData["postLength"]) || "",
    perspective:
      (onboarding?.postPerspectivePreference as GlobalFormData["perspective"]) ||
      "",

    formality: onboarding?.formality || 50,
    creativity: onboarding?.creativity || 50,
    educative: onboarding?.educative || 50,
    conversational: onboarding?.conversational || 50,
    friendly: onboarding?.friendly || 50,
    humorous: onboarding?.humorous || 50,

    targetAudience: onboarding?.targetAudience || "",
    conversionFunnel: onboarding?.shouldConvertIfSoHow || "",
    productDescription: onboarding?.ifSellingDescription || "",
    audienceInformation: onboarding?.otherAudienceInformation || "",
  })

  const handleSetGlobalFormData = (data: Partial<GlobalFormData>) => {
    setGlobalFormData((prevData) => ({ ...prevData, ...data }))
  }

  const handleSetStep = (step: number) => {
    setTransitionState(step > formStep ? "next" : "prev")
    setTimeout(() => {
      prevTransitionState.current = step > formStep ? "next" : "prev"
      setFormStep(step)
      setTransitionState(null)
    }, 50)
  }

  const stepOneDone =
    globalFormData.brandType &&
    globalFormData.name &&
    globalFormData.industry &&
    globalFormData.ageRangeTarget

  // todo: make this only the required fields
  const stepTwoDone = globalFormData.postLength && globalFormData.perspective

  const stepThreeDone = stepTwoDone

  return (
    <div className="flex flex-col gap-4">
      {formStep === 1 && (
        <div
          className={`${transitionState ? "animate-fade-out" : "animate-fade-in"}`}
        >
          <h2 className="text-lg font-medium">Tell us about your brand</h2>
          <p className="text-muted-foreground">
            Let&apos;s start by understanding your brand identity and online
            presence
          </p>
        </div>
      )}
      {formStep === 2 && (
        <div
          className={`${transitionState ? "animate-fade-out" : "animate-fade-in"}`}
        >
          <h2 className="text-lg font-medium">Content Strategy & Voice</h2>
          <p className="text-muted-foreground">
            Help us understand how you want to communicate with your audience
            and shape your social media presence.
          </p>
        </div>
      )}
      {formStep === 3 && (
        <div
          className={`${transitionState ? "animate-fade-out" : "animate-fade-in"}`}
        >
          <h3 className="text-lg font-medium">
            Target Audience & Conversion Goals
          </h3>
          <p className="text-muted-foreground text-sm">
            Help us understand who you want to reach and how you want to convert
            them into customers
          </p>
        </div>
      )}
      {formStep === 4 && (
        <div
          className={`${transitionState ? "animate-fade-out" : "animate-fade-in"}`}
        >
          <h3 className="text-lg font-medium">Online Product Strategy</h3>
          <p className="text-muted-foreground text-sm">
            Tell us about your online product and how you want to balance
            promoting it with your other services
          </p>
        </div>
      )}

      <div className="flex items-center gap-4">
        <Button
          disabled={formStep === 1}
          onClick={() => handleSetStep(formStep - 1)}
          variant="outline"
        >
          Back
        </Button>

        <Button
          type="submit"
          form="target-form"
          // onClick={() => handleSetStep(formStep + 1)}
        >
          {formStep === 3 ? "Submit" : "Next"}
        </Button>
        <div className="flex items-center gap-1">
          <div
            className={`h-3 rounded-full transition-all duration-200 ${formStep === 1 ? "bg-primary w-9" : stepOneDone ? "bg-primary/50 w-3" : "bg-muted-foreground/50 w-3"}`}
          />
          <div
            className={`h-3 rounded-full transition-all duration-200 ${formStep === 2 ? "bg-primary w-9" : stepTwoDone ? "bg-primary/50 w-3" : "bg-muted-foreground/50 w-3"}`}
          />
          <div
            className={`h-3 rounded-full transition-all duration-200 ${formStep === 3 ? "bg-primary w-9" : stepThreeDone ? "bg-primary/50 w-3" : "bg-muted-foreground/50 w-3"}`}
          />
        </div>
      </div>
      <div className={`rounded-lg border px-4 py-8`}>
        {formStep === 1 && (
          <div
            className={`${prevTransitionState.current === "next" ? "animate-in-right" : prevTransitionState.current === "prev" ? "animate-in-left" : ""} transition-all duration-75`}
            // className={`${prevTransitionState.current === "next" ? "animate-fade-in" : prevTransitionState.current === "prev" ? "animate-fade-in" : ""} transition-all duration-100`}
            style={{
              opacity: transitionState ? 0 : 1,
              transform:
                transitionState === "next"
                  ? "translateX(-6px)"
                  : transitionState === "prev"
                    ? "translateX(6px)"
                    : "translateX(0)",
            }}
          >
            <BrandBackground
              setGlobalFormData={handleSetGlobalFormData}
              setStep={handleSetStep}
              initialValues={{
                brandType: globalFormData.brandType,
                name: globalFormData.name,
                website: globalFormData.website,
                industry: globalFormData.industry,
                ageRangeTarget: globalFormData.ageRangeTarget,
              }}
            />
          </div>
        )}
        {formStep === 2 && (
          <div
            // className={`${prevTransitionState.current === "next" ? "animate-fade-in" : prevTransitionState.current === "prev" ? "animate-fade-in" : ""} transition-all duration-100`}
            className={`${prevTransitionState.current === "next" ? "animate-in-right" : prevTransitionState.current === "prev" ? "animate-in-left" : ""} transition-all duration-75`}
            style={{
              opacity: transitionState ? 0 : 1,
              transform:
                transitionState === "next"
                  ? "translateX(-6px)"
                  : transitionState === "prev"
                    ? "translateX(6px)"
                    : "translateX(0)",
            }}
          >
            <BrandVoice
              setGlobalFormData={handleSetGlobalFormData}
              setStep={handleSetStep}
              initialValues={{
                vertical: globalFormData.vertical,
                postLength: globalFormData.postLength,
                perspective: globalFormData.perspective,
                targetAudience: globalFormData.targetAudience,
                conversionFunnel: globalFormData.conversionFunnel,
                productDescription: globalFormData.productDescription,
                audienceInformation: globalFormData.audienceInformation,
              }}
            />
          </div>
        )}
        {formStep === 3 && (
          <div
            // className={`${prevTransitionState.current === "next" ? "animate-fade-in" : prevTransitionState.current === "prev" ? "animate-fade-in" : ""} transition-all duration-100`}
            className={`${prevTransitionState.current === "next" ? "animate-in-right" : prevTransitionState.current === "prev" ? "animate-in-left" : ""} transition-all duration-75`}
            style={{
              opacity: transitionState ? 0 : 1,
              transform:
                transitionState === "next"
                  ? "translateX(-6px)"
                  : transitionState === "prev"
                    ? "translateX(6px)"
                    : "translateX(0)",
            }}
          >
            <BehaviorSliders
              setGlobalFormData={handleSetGlobalFormData}
              setCompletedSteps={setCompletedSteps}
              globalFormData={globalFormData}
              setStep={handleSetStep}
              onComplete={onComplete}
              initialValues={{
                formality: globalFormData.formality,
                creativity: globalFormData.creativity,
                educative: globalFormData.educative,
                conversational: globalFormData.conversational,
                friendly: globalFormData.friendly,
                humorous: globalFormData.humorous,
              }}
            />
          </div>
        )}
      </div>
    </div>
  )
}

interface BrandBackgroundProps {
  setGlobalFormData: (data: Partial<GlobalFormData>) => void
  setStep: (step: number) => void
  initialValues: {
    brandType: "personal" | "business" | ""
    name: string
    website?: string
    industry: string
    ageRangeTarget: string
  }
}

const BrandBackground = ({
  setGlobalFormData,
  setStep,
  initialValues,
}: BrandBackgroundProps) => {
  const form = useForm<z.infer<typeof brandPurpose>>({
    resolver: zodResolver(brandPurpose),
    defaultValues: {
      name: initialValues.name || "",
      website: initialValues.website || "",
      industry:
        (initialValues.industry as z.infer<typeof brandPurpose>["industry"]) ||
        "",
      ageRangeTarget:
        (initialValues.ageRangeTarget as z.infer<
          typeof brandPurpose
        >["ageRangeTarget"]) || "",
      brandType:
        (initialValues.brandType as z.infer<
          typeof brandPurpose
        >["brandType"]) || "",
    },
  })

  const onSubmit = (data: z.infer<typeof brandPurpose>) => {
    setGlobalFormData({
      ...data,
      brandType: data.brandType as "personal" | "business" | "",
    })
    setStep(2)
  }

  return (
    <Form {...form}>
      <form
        id="target-form"
        className="flex flex-col gap-6"
        onSubmit={form.handleSubmit(onSubmit)}
      >
        <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-2">
          <FormField
            control={form.control}
            name="brandType"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  Is this agent for your personal brand, or your business?
                </FormLabel>
                <Select onValueChange={field.onChange} value={field.value}>
                  <FormControl>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Select a type" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="personal">
                      <span className="flex items-center gap-2">
                        <UserIcon className="h-4 w-4" />
                        <span>Personal</span>
                      </span>
                    </SelectItem>
                    <SelectItem value="business">
                      <span className="flex items-center gap-2">
                        <BuildingIcon className="h-4 w-4" />
                        <span>Business</span>
                      </span>
                    </SelectItem>
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel>What is the name of your brand?</FormLabel>
                <FormControl>
                  <Input {...field} placeholder="Acme Inc." />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        <FormField
          control={form.control}
          name="website"
          render={({ field }) => (
            <FormItem>
              <FormLabel>What is the website URL of your brand?</FormLabel>
              <FormControl>
                <Input {...field} placeholder="https://www.acme.com" />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-2">
          <FormField
            control={form.control}
            name="industry"
            render={({ field }) => (
              <FormItem>
                <FormLabel>What industry is your brand in?</FormLabel>
                <Select onValueChange={field.onChange} value={field.value}>
                  <FormControl>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Select an industry" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="health">Health</SelectItem>
                    <SelectItem value="finance">Finance</SelectItem>
                    <SelectItem value="technology">Technology</SelectItem>
                    <SelectItem value="education">Education</SelectItem>
                    <SelectItem value="entertainment">Entertainment</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="ageRangeTarget"
            render={({ field }) => (
              <FormItem>
                <FormLabel>What age range are you targeting?</FormLabel>
                <Select onValueChange={field.onChange} value={field.value}>
                  <FormControl>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Select an industry" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="any">Any</SelectItem>
                    <SelectItem value="18-24">18-24</SelectItem>
                    <SelectItem value="25-34">25-34</SelectItem>
                    <SelectItem value="35-44">35-44</SelectItem>
                    <SelectItem value="45-54">45-54</SelectItem>
                    <SelectItem value="55-64">55-64</SelectItem>
                    <SelectItem value="65+">65+</SelectItem>
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
      </form>
    </Form>
  )
}

interface BrandVoiceProps {
  setGlobalFormData: (data: Partial<GlobalFormData>) => void
  setStep: (step: number) => void
  initialValues: {
    postLength: "short" | "medium" | "long" | "no-preference" | ""
    perspective: "first-person" | "third-person" | "no-preference" | ""
    vertical: string
    targetAudience: string
    conversionFunnel: string
    productDescription: string
    audienceInformation: string
  }
}

const BrandVoice = ({
  setGlobalFormData,
  setStep,
  initialValues,
}: BrandVoiceProps) => {
  const form = useForm<z.infer<typeof contentDirection>>({
    resolver: zodResolver(contentDirection),
    defaultValues: {
      vertical: initialValues.vertical || "",
      postLength:
        (initialValues.postLength as z.infer<
          typeof contentDirection
        >["postLength"]) || "no-preference",
      perspective:
        (initialValues.perspective as z.infer<
          typeof contentDirection
        >["perspective"]) || "no-preference",
      targetAudience: initialValues.targetAudience || "",
      conversionFunnel: initialValues.conversionFunnel || "",
      productDescription: initialValues.productDescription || "",
      audienceInformation: initialValues.audienceInformation || "",
    },
  })

  const onSubmit = (data: z.infer<typeof contentDirection>) => {
    setGlobalFormData(data)
    setStep(3)
  }

  return (
    <Form {...form}>
      <form
        id="target-form"
        className="flex flex-col gap-6"
        onSubmit={form.handleSubmit(onSubmit)}
      >
        <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-2">
          <FormField
            control={form.control}
            name="postLength"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  How long should the agent&apos;s posts be?
                </FormLabel>
                <Select onValueChange={field.onChange} value={field.value}>
                  <FormControl>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Select a post length" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="short">Short</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                    <SelectItem value="long">Long</SelectItem>
                    <SelectItem value="no-preference">No preference</SelectItem>
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="perspective"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  Should the agent&apos;s posts use a first-person voice
                  (&quot;I&quot; / &quot;we&quot;) or a third-person voice?
                </FormLabel>
                <Select onValueChange={field.onChange} value={field.value}>
                  <FormControl>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Select a perspective" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="first-person">First person</SelectItem>
                    <SelectItem value="third-person">Third person</SelectItem>
                    <SelectItem value="no-preference">No preference</SelectItem>
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        <FormField
          control={form.control}
          name="vertical"
          render={({ field }) => (
            <FormItem>
              <FormLabel>
                What specific topics or verticals do you want the agent to talk
                about?
              </FormLabel>
              <FormControl>
                <Textarea
                  {...field}
                  className="h-20 border shadow-xs"
                  placeholder="Enter your response..."
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="targetAudience"
          render={({ field }) => (
            <FormItem>
              <FormLabel>
                What&apos;s your target audience on social media?
              </FormLabel>
              <FormControl>
                <Textarea
                  {...field}
                  className="h-20 border shadow-xs"
                  placeholder="Enter your response..."
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="productDescription"
          render={({ field }) => (
            <FormItem>
              <FormLabel>
                If you are selling a product or service, describe it here.
              </FormLabel>
              <FormControl>
                <Textarea
                  {...field}
                  className="h-20 border shadow-xs"
                  placeholder="Enter your response..."
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="conversionFunnel"
          render={({ field }) => (
            <FormItem>
              <FormLabel>
                If you are selling a product or service, should the agent try to
                convert the audience, and how? (e.g. book an appointment, buy a
                product, etc.)
              </FormLabel>
              <FormControl>
                <Textarea
                  {...field}
                  className="h-20 border shadow-xs"
                  placeholder="Enter your response..."
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="audienceInformation"
          render={({ field }) => (
            <FormItem>
              <FormLabel>
                Is there any other information you want to share about your
                audience?
              </FormLabel>
              <FormControl>
                <Textarea
                  {...field}
                  className="h-20 border shadow-xs"
                  placeholder="Enter your response..."
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </form>
    </Form>
  )
}

interface BehaviorSlidersProps {
  setGlobalFormData: (data: Partial<GlobalFormData>) => void
  setCompletedSteps: Dispatch<
    SetStateAction<{
      socialMedia: boolean
      businessGoals: boolean
      contentResearch: boolean
      demoRegistration: boolean
    }>
  >
  globalFormData: GlobalFormData
  setStep: (step: number) => void
  onComplete: () => void
  initialValues: {
    formality: number
    creativity: number
    educative: number
    conversational: number
    friendly: number
    humorous: number
  }
}

const BehaviorSliders = ({
  setGlobalFormData,
  setCompletedSteps,
  globalFormData,
  setStep,
  onComplete,
  initialValues,
}: BehaviorSlidersProps) => {
  const form = useForm<z.infer<typeof behaviorSliders>>({
    resolver: zodResolver(behaviorSliders),
    defaultValues: {
      formality: initialValues.formality,
      creativity: initialValues.creativity,
      educative: initialValues.educative,
      conversational: initialValues.conversational,
      friendly: initialValues.friendly,
      humorous: initialValues.humorous,
    },
  })

  const onSubmit = async (data: z.infer<typeof behaviorSliders>) => {
    setGlobalFormData(data)
    setCompletedSteps((prev) => ({
      ...prev,
      businessGoals: true,
    }))

    const { error } = await saveBusinessGoals({
      ...globalFormData,
      ...data,
    } as z.infer<typeof fullBusinessGoalsSchema>)

    if (error) {
      console.log(error)
      toast({
        title: "Error saving business goals",
        description: "Please try again",
      })
      return
    }
    toast({
      title: "Business goals saved",
    })

    onComplete()
  }

  return (
    <Form {...form}>
      <form
        id="target-form"
        className="flex flex-col gap-12"
        onSubmit={form.handleSubmit(onSubmit)}
      >
        <div className="flex items-center gap-2 rounded-lg border p-2">
          <div className="rounded-md border p-1.5">
            <InfoIcon className="h-4 w-4" />
          </div>
          <p className="text-muted-foreground text-sm">
            These sliders are used to determine the tone and style of the
            agent&apos;s language.
          </p>
        </div>
        <div className="grid grid-cols-1 items-start gap-12 xl:grid-cols-2">
          <FormField
            control={form.control}
            name="formality"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="flex items-center justify-between">
                  <span>Casual</span>
                  <span>Formal</span>
                </FormLabel>
                <FormControl>
                  <Slider
                    min={0}
                    midpointMarker
                    max={100}
                    step={5}
                    value={[field.value]}
                    onValueChange={(value) => field.onChange(value[0])}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="creativity"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="flex items-center justify-between">
                  <span>Literal</span>
                  <span>Creative</span>
                </FormLabel>
                <FormControl>
                  <Slider
                    midpointMarker
                    min={0}
                    max={100}
                    step={5}
                    value={[field.value]}
                    onValueChange={(value) => field.onChange(value[0])}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        <div className="grid grid-cols-1 items-start gap-12 xl:grid-cols-2">
          <FormField
            control={form.control}
            name="educative"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="flex items-center justify-between">
                  <span>Not educative</span>
                  <span>Very educative</span>
                </FormLabel>
                <FormControl>
                  <Slider
                    midpointMarker
                    min={0}
                    max={100}
                    step={5}
                    value={[field.value]}
                    onValueChange={(value) => field.onChange(value[0])}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="conversational"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="flex items-center justify-between">
                  <span>Standalone thoughts</span>
                  <span>Very conversational</span>
                </FormLabel>
                <FormControl>
                  <Slider
                    midpointMarker
                    min={0}
                    max={100}
                    step={5}
                    value={[field.value]}
                    onValueChange={(value) => field.onChange(value[0])}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        <div className="grid grid-cols-1 items-start gap-12 xl:grid-cols-2">
          <FormField
            control={form.control}
            name="friendly"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="flex items-center justify-between">
                  <span>Neutral</span>
                  <span>Very friendly</span>
                </FormLabel>
                <FormControl>
                  <Slider
                    midpointMarker
                    min={0}
                    max={100}
                    step={5}
                    value={[field.value]}
                    onValueChange={(value) => field.onChange(value[0])}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="humorous"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="flex items-center justify-between">
                  <span>Serious</span>
                  <span>Very humorous</span>
                </FormLabel>
                <FormControl>
                  <Slider
                    min={0}
                    max={100}
                    step={5}
                    value={[field.value]}
                    onValueChange={(value) => {
                      field.onChange(value[0])
                    }}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
      </form>
    </Form>
  )
}
