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
import { CharacterSchema, Model } from "@/lib/types/agent"
import { characterSchemaToAgentState } from "@/lib/utils/agent-transforms"

// Hooks
import { useSetup } from "@/hooks"
import { useCreateAgent } from "../api/create-agent"

interface AgentSetupProps {
  mode: "build" | "edit"
}

const AgentSetup: React.FC<AgentSetupProps> = ({ mode = "build" }) => {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { mutate: createAgent } = useCreateAgent()
  const {
    formStep,
    agentSetup,
    onSelectType,
    onBack,
    onSkip,
    onPaymentSuccess: useSetupPaymentSuccess,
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

  const handleBuildAgent = async (values: CharacterSchema) => {
    const agentState = characterSchemaToAgentState(values, mode)

    if (!agentSetup.payment) {
      setIsPendingPayment(true)
      return
    }

    if (agentSetup.evaluation) {
      setIsEvaluationSuccess(true)
      return
    }

    try {
      const agentData = {
        agent: {
          id: "",
          userId: "",
          name: agentState.profileData?.data?.name || "",
          clients: ["twitter"],
          modelProvider: "together",
          voiceModel: Model.CLAUDE_3_SONNET,
          characterId: agentSetup.agentType,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
        behaviorLimits: {
          id: "",
          agentId: "",
          requiresPostAndReplyApproval: true,
          twitter: {
            maxPostsPerDay: parseInt(
              agentState.advanceData?.data?.postRange?.max?.toString() || "120"
            ),
            minPostsPerDay: parseInt(
              agentState.advanceData?.data?.postRange?.min?.toString() || "60"
            ),
            maxRepliesPerDay: 100,
            minRepliesPerDay: 50,
            maxLikesPerDay: 200,
            minLikesPerDay: 100,
            maxRetweetsPerDay: 50,
            minRetweetsPerDay: 20,
          },
        },
        auth: {
          id: "",
          agentId: "",
          twitter: {
            username: agentState.authData?.data?.username || "",
            password: agentState.authData?.data?.password || "",
            email: agentState.authData?.data?.email || "",
          },
        },
        backgroundData: {
          id: "",
          agentId: "",
          linkedIn: agentState.backgroundData?.data?.linkedIn || "",
          website: agentState.backgroundData?.data?.website || "",
        },
      }

      createAgent(agentData, {
        onSuccess: (response) => {
          router.push(`/dashboard/ai-agents/${response.agentId}`)
        },
      })
    } catch (error) {
      console.error("Error creating agent:", error)
    }
  }

  const handleCompletePayment = () => {
    setIsPendingPayment(false)
    useSetupPaymentSuccess()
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
            onPayment={useSetupPaymentSuccess}
          />
        )
      case 2:
        return (
          <AgentBuildProvider mode={mode}>
            <AgentBuilder
              mode={mode}
              onBuildAgent={handleBuildAgent}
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
