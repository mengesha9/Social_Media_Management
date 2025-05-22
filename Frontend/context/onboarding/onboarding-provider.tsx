"use client"

import TwitterIcon from "@/components/interface/brand-icons/twitter-icon"
import { CalendarArrowDown, FlameIcon, StoreIcon, UserIcon } from "lucide-react"
import { createContext, useContext, useEffect, useState } from "react"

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
    title: "Week One",
    description:
      "Create a custom agent that will help you generate content for your business.",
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
    title: "Week Two",
    description:
      "Create a custom agent that will help you generate content for your business.",
    content: [
      {
        icon: UserIcon,
        title: "Week Two Form One",
        description:
          "Create a custom agent that will help you generate content for your business.",
        slug: "week-two-form-one",
      },
      {
        icon: UserIcon,
        title: "Week Two Form Two",
        description:
          "Create a custom agent that will help you generate content for your business.",
        slug: "week-two-form-two",
      },
      {
        icon: UserIcon,
        title: "Demo",
        description:
          "Create a custom agent that will help you generate content for your business.",
        slug: "demo-registration",
      },
    ],
  },
  {
    step: 3,
    title: "Week Three",
    description:
      "Create a custom agent that will help you generate content for your business.",
    content: [
      {
        icon: UserIcon,
        title: "Week Three Form One",
        description:
          "Create a custom agent that will help you generate content for your business.",
        slug: "week-three-form-one",
      },
      {
        icon: UserIcon,
        title: "Week One Form One",
        description:
          "Create a custom agent that will help you generate content for your business.",
        slug: "week-three-form-two",
      },
      {
        icon: UserIcon,
        title: "Demo",
        description:
          "Create a custom agent that will help you generate content for your business.",
        slug: "demo-registration",
      },
    ],
  },
]

interface OnboardingContextType {
  content: OnboardingItem
  activeStepSlug: string | undefined
  setActiveStepSlug: (slug: string) => void
}

const OnboardingContext = createContext<OnboardingContextType | undefined>(
  undefined
)

export function OnboardingProvider({
  children,
}: {
  children: React.ReactNode
}) {
  const [activeStepSlug, setActiveStepSlug] = useState<string>()
  const [content, setContent] = useState<OnboardingItem>({
    step: 1,
    title: "",
    description: "",
    content: [],
  })

  const userStep = 2

  useEffect(() => {
    const currentWeek = onboardingOutline.find((item) => item.step === userStep)
    if (currentWeek) {
      setContent(currentWeek)
      setActiveStepSlug(currentWeek.content?.[0]?.slug)
    }
  }, [userStep])

  return (
    <OnboardingContext.Provider
      value={{ content, activeStepSlug, setActiveStepSlug }}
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
