"use client"

import { useProgress } from "@/store/agents/use-progress"

import { StepNumber } from "@/hooks/agents/enums"
import MenuItem from "./menu-item"
import { useEffect } from "react"
import { toast } from "@/hooks/use-toast"

const menuItems = [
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

export default function MenuList({
  step,
  templateId,
  agentId,
}: {
  step: number
  templateId?: string
  agentId?: string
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
      {menuItems.map((item, index) => (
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
