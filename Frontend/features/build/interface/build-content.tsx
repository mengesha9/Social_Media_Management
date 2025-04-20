"use client"

import { FormStep, useAgentBuild } from "@/context/build/agent-build-provider"
import { Camera, Check, Cog, Link, Volume2 } from "lucide-react"
import { useEffect } from "react"
import BuildMenu from "./build-menu"
import StepEvaluation from "./steps/step-evaluation"
import StepInspiration from "./steps/step-inspiration"
import StepProfile from "./steps/step-profile"
import StepSettings from "./steps/step-settings"
import StepSocial from "./steps/step-social"
import StepVoice from "./steps/step-voice"

export const navigationItems: {
  id: number
  step: FormStep
  icon: React.ElementType
  title: string
  description: string
}[] = [
  {
    id: 1,
    step: "social",
    icon: Camera,
    title: "Connect Social Media",
    description: "Link your social accounts for agent integration",
  },
  {
    id: 2,
    step: "inspiration",
    icon: Link,
    title: "Inspiration",
    description: "Get inspiration from other social accounts",
  },
  {
    id: 3,
    step: "profile",
    icon: Link,
    title: "Agent Profile",
    description: "Define your agent's background",
  },
  {
    id: 4,
    step: "voice",
    icon: Volume2,
    title: "Voice Configuration",
    description: "Customize how your agent communicates",
  },
  {
    id: 5,
    step: "settings",
    icon: Cog,
    title: "Advanced Settings",
    description: "Fine-tune performance and behavior parameters",
  },
  {
    id: 6,
    step: "evaluation",
    icon: Check,
    title: "Evaluation",
    description:
      "Evaluate your agent by giving feedback to the generated content",
  },
]

export default function BuildContent() {
  const { step, setStep, mode, displayHeader, evaluationLoading } =
    useAgentBuild()

  // Scroll to top when step changes
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [step]);

  let stepComponent

  switch (step) {
    case 1:
      stepComponent = <StepSocial />
      break
    case 2:
      stepComponent = <StepInspiration />
      break
    case 3:
      stepComponent = <StepProfile />
      break
    case 4:
      stepComponent = <StepVoice />
      break
    case 5:
      stepComponent = <StepSettings />
      break
    case 6:
      stepComponent = <StepEvaluation />
      break
    default:
      stepComponent = <div>Invalid step</div>
  }

  const renderMenu =
    step !== 1 && step !== 2 && step !== 6 && !evaluationLoading

  return (
    <div className="mx-16 flex flex-col gap-8 pb-16">
      {displayHeader && (
        <div className="mt-6 flex flex-col gap-2">
          <h1 className="text-xl font-medium">
            {mode === "build" ? "Build Your Agent" : "Modify Your Agent"}
          </h1>
          <p className="text-md text-gray-700">
            {mode === "build"
              ? "Follow the instruction to build your very own, fully autonomous agent"
              : "Modify your agent to change its behavior"}
          </p>
        </div>
      )}
      <div className="grid grid-cols-12 gap-8">
        {renderMenu && (
          <BuildMenu
            menuItems={navigationItems}
            currentStep={step}
            setCurrentStep={setStep}
            mode="build"
          />
        )}
        {stepComponent}
      </div>
    </div>
  )
}
