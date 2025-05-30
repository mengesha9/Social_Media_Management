"use client"

import TwitterIcon from "@/components/interface/brand-icons/twitter-icon"
import { updateBusinessGoals } from "@/mutations/admin/collections/updateBusinessGoals"
import { generatePost } from "@/mutations/agent/generatePost"
import { generateReplies } from "@/mutations/agent/generateReplies"
import { submitPostFeedback } from "@/mutations/agent/submitPostFeedback"
import { submitReplyFeedback } from "@/mutations/agent/submitReplyFeedback"
import { PostContentFeedback, ReplyContentFeedback } from "@/types/onboarding"
import { toast } from "@/utils/toast"
import { businessesTable, processTable } from "@squib/db"
import { InferInsertModel, InferSelectModel } from "drizzle-orm"
import {
  BuildingIcon,
  CalendarIcon,
  FileEditIcon,
  LineChartIcon,
  MessagesSquareIcon,
  SearchIcon,
  TrendingUpIcon,
  UsersIcon,
} from "lucide-react"
import { createContext, useContext, useEffect, useState } from "react"

export type OnboardingContent = {
  icon: React.ComponentType<{ className?: string }>
  title: string
  description: string
  slug?: string
  additionalDetails?: string[]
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
    title: "Research & Integration Setup",
    description:
      "Let's understand your business better by connecting your social accounts and gathering key information to create your personalized AI agent.",
    content: [
      {
        icon: CalendarIcon,
        title: "Platform Overview",
        description:
          "Schedule a personalized walkthrough to see how we'll use this research to create your custom AI agent.",
        slug: "demo-registration",
        additionalDetails: ["digitaltwin"],
      },
      {
        icon: TwitterIcon,
        title: "Social Media Integration",
        description:
          "Connect your Twitter account to help us analyze your current social media presence and engagement patterns.",
        slug: "social-media",
      },
      {
        icon: BuildingIcon,
        title: "Business Profile",
        description:
          "Share your business objectives, target audience, and brand voice to help us tailor your AI agent's communication style.",
        slug: "business-goals",
      },
      {
        icon: SearchIcon,
        title: "Content Research",
        description:
          "Identify successful content examples and competitors that inspire you to help shape your AI agent's content strategy.",
        slug: "public-inspiration",
      },
    ],
  },
  {
    step: 2,
    title: "Initial Agent Training & Analysis",
    description:
      "First phase of AI agent customization through analysis of your content preferences and engagement patterns.",
    content: [
      {
        icon: CalendarIcon,
        title: "Customization Consultation",
        description:
          "Schedule a review of your AI agent's initial performance and make adjustments.",
        slug: "demo-registration",
        additionalDetails: ["customization1"],
      },
      {
        icon: FileEditIcon,
        title: "Content Style Analysis",
        description:
          "Review and refine how your AI agent crafts posts to match your brand voice and messaging goals.",
        slug: "post-review",
      },
      {
        icon: MessagesSquareIcon,
        title: "Engagement Pattern Review",
        description:
          "Analyze how your AI agent handles responses and engagement to ensure authentic interactions.",
        slug: "reply-review",
      },
    ],
  },
  {
    step: 3,
    title: "Performance Optimization & Strategy Refinement",
    description:
      "Fine-tune your AI agent's performance based on real engagement data and strategic adjustments.",
    content: [
      {
        icon: LineChartIcon,
        title: "Content Performance Review",
        description:
          "Analyze the effectiveness of your AI-generated content and make strategic improvements.",
        slug: "post-review",
        additionalDetails: ["customization2"],
      },
      {
        icon: UsersIcon,
        title: "Engagement Quality Check",
        description:
          "Evaluate and refine how your AI agent handles audience interactions and conversations.",
        slug: "reply-review",
      },
      {
        icon: TrendingUpIcon,
        title: "Engagement Metrics Analysis",
        description:
          "Deep dive into social metrics including likes, retweets, and follower growth to measure impact.",
        slug: "interaction-review",
      },
    ],
  },
]

type WeekOneData = Omit<
  InferSelectModel<typeof businessesTable>,
  "id" | "createdAt" | "updatedAt"
>

const defaultWeekOneData: WeekOneData = {
  userId: "",
  brandType: "",
  name: "",
  website: "",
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
  inspirationFiles: [],
}

interface OnboardingContextType {
  // Process management
  userStep: number
  content: OnboardingItem
  activeStepSlug: string | undefined
  setActiveStepSlug: (slug: string) => void

  // Step one completion
  handleStepOneCompleted: (slug: string, completed: boolean) => void
  allStepsOneCompleted: boolean
  stepOneCompletion: {
    socialMedia: boolean
    businessGoals: boolean
    publicInspiration: boolean
  }

  // Authentication
  authenticated: boolean
  setAuthenticated: (authenticated: boolean) => void

  // Process and weekly data
  process: InferSelectModel<typeof processTable> | null | undefined
  weekOneData: WeekOneData | null
  updateWeekOneData: (
    data: Partial<
      Omit<
        InferSelectModel<typeof businessesTable>,
        "id" | "createdAt" | "updatedAt"
      >
    >
  ) => void
  submitWeekOneData: (data: Partial<WeekOneData>) => Promise<void>

  // Display business interest
  displayBusinessInterest: boolean

  // Post content
  isGeneratingContent: boolean
  generatePostContent: () => Promise<void>
  generateReplyContent: () => Promise<void>

  // Content feedback
  postContentFeedback: PostContentFeedback[]
  setPostContentFeedback: (feedback: PostContentFeedback[]) => void
  replyContentFeedback: ReplyContentFeedback[]
  setReplyContentFeedback: (feedback: ReplyContentFeedback[]) => void
  updateContentFeedback: (
    id: string,
    type: "post" | "reply",
    action: "approved" | "rejected" | undefined,
    rejectionReason?: string
  ) => Promise<void>
  submitPostContentFeedback: () => Promise<void>
  submitReplyContentFeedback: () => Promise<void>
}

const OnboardingContext = createContext<OnboardingContextType | undefined>(
  undefined
)

export function OnboardingProvider({
  children,
  process: initialProcess,
  businessGoals: initialBusinessGoals,
}: {
  children: React.ReactNode
  process: InferSelectModel<typeof processTable> | null | undefined
  businessGoals: InferSelectModel<typeof businessesTable> | null | undefined
}) {
  // Process management
  const [userStep, setUserStep] = useState<number>(1)
  const [content, setContent] = useState<OnboardingItem>({
    step: 1,
    title: "",
    description: "",
    content: [],
  })
  const [activeStepSlug, setActiveStepSlug] = useState<string>()

  // Process and weekly data
  const [process, setProcess] = useState<
    InferSelectModel<typeof processTable> | null | undefined
  >()
  const [weekOneData, setWeekOneData] = useState<WeekOneData | null>(
    defaultWeekOneData
  )

  // Display business interest
  const [displayBusinessInterest, setDisplayBusinessInterest] = useState(true)

  // Authentication
  const [authenticated, setAuthenticated] = useState(false)

  // Step one completion
  const [stepOneCompletion, setStepOneCompletion] = useState({
    socialMedia: false,
    businessGoals: true,
    publicInspiration: false,
  })
  const allStepsOneCompleted =
    stepOneCompletion.socialMedia &&
    stepOneCompletion.businessGoals &&
    stepOneCompletion.publicInspiration

  // Post content
  const [isGeneratingContent, setIsGeneratingContent] = useState(false)
  const [postContentFeedback, setPostContentFeedback] = useState<
    PostContentFeedback[]
  >([])
  const [replyContentFeedback, setReplyContentFeedback] = useState<
    ReplyContentFeedback[]
  >([])

  // Fetch process and weekly data
  useEffect(() => {
    const fetchProcess = async () => {
      setProcess(initialProcess)
      setUserStep(initialProcess?.step ?? 1)

      if (initialBusinessGoals) {
        updateWeekOneData(initialBusinessGoals)
        setDisplayBusinessInterest(
          initialProcess?.displayBusinessInterest ?? true
        )
      }
    }

    fetchProcess()
  }, [])

  // Set content and active step slug
  useEffect(() => {
    const currentWeek = onboardingOutline.find((item) => item.step === userStep)
    if (currentWeek) {
      setContent(currentWeek)
      setActiveStepSlug(currentWeek.content?.[0]?.slug)
    }
  }, [userStep])

  // Set active step slug to demo registration if all steps one are completed
  useEffect(() => {
    if (allStepsOneCompleted && userStep === 1) {
      setActiveStepSlug("demo-registration")
    }
  }, [allStepsOneCompleted, userStep])

  useEffect(() => {
    if (activeStepSlug === "post-review" && postContentFeedback.length === 0) {
      generatePostContent()
    }

    if (
      activeStepSlug === "reply-review" &&
      replyContentFeedback.length === 0
    ) {
      generateReplyContent()
    }
  }, [activeStepSlug, postContentFeedback, replyContentFeedback])

  // Handle step one completion
  const handleStepOneCompleted = (slug: string, completed: boolean) => {
    setStepOneCompletion((prev) => ({
      ...prev,
      [slug]: completed,
    }))
  }

  // Update week one data
  const updateWeekOneData = (data: Partial<WeekOneData>) => {
    setWeekOneData((prev) => {
      if (!prev) {
        return defaultWeekOneData
      }

      return {
        ...prev,
        ...data,
      }
    })
  }

  const generatePostContent = async () => {
    setIsGeneratingContent(true)
    const { data, error } = await generatePost({ agentId: "1" })

    if (error) {
      console.error(error)
      return
    }

    if (data) {
      data.forEach((item) => {
        setPostContentFeedback((prev) => [...prev, { content: item }])
      })
    }

    setIsGeneratingContent(false)
  }

  const generateReplyContent = async () => {
    setIsGeneratingContent(true)
    const { data, error } = await generateReplies({ agentId: "1" })

    if (error) {
      console.error(error)
      return
    }

    if (data) {
      data.forEach((item) => {
        setReplyContentFeedback((prev) => [...prev, { content: item }])
      })
    }

    setIsGeneratingContent(false)
  }

  const updatePostContentFeedback = async (
    id: string,
    action: "approved" | "rejected" | undefined,
    rejectionReason?: string
  ) => {
    const newFeedback = postContentFeedback.map((item) =>
      item.content.id === id ? { ...item, action, rejectionReason } : item
    )

    setPostContentFeedback(newFeedback)
  }

  const updateReplyContentFeedback = async (
    id: string,
    action: "approved" | "rejected" | undefined,
    rejectionReason?: string
  ) => {
    const newFeedback = replyContentFeedback.map((item) =>
      item.content.id === id ? { ...item, action, rejectionReason } : item
    )

    setReplyContentFeedback(newFeedback)
  }

  const updateContentFeedback = async (
    id: string,
    type: "post" | "reply",
    action: "approved" | "rejected" | undefined,
    rejectionReason?: string
  ) => {
    if (type === "post") {
      await updatePostContentFeedback(id, action, rejectionReason)
    } else {
      await updateReplyContentFeedback(id, action, rejectionReason)
    }
  }

  const submitPostContentFeedback = async () => {
    const { data, error } = await submitPostFeedback(postContentFeedback)

    if (error) {
      console.error(error)
      toast({
        title: "Failed to submit post content feedback",
        description: error,
        variant: "destructive",
      })
    }

    if (data) {
      const newFeedback = data.map((item) => ({
        content: item,
        action: undefined,
        rejectionReason: undefined,
      })) as PostContentFeedback[]

      setPostContentFeedback(newFeedback)

      toast({
        title: "Post Feedback Submitted",
        description: "Post feedback has been submitted",
      })
    }
  }

  const submitReplyContentFeedback = async () => {
    const { data, error } = await submitReplyFeedback(replyContentFeedback)

    if (error) {
      console.error(error)
      toast({
        title: "Failed to submit reply content feedback",
        description: error,
        variant: "destructive",
      })
    }

    if (data) {
      const newFeedback = data.map((item) => ({
        content: item,
        action: undefined,
        rejectionReason: undefined,
      })) as ReplyContentFeedback[]

      setReplyContentFeedback(newFeedback)

      toast({
        title: "Reply Feedback Submitted",
        description: "Reply feedback has been submitted",
      })
    }
  }

  // Submit week one data
  const submitWeekOneData = async (data: Partial<WeekOneData>) => {
    const finalBusinessGoals = {
      ...weekOneData,
      ...data,
    } as InferInsertModel<typeof businessesTable>

    if (!process?.id) {
      console.error("No process ID found")
      return
    }

    const { error, success } = await updateBusinessGoals(
      process.id,
      finalBusinessGoals
    )

    if (error) {
      console.error(error)
      toast({
        title: "Failed to create business goals",
        description: error,
        variant: "destructive",
      })
    }

    if (success) {
      console.log("Updated business goals")
    }
  }

  return (
    <OnboardingContext.Provider
      value={{
        // Process management
        userStep,
        content,
        activeStepSlug,
        setActiveStepSlug,

        // Step one completion
        handleStepOneCompleted,
        stepOneCompletion,
        allStepsOneCompleted,

        // Authentication
        authenticated,
        setAuthenticated,

        // Process and weekly data
        process,
        updateWeekOneData,
        weekOneData,
        submitWeekOneData,

        // Display business interest
        displayBusinessInterest,

        // Post content
        isGeneratingContent,
        generatePostContent,
        generateReplyContent,

        // Content feedback
        postContentFeedback,
        setPostContentFeedback,
        replyContentFeedback,
        setReplyContentFeedback,
        updateContentFeedback,
        submitPostContentFeedback,
        submitReplyContentFeedback,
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
