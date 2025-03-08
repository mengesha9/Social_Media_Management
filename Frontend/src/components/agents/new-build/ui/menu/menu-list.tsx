"use client"

import { useProgress } from "@/store/agents/use-progress"

import { StepNumber } from "@/hooks/agents/enums"
import MenuItem from "./menu-item"
import { useEffect } from "react"
import { toast } from "@/hooks/use-toast"

const buildMenuItems = [
  {
    step: StepNumber.PROFILE,
    name: "profile",
    icon: "link",
    title: "Agent profile",
    description: "Build profile to personalize your agent",
  },
  {
    step: StepNumber.VOICE,
    name: "voice",
    icon: "user-circle",
    title: "Define voice",
    description: "Tell us how you want your agent to interact with users",
  },
  {
    step: StepNumber.ADVANCED,
    name: "advanced",
    icon: "cog-8-tooth",
    title: "Advanced settings",
    description: "Set preference for performance",
  },
]

const paymentMenuItems = [
  {
    step: StepNumber.SUBSCRIPTION,
    name: "subscription",
    icon: "cube-transparent",
    title: "Subscription selection",
    description: "Select a monthly or hourly plan",
  },
  {
    step: StepNumber.PAYMENT,
    name: "payment",
    icon: "credit-card",
    title: "Payment process",
    description: "Enter your details and complete the purchase",
  },
  {
    step: StepNumber.COMPLETE,
    name: "complete",
    icon: "rocket-launch",
    title: "Payment successful",
    description: "Your purchase is complete",
  },
]

const menuVariants = {
  build: buildMenuItems,
  payment: paymentMenuItems,
}

export default function MenuList({
  step,
  templateId,
  agentId,
  variant,
}: {
  step: number
  templateId?: string
  agentId?: string
  variant: "build" | "payment"
}) {
  const { getStageStatus, isSubmitting } = useProgress()

  const stageStatus = getStageStatus("stage2")

  useEffect(() => {
    if (isSubmitting) {
      if (!stageStatus["profile"] && !stageStatus["voice"]) {
        toast({
          title: "Incomplete Steps",
          description: `Please complete the profile and voice steps before continuing`,
        })
      } else if (!stageStatus["profile"]) {
        toast({
          title: "Incomplete Steps",
          description: `Please complete the profile step before continuing`,
        })
      } else if (!stageStatus["voice"]) {
        toast({
          title: "Incomplete Steps",
          description: `Please complete the voice step before continuing`,
        })
      }
    }
  }, [isSubmitting, stageStatus])

  return (
    <div className="flex flex-col gap-2">
      {menuVariants[variant].map((item, index) => (
        <MenuItem
          key={index}
          {...item}
          isActive={item.step === step}
          templateId={templateId}
          agentId={agentId}
          showHighlight={isSubmitting && !stageStatus[item.name]}
        />
      ))}
    </div>
  )
}
