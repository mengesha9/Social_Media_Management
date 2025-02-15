"use client"

import React, { useEffect, useState } from "react"

import { cn } from "@/lib/utils"

import SectionLayout from "@/components/layout/section-layout"
import StepType from "@/components/agents/build/forms/step-type"
import StepBilling from "@/components/agents/build/forms/step-billing"
import DialogBilling from "@/components/agents/build/dialogs/dialog-billing"
import DialogCreation from "@/components/agents/build/dialogs/dialog-creation"
import { Progress } from "@/components/ui/progress"
import { Button } from "@/components/ui/button"

import DialogEvaluation from "@/features/agents/components/evaluation/dialog-evaluation"
import BuildAgent, {
  CharacterSchema,
} from "@/features/agents/components/build-agent"
import { AVAILABLE_AGENTS } from "@/lib/constants/agent-data"
import { useSetup } from "@/hooks/use-setup"
import { AgentState, Model } from "@/hooks/use-agent"
import { useSearchParams } from "next/navigation"
import { useRouter } from "next/navigation"
import { useCreateAgent } from "../api/create-agent"
import AgentLoading from "@/components/agents/build/loading-states/agent-loading"

const BuildSetup = ({ mode = "build" }: { mode: "build" | "edit" }) => {
  const { mutate: createAgent } = useCreateAgent()
  const [isPendingPayment, setIsPendingPayment] = useState(false)
  const [isPaymentSuccess, setIsPaymentSuccess] = useState(false)
  const [isInitializing, setIsInitializing] = useState(false)
  const [loadingProgress, setLoadingProgress] = useState(0)
  const [loadingStatus, setLoadingStatus] = useState("Initializing...")
  const [showSuccess, setShowSuccess] = useState(false)
  const [createdAgentId, setCreatedAgentId] = useState<string>("")
  const [isEvaluationSuccess, setIsEvaluationSuccess] = useState(false)
  const {
    formStep,
    agentSetup,
    onSelectType,
    onBack,
    onSkip,
    onPaymentSuccess: useSetupPaymentSuccess,
    onEvaluationSuccess,
  } = useSetup()

  const router = useRouter()
  const searchParams = useSearchParams()

  useEffect(() => {
    const handleNavigation = async () => {
      if (mode !== "build" || formStep === 2) return
      const basePath = `/dashboard/ai-agents/build`
      const currentBuildStep = searchParams.get("formStep")

      if (
        currentBuildStep === null ||
        parseInt(currentBuildStep) !== formStep
      ) {
        router.push(`${basePath}?formStep=${formStep}`)
      }
    }

    handleNavigation()
  }, [formStep, router, searchParams, mode])

  useEffect(() => {
    if (isInitializing) {
      // Start at 0%
      setLoadingProgress(0)
      setLoadingStatus("Initializing agent...")

      // Smoothly progress to 40%
      const timer1 = setInterval(() => {
        setLoadingProgress((prev) => {
          if (prev < 40) return prev + 0.5
          return prev
        })
      }, 50)

      // Move to 72% after reaching 40%
      const timer2 = setTimeout(() => {
        clearInterval(timer1)
        setLoadingStatus("Configuring settings...")

        // Smoothly progress from 40% to 72%
        const timer3 = setInterval(() => {
          setLoadingProgress((prev) => {
            if (prev < 72) return prev + 0.5
            return prev
          })
        }, 100)

        // Clean up timer3 when component unmounts
        return () => clearInterval(timer3)
      }, 4000)

      return () => {
        clearInterval(timer1)
        clearTimeout(timer2)
      }
    }
  }, [isInitializing])

  // Function to handle successful agent creation
  const handleAgentCreated = (agentId: string) => {
    setCreatedAgentId(agentId)
    setLoadingStatus("Agent created successfully!")
    setLoadingProgress(100)
    // Show success state after a brief delay
    setTimeout(() => {
      setShowSuccess(true)
    }, 500)
  }

  const onSubscription = () => {
    console.log("onSubscription")
  }

  const onBuildAgent = (agentValues: AgentState) => {
    console.log("onBuildAgent", agentValues)
    if (agentSetup.payment) {
      // Transform the data to match the API schema with null checks
      const agentData = {
        name: agentValues.profileData?.data?.name || "",
        clients: ["twitter"], // Default to Twitter for now
        plugins: [],
        topics: agentValues.voiceData?.data?.topics || [],
        system: agentValues.profileData?.data?.system || "",
        adjectives: agentValues.voiceData?.data?.adjectives || [],
        style: {
          all: agentValues.voiceData?.data?.style || [],
          chat: [],
          post: [],
        },
        modelProvider: "together",
        settings: {
          model:
            agentValues.advanceData?.data?.model ||
            "meta-llama/Meta-Llama-3.1-8B-Instruct-Turbo-128K",
          TWITTER_USERNAME: agentValues.authData?.data?.username || "",
          TWITTER_PASSWORD: agentValues.authData?.data?.password || "",
          TWITTER_EMAIL: agentValues.authData?.data?.email || "",
          POST_INTERVAL_MIN:
            agentValues.advanceData?.data?.postRange?.min?.toString() || "60",
          POST_INTERVAL_MAX:
            agentValues.advanceData?.data?.postRange?.max?.toString() || "120",
        },
        bio: agentValues.profileData?.data?.bio || [],
        lore: agentValues.profileData?.data?.lore || [],
        knowledge: agentValues.voiceData?.data?.knowledge || [],
        messageExamples: [],
        postExamples: agentValues.profileData?.data?.postExamples || [],
        linkedIn: agentValues.backgroundData?.data?.linkedIn || "",
        website: agentValues.backgroundData?.data?.website || "",
      }

      console.log("finalBuild", agentData)
      try {
        setIsInitializing(true)
        createAgent(
          { json: agentData },
          {
            onSuccess: (response) => {
              handleAgentCreated(response.agentId)
            },
            onError: (error) => {
              setIsInitializing(false)
              console.error("Error creating agent:", error)
              // TODO: Handle error state
            },
          }
        )
      } catch (error) {
        setIsInitializing(false)
        console.error("Error creating agent:", error)
        // TODO: Handle error state
      }
    } else if (agentSetup.evaluation) {
      setIsEvaluationSuccess(true)
    } else {
      setIsPendingPayment(true)
    }
  }

  const onCompletePayment = () => {
    setIsPendingPayment(false)
    useSetupPaymentSuccess()
  }

  const onCompleteEvaluation = () => {
    setIsEvaluationSuccess(false)
    onEvaluationSuccess()
  }

  let stepComponent

  switch (formStep) {
    case 0:
      stepComponent = (
        <StepType
          step={formStep}
          onSubscription={onSubscription}
          onSelectType={onSelectType}
          agentTypes={AVAILABLE_AGENTS}
        />
      )
      break
    case 1:
      stepComponent = (
        <StepBilling
          step={formStep}
          onBack={onBack}
          onSkip={onSkip}
          agentSetup={agentSetup}
          onPayment={useSetupPaymentSuccess}
        />
      )
      break
    case 2:
      stepComponent = (
        <BuildAgent
          mode={mode}
          onBuildAgent={(agentValues: CharacterSchema) => {
            onBuildAgent(agentValues as unknown as AgentState)
          }}
          selectedAgentType={agentSetup.agentType}
        />
      )
      break
    default:
      stepComponent = <></>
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
        onComplete={onCompletePayment}
      />
      <DialogEvaluation
        isOpen={isEvaluationSuccess}
        toggleOpen={() => setIsEvaluationSuccess((prev) => !prev)}
        onCompleteEvaluation={onCompleteEvaluation}
      />
      <SectionLayout
        flexDirection="column"
        horizontalPadding="none"
        className={cn(
          `w-full mt-12`,
          formStep < 2 ? "max-w-screen-lg mx-auto" : "",
          isInitializing ? "h-screen" : ""
        )}
      >
        {isInitializing ? (
          <AgentLoading
            loadingProgress={loadingProgress}
            loadingStatus={loadingStatus}
            showSuccess={showSuccess}
            createdAgentId={createdAgentId}
          />
        ) : (
          stepComponent
        )}
      </SectionLayout>
      <style jsx global>{`
        footer {
          display: ${isInitializing ? "none" : "flex"};
        }
      `}</style>
    </>
  )
}

export default BuildSetup
