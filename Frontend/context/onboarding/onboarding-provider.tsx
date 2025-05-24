"use client"

import TwitterIcon from "@/components/interface/brand-icons/twitter-icon"
import { createBusinessGoals } from "@/mutations/admin/process/createBusinessGoals"
import { fetchProcessBusinessInterest } from "@/mutations/admin/process/fetchProcessBusinessInterest"
import { fetchProcessByUser } from "@/mutations/onboarding/fetchProcessByUser"
import { InferInsertModel, InferSelectModel } from "drizzle-orm"
import {
  CalendarArrowDown,
  FlameIcon,
  HeartPulseIcon,
  MessageSquareIcon,
  PencilIcon,
  StoreIcon,
  UserIcon,
} from "lucide-react"
import { createContext, useContext, useEffect, useState } from "react"
import { toast } from "sonner"
import {
  businessGoalsTable,
  onboardingProcessTable,
} from "../../../packages/db/src/schema"

export type OnboardingContent = {
  icon: React.ComponentType<{ className?: string }>
  title: string
  description: string
  slug?: string
}

type OnboardingItem = {
  step: number
  title: string
  description: string
  content?: OnboardingContent[]
}

const onboardingOutline: OnboardingItem[] = [
  {
    step: 1,
    title: "Account Setup & Integration",
    description:
      "Connect your social accounts and establish your business presence by setting up integrations and defining your goals.",
    content: [
      {
        icon: TwitterIcon,
        title: "Twitter Access",
        description:
          "Connect your Twitter account so we can help you create and schedule engaging social media content.",
        slug: "social-media",
      },
      {
        icon: StoreIcon,
        title: "Business Goals",
        description:
          "Define your business goals and objectives to help us create content that aligns with your business.",
        slug: "business-goals",
      },
      {
        icon: FlameIcon,
        title: "Public Inspiration",
        description:
          "Find inspiration from public sources to help us create content that resonates with your audience.",
        slug: "public-inspiration",
      },
      {
        icon: CalendarArrowDown,
        title: "Demo Registration",
        description: "Register for a demo of the platform to see how it works.",
        slug: "demo-registration",
      },
    ],
  },
  {
    step: 2,
    title: "Initial Content Review & Analysis",
    description:
      "First review of your social media performance through comprehensive analysis of posts, engagement, and interaction patterns.",
    content: [
      {
        icon: PencilIcon,
        title: "Post Review",
        description:
          "Create a custom agent that will help you generate content for your business.",
        slug: "post-review",
      },
      {
        icon: MessageSquareIcon,
        title: "Reply Review",
        description:
          "Create a custom agent that will help you generate content for your business.",
        slug: "reply-review",
      },
      {
        icon: HeartPulseIcon,
        title: "Interaction Review",
        description:
          "Create a custom agent that will help you generate content for your business.",
        slug: "interaction-review",
      },
      {
        icon: CalendarArrowDown,
        title: "Demo Registration",
        description: "Register for a demo of the platform to see how it works.",
        slug: "demo-registration",
      },
    ],
  },
  {
    step: 3,
    title: "Follow-up Review & Strategy Adjustment",
    description:
      "Second round of content review to measure improvements and make necessary adjustments to your content strategy.",
    content: [
      {
        icon: UserIcon,
        title: "Post Review",
        description:
          "Create a custom agent that will help you generate content for your business.",
        slug: "post-review",
      },
      {
        icon: UserIcon,
        title: "Reply Review",
        description:
          "Create a custom agent that will help you generate content for your business.",
        slug: "reply-review",
      },
      {
        icon: UserIcon,
        title: "Interaction Review",
        description:
          "Create a custom agent that will help you generate content for your business.",
        slug: "interaction-review",
      },
      {
        icon: CalendarArrowDown,
        title: "Demo Registration",
        description: "Register for a demo of the platform to see how it works.",
        slug: "demo-registration",
      },
    ],
  },
]

type WeekOneData = Omit<
  InferSelectModel<typeof businessGoalsTable>,
  "id" | "createdAt" | "updatedAt"
>

const defaultWeekOneData: WeekOneData = {
  brandType: "",
  businessName: "",
  businessWebsite: "",
  brandVoice: "",
  vertical: "",
  postLength: "",
  perspective: "",
  targetAudience: "",
  conversionFunnel: "",
  productDescription: "",
  audienceInformation: "",
  pitchDirections: "",
  productExplanation: "",
  agentFocus: "",
  competitor: "",
  contactList: "",
  inspirationWebsites: [],
  inspirationAccounts: [],
}

interface OnboardingContextType {
  content: OnboardingItem
  activeStepSlug: string | undefined
  setActiveStepSlug: (slug: string) => void
  handleStepOneCompleted: (slug: string, completed: boolean) => void
  stepOneCompletion: {
    socialMedia: boolean
    businessGoals: boolean
    publicInspiration: boolean
  }
  allStepsOneCompleted: boolean
  userStep: number
  authenticated: boolean
  setAuthenticated: (authenticated: boolean) => void
  process: InferSelectModel<typeof onboardingProcessTable> | null | undefined
  updateWeekOneData: (
    data: Partial<
      Omit<
        InferSelectModel<typeof businessGoalsTable>,
        "id" | "createdAt" | "updatedAt"
      >
    >
  ) => void
  weekOneData: WeekOneData
  updateDbBusinessGoals: (data: Partial<WeekOneData>) => Promise<void>
  displayBusinessInterest: boolean
}

const OnboardingContext = createContext<OnboardingContextType | undefined>(
  undefined
)

export function OnboardingProvider({
  children,
}: {
  children: React.ReactNode
}) {
  const [process, setProcess] = useState<
    InferSelectModel<typeof onboardingProcessTable> | null | undefined
  >()

  const [weekOneData, setWeekOneData] =
    useState<WeekOneData>(defaultWeekOneData)

  const [activeStepSlug, setActiveStepSlug] = useState<string>()
  const [userStep, setUserStep] = useState<number>(1)
  const [authenticated, setAuthenticated] = useState(false)
  const [displayBusinessInterest, setDisplayBusinessInterest] = useState(false)
  const [content, setContent] = useState<OnboardingItem>({
    step: 1,
    title: "",
    description: "",
    content: [],
  })

  const [stepOneCompletion, setStepOneCompletion] = useState({
    socialMedia: false,
    businessGoals: false,
    publicInspiration: false,
  })

  const allStepsOneCompleted =
    stepOneCompletion.socialMedia &&
    stepOneCompletion.businessGoals &&
    stepOneCompletion.publicInspiration

  useEffect(() => {
    console.log(stepOneCompletion)
  }, [stepOneCompletion])

  useEffect(() => {
    const fetchProcess = async () => {
      const { data, error } = await fetchProcessByUser()
      if (error) {
        console.error(error)
      }
      setUserStep(data?.process?.step ?? 1)
      setProcess(data?.process)
    }

    fetchProcess()
  }, [])

  useEffect(() => {
    const fetchBusinessInterest = async () => {
      const businessInterest = await fetchProcessBusinessInterest(
        process?.id || ""
      )
      setDisplayBusinessInterest(businessInterest || false)
      setStepOneCompletion((prev) => ({
        ...prev,
        businessGoals: !businessInterest,
      }))
    }

    fetchBusinessInterest()
  }, [process?.id])

  useEffect(() => {
    const currentWeek = onboardingOutline.find((item) => item.step === userStep)
    if (currentWeek) {
      setContent(currentWeek)
      setActiveStepSlug(currentWeek.content?.[0]?.slug)
    }
  }, [userStep])

  useEffect(() => {
    if (allStepsOneCompleted && userStep === 1) {
      setActiveStepSlug("demo-registration")
    }
  }, [allStepsOneCompleted, userStep])

  const handleStepOneCompleted = (slug: string, completed: boolean) => {
    setStepOneCompletion((prev) => ({
      ...prev,
      [slug]: completed,
    }))
  }

  const updateWeekOneData = (data: Partial<WeekOneData>) => {
    setWeekOneData((prev) => ({
      ...prev,
      ...data,
    }))
  }

  const updateDbBusinessGoals = async (data: Partial<WeekOneData>) => {
    const finalBusinessGoals = {
      ...weekOneData,
      ...data,
    } as InferInsertModel<typeof businessGoalsTable>

    if (!process?.id) {
      console.error("No process ID found")
      return
    }

    const { error, success } = await createBusinessGoals(
      process.id,
      finalBusinessGoals
    )

    if (error) {
      console.error(error)
      toast.error("Failed to create business goals")
    }

    if (success) {
      toast.success("Account Setup & Integration Complete")
    }
  }

  return (
    <OnboardingContext.Provider
      value={{
        content,
        activeStepSlug,
        setActiveStepSlug,
        handleStepOneCompleted,
        stepOneCompletion,
        allStepsOneCompleted,
        userStep,
        authenticated,
        setAuthenticated,
        process,
        updateWeekOneData,
        weekOneData,
        updateDbBusinessGoals,
        displayBusinessInterest,
      }}
    >
      {children}
    </OnboardingContext.Provider>
  )
}

export function useOnboarding() {
  const context = useContext(OnboardingContext)
  if (!context) {
    throw new Error("useOnboarding must be used within an OnboardingProvider")
  }
  return context
}
