"use client"

import { User } from "@supabase/supabase-js"

import useBuild from "@/hooks/agents/use-build"
import { StepNumber } from "@/hooks/agents/enums"
import { BuildSchema, EvaluationPost } from "@/hooks/agents/types"

// import { useProgress } from "@/store/agents/use-progress"

import StepSocial from "@/components/agents/new-build/ui/form/content/step-social"
import StepCloning from "@/components/agents/new-build/ui/form/content/step-cloning"
import StepProfile from "@/components/agents/new-build/ui/form/content/step-profile"
import StepVoice from "@/components/agents/new-build/ui/form/content/step-voice"
import StepAdvanced from "@/components/agents/new-build/ui/form/content/step-advanced"
import StepEvaluation from "@/components/agents/new-build/ui/form/content/step-evaluation"
import FormDialog from "@/components/agents/new-build/form/form-dialog"
import FormLoading from "@/components/agents/new-build/form/form-loading"
import StepSubscription from "../ui/form/content/step-subscription"
import StepPayment from "../ui/form/content/step-payment"
import StepComplete from "../ui/form/content/step-complete"
import { useState } from "react"

type FormContentProps = {
  step: number
  defaultValues?: BuildSchema
  mode: "build" | "clone" | "modify"
  templateId?: string
  agentId?: string
  user?: User
}

export default function FormContent({
  step,
  defaultValues,
  mode,
  templateId,
  agentId,
  user,
}: FormContentProps) {
  const [selectedPlan, setSelectedPlan] = useState<"monthly" | "hourly">(
    "monthly"
  )

  const handlePlanChange = (plan: "monthly" | "hourly") => {
    setSelectedPlan(plan)
  }

  // const { getStageComplete, getStageStatus, updateStage, resetProgress } =
  //   useProgress()
  const {
    onNext,
    onBack,
    onDeploy,
    values,
    generatedPosts,
    showModal,
    setShowModal,
    modalContent,
    loadingConfig,
    onPayment,
    // onRedirect,
  } = useBuild({
    step,
    defaultValues,
    mode,
    templateId,
    agentId,
    user,
  })

  // useEffect(() => {
  //   const handleBeforeUnload = (event: BeforeUnloadEvent) => {
  //     event.preventDefault()
  //     event.returnValue = ""
  //   }

  //   window.addEventListener("beforeunload", handleBeforeUnload)

  //   return () => {
  //     window.removeEventListener("beforeunload", handleBeforeUnload)
  //   }
  // }, [])

  // Redirect to social if generating character and no steps. Redirect to profile if generating posts and no steps
  // useEffect(() => {
  //   if (
  //     step === StepNumber.GENERATING_CHARACTER &&
  //     loadingConfig.steps.length === 0
  //   ) {
  //     onRedirect(StepNumber.SOCIAL)
  //   } else if (
  //     step === StepNumber.GENERATING_POSTS &&
  //     loadingConfig.steps.length === 0
  //   ) {
  //     onRedirect(StepNumber.PROFILE)
  //   }
  // }, [step, loadingConfig.steps, onRedirect])

  // // Reset progress if not modifying. Complete stages if modifying
  // useEffect(() => {
  //   if (mode !== "modify") {
  //     resetProgress()
  //   } else {
  //     updateStage("stage1", "social", true)
  //     updateStage("stage1", "cloning", true)
  //     updateStage("stage2", "profile", true)
  //     updateStage("stage2", "voice", true)
  //   }
  // }, [resetProgress, mode, updateStage])

  // // Redirect to profile if generating character or cloning and not build
  // useEffect(() => {
  //   if (
  //     (step === StepNumber.GENERATING_CHARACTER ||
  //       step === StepNumber.CLONING) &&
  //     mode !== "build"
  //   ) {
  //     onRedirect(StepNumber.PROFILE)
  //   }
  // }, [step, mode, onRedirect])

  // // Mode checks
  // useEffect(() => {
  //   if (mode === "clone") {
  //     updateStage("stage1", "cloning", true)
  //   } else if (mode === "modify") {
  //     updateStage("stage1", "social", true)
  //     updateStage("stage1", "cloning", true)
  //   }
  // }, [mode, updateStage])

  // // Stage checks
  // useEffect(() => {
  //   const isStage1Complete = getStageComplete("stage1")
  //   const isStage2Complete = getStageComplete("stage2")
  //   const isSocialComplete = getStageStatus("stage1").social
  //   const notStage1 = step !== StepNumber.SOCIAL && step !== StepNumber.CLONING
  //   const evalOrGen =
  //     step === StepNumber.GENERATING_POSTS || step === StepNumber.EVALUATION

  //   if (!isStage1Complete && notStage1) {
  //     onRedirect(StepNumber.SOCIAL)
  //     toast({
  //       title: "Incomplete Steps",
  //       description: "Please complete the previous steps before continuing",
  //     })
  //   } else if (!isSocialComplete && step === StepNumber.CLONING) {
  //     onRedirect(StepNumber.SOCIAL)
  //     toast({
  //       title: "Incomplete Steps",
  //       description: "Please complete the previous steps before continuing",
  //     })
  //   } else if (!isStage2Complete && evalOrGen) {
  //     onRedirect(StepNumber.PROFILE)
  //     toast({
  //       title: "Incomplete Steps",
  //       description: "Please complete the previous steps before continuing",
  //     })
  //   }
  // }, [getStageComplete, getStageStatus, step, onRedirect])

  const renderContent = () => {
    switch (step) {
      case StepNumber.SOCIAL:
        return (
          <StepSocial
            onNext={onNext}
            onBack={onBack}
            values={values}
            mode={mode}
          />
        )
      case StepNumber.CLONING:
        return <StepCloning onNext={onNext} onBack={onBack} values={values} />
      case StepNumber.GENERATING_CHARACTER:
        return (
          <FormLoading config={loadingConfig} onBack={onBack} onNext={onNext} />
        )
      case StepNumber.PROFILE:
        return <StepProfile onNext={onNext} onBack={onBack} values={values} />
      case StepNumber.VOICE:
        return (
          <StepVoice
            onNext={onNext}
            onBack={onBack}
            values={values}
            mode={mode}
          />
        )
      case StepNumber.ADVANCED:
        return <StepAdvanced onNext={onNext} onBack={onBack} values={values} />
      case StepNumber.GENERATING_POSTS:
        return (
          <FormLoading config={loadingConfig} onBack={onBack} onNext={onNext} />
        )
      case StepNumber.EVALUATION:
        return (
          <StepEvaluation
            onDeploy={onDeploy}
            onBack={onBack}
            generatedPosts={generatedPosts as EvaluationPost[]}
          />
        )
      case StepNumber.BUILD:
        return <FormLoading config={loadingConfig} onNext={onNext} />
      case StepNumber.SUBSCRIPTION:
        return (
          <StepSubscription
            selectedPlan={selectedPlan}
            handlePlanChange={handlePlanChange}
            onNext={onNext}
            onBack={onBack}
          />
        )
      case StepNumber.PAYMENT:
        return (
          <StepPayment
            onBack={onBack}
            onPayment={onPayment}
            planType={selectedPlan}
          />
        )
      case StepNumber.COMPLETE:
        return <StepComplete onNext={onNext} onBack={onBack} />
      default:
        return <></>
    }
  }

  return (
    <>
      {renderContent()}
      <FormDialog
        showModal={showModal}
        setShowModal={setShowModal}
        modalContent={modalContent}
      />
    </>
  )
}
