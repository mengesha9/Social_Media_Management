import { Camera, Check, Cog, Link, Volume2 } from "lucide-react"
import { NavigationItem } from "../../build-content"

export const navigationItems = [
  {
    stepNumber: 1,
    step: "social",
    icon: Camera,
    title: "Connect Social Media",
    description: "Link your social accounts for agent integration",
  },
  {
    stepNumber: 2,
    step: "inspiration",
    icon: Link,
    title: "Inspiration",
    description: "Get inspiration from other social accounts",
  },
  {
    stepNumber: 3,
    step: "profile",
    icon: Link,
    title: "Agent Profile",
    description: "Define your agent's background",
  },
  {
    stepNumber: 4,
    step: "voice",
    icon: Volume2,
    title: "Voice Configuration",
    description: "Customize how your agent communicates",
  },
  {
    stepNumber: 5,
    step: "settings",
    icon: Cog,
    title: "Advanced Settings",
    description: "Fine-tune performance and behavior parameters",
  },
  {
    stepNumber: 6,
    step: "evaluation",
    icon: Check,
    title: "Evaluation",
    description:
      "Evaluate your agent by giving feedback to the generated content",
  },
]

export default function StepHeader({
  currentStepData = 1,
}: {
  currentStepData: number
}) {
  const currentStep = navigationItems.find(
    (item) => item.stepNumber === currentStepData
  )

  return (
    <div className="flex flex-col gap-1">
      <h1 className="text-md font-medium">{currentStep!.title}</h1>
      <p className="text-sm text-gray-500">{currentStep!.description}</p>
    </div>
  )
}
