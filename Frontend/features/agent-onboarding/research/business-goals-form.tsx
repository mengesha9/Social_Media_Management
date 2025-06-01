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
import { Textarea } from "@/components/ui/textarea"
import saveBusinessGoals from "@/mutations/onboarding/saveBusinessGoals"
import {
  audienceFunnel,
  brandPurpose,
  contentDirection,
  fullBusinessGoalsSchema,
  productDetails,
} from "@/schemas/onboarding/form-schemas"
import { UserInfo } from "@/types/user"
import { toast } from "@/utils/toast"
import { zodResolver } from "@hookform/resolvers/zod"
import { BuildingIcon, UserIcon } from "lucide-react"
import { useCallback, useMemo, useRef, useState } from "react"
import { useForm } from "react-hook-form"
import { z } from "zod"

type GlobalFormData = {
  brandType: "personal" | "business" | ""
  name: string
  website: string

  vertical: string
  postLength: "short" | "medium" | "long" | "no-preference" | ""
  perspective: "first-person" | "third-person" | "no-preference" | ""
  brandVoice: string

  targetAudience: string
  conversionFunnel: string
  productDescription: string
  audienceInformation: string
  pitchDirections: string

  productExplanation: string
  agentFocus: string
}

export default function BusinessGoalsForm({ user }: { user: UserInfo }) {
  const [formStep, setFormStep] = useState(1)
  const [transitionState, setTransitionState] = useState<
    "next" | "prev" | null
  >(null)
  const prevTransitionState = useRef<"next" | "prev" | null>(null)
  const [globalFormData, setGlobalFormData] = useState<GlobalFormData>({
    brandType: (user.business?.brandType as GlobalFormData["brandType"]) || "",
    name: user.business?.name || "",
    website: user.business?.website || "",
    vertical: user.business?.vertical || "",
    postLength: (user.business?.postLength as GlobalFormData["postLength"]) || "",
    perspective: (user.business?.perspective as GlobalFormData["perspective"]) || "",
    brandVoice: user.business?.brandVoice || "",
    targetAudience: user.business?.targetAudience || "",
    conversionFunnel: user.business?.conversionFunnel || "",
    productDescription: user.business?.productDescription || "",
    audienceInformation: user.business?.audienceInformation || "",
    pitchDirections: user.business?.pitchDirections || "",
    productExplanation: user.business?.productExplanation || "",
    agentFocus: user.business?.agentFocus || "",
  })

  const handleSetGlobalFormData = useCallback((data: Partial<GlobalFormData>) => {
    setGlobalFormData(prevData => ({ ...prevData, ...data }))
  }, [])

  const handleSetStep = useCallback((step: number) => {
    setTransitionState(step > formStep ? "next" : "prev")
    setTimeout(() => {
      prevTransitionState.current = step > formStep ? "next" : "prev"
      setFormStep(step)
      setTransitionState(null)
    }, 50)
  }, [formStep])

  const stepOneDone = useMemo(() => 
    globalFormData.brandType && globalFormData.name, 
    [globalFormData.brandType, globalFormData.name]
  )
  
  const stepTwoDone = useMemo(() =>
    globalFormData.vertical &&
    globalFormData.postLength &&
    globalFormData.perspective &&
    globalFormData.brandVoice,
    [globalFormData.vertical, globalFormData.postLength, globalFormData.perspective, globalFormData.brandVoice]
  )

  const stepThreeDone = useMemo(() => 
    globalFormData.targetAudience,
    [globalFormData.targetAudience]
  )
  
  const stepFourDone = useMemo(() => 
    globalFormData.agentFocus,
    [globalFormData.agentFocus]
  )

  return (
    <div className="flex flex-col gap-4">
      {formStep === 1 && (
        <div
          className={`${transitionState ? "animate-fade-out" : "animate-fade-in"}`}
        >
          <h2 className="text-lg font-medium">Tell us about your brand</h2>
          <p className="text-muted-foreground">
            Let&apos;s start by understanding your brand identity and online presence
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
          {formStep === 4 ? "Submit" : "Next"}
        </Button>
        <div className="flex items-center gap-1">
          <div
            onClick={() => handleSetStep(1)}
            className={`h-3 rounded-full transition-all duration-200 ${formStep === 1 ? "bg-primary w-9" : stepOneDone ? "bg-primary/50 w-3 cursor-pointer" : "bg-muted-foreground/50 pointer-events-none w-3"}`}
          />
          <div
            onClick={() => handleSetStep(2)}
            className={`h-3 rounded-full transition-all duration-200 ${formStep === 2 ? "bg-primary w-9" : stepTwoDone ? "bg-primary/50 w-3 cursor-pointer" : "bg-muted-foreground/50 pointer-events-none w-3"}`}
          />
          <div
            onClick={() => handleSetStep(3)}
            className={`h-3 rounded-full transition-all duration-200 ${formStep === 3 ? "bg-primary w-9" : stepThreeDone ? "bg-primary/50 w-3 cursor-pointer" : "bg-muted-foreground/50 pointer-events-none w-3"}`}
          />
          <div
            onClick={() => handleSetStep(4)}
            className={`h-3 rounded-full transition-all duration-200 ${formStep === 4 ? "bg-primary w-9" : stepFourDone ? "bg-primary/50 w-3 cursor-pointer" : "bg-muted-foreground/50 pointer-events-none w-3"}`}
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
                  ? "translateX(-12px)"
                  : transitionState === "prev"
                    ? "translateX(12px)"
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
                brandVoice: globalFormData.brandVoice,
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
            <TargetAudience
              setGlobalFormData={handleSetGlobalFormData}
              setStep={handleSetStep}
              initialValues={{
                targetAudience: globalFormData.targetAudience,
                conversionFunnel: globalFormData.conversionFunnel,
                productDescription: globalFormData.productDescription,
                audienceInformation: globalFormData.audienceInformation,
                pitchDirections: globalFormData.pitchDirections,
              }}
            />
          </div>
        )}
        {formStep === 4 && (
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
            <OnlineProductStrategy
              setGlobalFormData={handleSetGlobalFormData}
              globalFormData={globalFormData}
              setStep={handleSetStep}
              initialValues={{
                productExplanation: globalFormData.productExplanation,
                agentFocus: globalFormData.agentFocus,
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
      name: initialValues.name,
      website: initialValues.website,
      brandType: initialValues.brandType,
    },
  })

  const onSubmit = (data: z.infer<typeof brandPurpose>) => {
    setGlobalFormData(data)
    setStep(2)
  }

  return (
    <Form {...form}>
      <form
        id="target-form"
        className="flex flex-col gap-6"
        onSubmit={form.handleSubmit(onSubmit)}
      >
        <div className="grid grid-cols-2 items-start gap-6">
          <FormField
            control={form.control}
            name="brandType"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  Are you building this agent for your personal brand or
                  business?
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
      </form>
    </Form>
  )
}

interface BrandVoiceProps {
  setGlobalFormData: (data: Partial<GlobalFormData>) => void
  setStep: (step: number) => void
  initialValues: {
    vertical: string
    postLength: "short" | "medium" | "long" | "no-preference" | ""
    perspective: "first-person" | "third-person" | "no-preference" | ""
    brandVoice: string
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
      vertical: initialValues.vertical,
      postLength: initialValues.postLength,
      perspective: initialValues.perspective,
      brandVoice: initialValues.brandVoice,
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
        <div className="grid grid-cols-2 items-start gap-6">
          <FormField
            control={form.control}
            name="postLength"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  Would you prefer short posts, longer story-style posts, or a
                  mix of both?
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
                  Should the posts use a first-person voice (&quot;I&quot; /
                  &quot;we&quot;) or keep it third-person and more neutral?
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
                about on social media?
              </FormLabel>
              <FormControl>
                <Textarea
                  {...field}
                  className="h-24 border shadow-xs"
                  placeholder="Enter your vertical"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="brandVoice"
          render={({ field }) => (
            <FormItem>
              <FormLabel>
                Would you say your brand voice is more casual and Gen Z, more
                professional and traditional, or somewhere in between?
              </FormLabel>
              <FormControl>
                <Textarea
                  {...field}
                  className="h-24 border shadow-xs"
                  placeholder="Enter your brand voice"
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

interface TargetAudienceProps {
  setGlobalFormData: (data: Partial<GlobalFormData>) => void
  setStep: (step: number) => void
  initialValues: {
    targetAudience: string
    conversionFunnel: string
    productDescription: string
    audienceInformation: string
    pitchDirections: string
  }
}

const TargetAudience = ({
  setGlobalFormData,
  setStep,
  initialValues,
}: TargetAudienceProps) => {
  const form = useForm<z.infer<typeof audienceFunnel>>({
    resolver: zodResolver(audienceFunnel),
    defaultValues: {
      targetAudience: initialValues.targetAudience,
      conversionFunnel: initialValues.conversionFunnel,
      productDescription: initialValues.productDescription,
      audienceInformation: initialValues.audienceInformation,
      pitchDirections: initialValues.pitchDirections,
    },
  })

  const onSubmit = (data: z.infer<typeof audienceFunnel>) => {
    setGlobalFormData(data)
    setStep(4)
  }

  return (
    <Form {...form}>
      <form
        id="target-form"
        className="flex flex-col gap-6"
        onSubmit={form.handleSubmit(onSubmit)}
      >
        <FormField
          control={form.control}
          name="targetAudience"
          render={({ field }) => (
            <FormItem>
              <FormLabel>
                Who exactly are you trying to reach on social media? What&apos;s
                your target audience?
              </FormLabel>
              <FormControl>
                <Textarea
                  {...field}
                  className="h-24 border shadow-xs"
                  placeholder="Enter your target audience"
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
                What is the ideal conversion funnel for this agent? Should
                people go to your website, book an appointment, or buy a
                product?
              </FormLabel>
              <FormControl>
                <Textarea
                  {...field}
                  className="h-24 border shadow-xs"
                  placeholder="Enter your conversion funnel"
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
                If you have a product or service you are selling, describe it
                here.
              </FormLabel>
              <FormControl>
                <Textarea
                  {...field}
                  className="h-24 border shadow-xs"
                  placeholder="Enter your product description"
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
                Is the audience for your online product the same as the audience
                you&apos;re targeting in-person at your clinic?
              </FormLabel>
              <FormControl>
                <Textarea
                  {...field}
                  className="h-24 border shadow-xs"
                  placeholder="Enter your audience information"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="pitchDirections"
          render={({ field }) => (
            <FormItem>
              <FormLabel>
                Do you want the content to lean more toward educating the
                audience or selling your services (or a balance of both)? If
                balanced, what&apos;s the split?
              </FormLabel>
              <FormControl>
                <Textarea
                  {...field}
                  className="h-24 border shadow-xs"
                  placeholder="Enter your pitch directions"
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

interface OnlineProductStrategyProps {
  setGlobalFormData: (data: Partial<GlobalFormData>) => void
  setStep: (step: number) => void
  globalFormData: GlobalFormData
  initialValues: {
    productExplanation: string
    agentFocus: string
  }
}
const OnlineProductStrategy = ({
  setGlobalFormData,
  globalFormData,
  initialValues,
}: OnlineProductStrategyProps) => {
  const form = useForm<z.infer<typeof productDetails>>({
    resolver: zodResolver(productDetails),
    defaultValues: {
      productExplanation: initialValues.productExplanation,
      agentFocus: initialValues.agentFocus,
    },
  })

  const onSubmit = async (data: z.infer<typeof productDetails>) => {
    // this is the one where we save to db
    setGlobalFormData(data)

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
  }

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(onSubmit)}
        className="flex flex-col gap-6"
        id="target-form"
      >
        <FormField
          control={form.control}
          name="productExplanation"
          render={({ field }) => (
            <FormItem>
              <FormLabel>
                What&apos;s the product you&apos;re planning to sell online? Can
                you walk me through how it works?
              </FormLabel>
              <FormControl>
                <Textarea
                  {...field}
                  className="h-24 border shadow-xs"
                  placeholder="Enter your product explanation"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="agentFocus"
          render={({ field }) => (
            <FormItem>
              <FormLabel>
                Would you like the agent to focus more on promoting in-person
                services or this new online product? What&apos;s the rough
                ratio? Or do you want it to be strictly casual?
              </FormLabel>
              <FormControl>
                <Textarea
                  {...field}
                  className="h-24 border shadow-xs"
                  placeholder="Enter your agent focus"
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
