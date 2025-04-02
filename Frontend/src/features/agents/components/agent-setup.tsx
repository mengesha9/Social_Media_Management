"use client"

import React, { useEffect } from "react"
import { useSearchParams, useRouter } from "next/navigation"
import { cn } from "@/lib/utils"

// Components
import SectionLayout from "@/components/layout/section-layout"
import StepType from "@/components/agents/build/forms/step-type"
import StepBilling from "@/components/agents/build/forms/step-billing"
import DialogBilling from "@/components/agents/build/dialogs/dialog-billing"
import DialogCreation from "@/components/agents/build/dialogs/dialog-creation"
import DialogEvaluation from "@/features/agents/components/evaluation/dialog-evaluation"
import AgentBuilder from "./agent-builder"
import { AgentBuildProvider } from "@/context/agent-build-provider"

// Constants and Types
import { AVAILABLE_AGENTS } from "@/lib/constants/agent-data"
import { useSetup } from "@/hooks"

interface AgentSetupProps {
  mode: "build" | "edit"
}

const AgentSetup: React.FC<AgentSetupProps> = ({ mode = "build" }) => {
  const router = useRouter()
  const searchParams = useSearchParams()
  const {
    formStep,
    agentSetup,
    onSelectType,
    onBack,
    onSkip,
    onEvaluationSuccess,
  } = useSetup()
  // Dialog states
  const [isPendingPayment, setIsPendingPayment] = React.useState(false)
  const [isPaymentSuccess, setIsPaymentSuccess] = React.useState(false)
  const [isEvaluationSuccess, setIsEvaluationSuccess] = React.useState(false)

  useEffect(() => {
    if (mode !== "build" || formStep === 2) return

    const basePath = `/dashboard/ai-agents/build`
    const currentBuildStep = searchParams.get("formStep")

    if (currentBuildStep === null || parseInt(currentBuildStep) !== formStep) {
      router.push(`${basePath}?formStep=${formStep}`)
    }
  }, [formStep, router, searchParams, mode])

  const handleCompletePayment = () => {
    setIsPendingPayment(false)
    setIsPaymentSuccess(true)
  }

  const handleCompleteEvaluation = () => {
    setIsEvaluationSuccess(false)
    onEvaluationSuccess()
  }

  const renderStepComponent = () => {
    switch (formStep) {
      case 0:
        return (
          <StepType
            step={formStep}
            onSubscription={() => console.log("onSubscription")}
            onSelectType={onSelectType}
            agentTypes={AVAILABLE_AGENTS}
          />
        )
      case 1:
        return (
          <StepBilling
            step={formStep}
            onBack={onBack}
            onSkip={onSkip}
            agentSetup={agentSetup}
            onPayment={() => setIsPaymentSuccess(true)}
          />
        )
      case 2:
        return (
          <AgentBuildProvider mode={mode}>
            <AgentBuilder
              mode={mode}
              selectedAgentType={agentSetup.agentType}
            />
          </AgentBuildProvider>
        )
      default:
        return null
    }
  }

  return (
    <>
      <DialogCreation
        isOpen={isPaymentSuccess}
        toggleOpen={() => setIsPaymentSuccess((prev) => !prev)}
      />
      <DialogBilling
        isOpen={isPendingPayment}
        toggleOpen={() => setIsPendingPayment((prev) => !prev)}
        agentSetup={agentSetup}
        onComplete={handleCompletePayment}
      />
      <DialogEvaluation
        isOpen={isEvaluationSuccess}
        toggleOpen={() => setIsEvaluationSuccess((prev) => !prev)}
        onCompleteEvaluation={handleCompleteEvaluation}
      />
      <SectionLayout
        flexDirection="column"
        horizontalPadding="none"
        className={cn(
          `w-full mt-12`,
          formStep < 2 ? "max-w-screen-lg mx-auto" : ""
        )}
      >
        {renderStepComponent()}
      </SectionLayout>
    </>
  )
}

export default AgentSetup
