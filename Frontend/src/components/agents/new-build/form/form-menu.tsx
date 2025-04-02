"use client"

import { StepNumber } from "@/hooks/agents/enums"

import { useProgress } from "@/store/agents/use-progress"

import MenuList from "@/components/agents/new-build/ui/menu/menu-list"
import MenuWrapper from "@/components/agents/new-build/ui/menu/menu-wrapper"
import MenuProgress from "@/components/agents/new-build/ui/menu/menu-progress"

export default function FormMenu({
  step,
  templateId,
  agentId,
}: {
  step: number
  templateId?: string
  agentId?: string
}) {
  const { getStageProgress } = useProgress()

  if (
    step === StepNumber.SOCIAL ||
    step === StepNumber.CLONING ||
    step === StepNumber.GENERATING_CHARACTER ||
    step === StepNumber.GENERATING_POSTS ||
    step === StepNumber.EVALUATION ||
    step === StepNumber.BUILD
  ) {
    return null
  }

  const { completed, totalSteps } = getStageProgress("stage2")

  return (
    <MenuWrapper>
      {step < StepNumber.SUBSCRIPTION && (
        <MenuProgress completed={completed} totalSteps={totalSteps} />
      )}
      <MenuList
        step={step}
        templateId={templateId}
        agentId={agentId}
        variant={step < StepNumber.SUBSCRIPTION ? "build" : "payment"}
      />
    </MenuWrapper>
  )
}
