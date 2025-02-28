"use client"

import { useEffect } from "react"

import useBuild from "@/hooks/agents/use-build"
import { StepNumber } from "@/hooks/agents/enums"
import { BuildSchema } from "@/hooks/agents/types"

import StepOne from "@/components/agents/new-build/ui/form/content/step-one"
import StepTwo from "@/components/agents/new-build/ui/form/content/step-two"
import StepThree from "@/components/agents/new-build/ui/form/content/step-three"
import StepFour from "@/components/agents/new-build/ui/form/content/step-four"
import StepFive from "@/components/agents/new-build/ui/form/content/step-five"
import StepSix from "@/components/agents/new-build/ui/form/content/step-six"
import FormDialog from "./form-dialog"
import FormLoading from "./form-loading"

type FormContentProps = {
  step: number
  defaultValues?: BuildSchema
  mode: "build" | "clone" | "modify"
  templateId?: string
  agentId?: string
}

export default function FormContent({
  step,
  defaultValues,
  mode,
  templateId,
  agentId,
}: FormContentProps) {
  const {
    onNext,
    onBack,
    onDeploy,
    onAuthenticate,
    values,
    generatedPosts,
    showModal,
    setShowModal,
    modalContent,
    isAuthenticated,
    loadingConfig,
  } = useBuild({
    step,
    defaultValues,
    mode,
    templateId,
    agentId,
  })

  useEffect(() => {
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ""
    }

    window.addEventListener("beforeunload", handleBeforeUnload)

    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload)
    }
  }, [])

  let content = null

  const renderContent = () => {
    switch (step) {
      case StepNumber.SOCIAL:
        return (
          <StepOne
            onNext={onNext}
            onBack={onBack}
            onAuthenticate={onAuthenticate}
            values={values}
            mode={mode}
            isAuthenticated={isAuthenticated}
          />
        )
      case StepNumber.SCRAPING:
        return <StepTwo onNext={onNext} onBack={onBack} values={values} />
      case StepNumber.GENERATING_CHARACTER:
        return (
          <FormLoading config={loadingConfig} onBack={onBack} onNext={onNext} />
        )
      case StepNumber.PROFILE:
        return <StepThree onNext={onNext} onBack={onBack} values={values} />
      case StepNumber.VOICE:
        return <StepFour onNext={onNext} onBack={onBack} values={values} />
      case StepNumber.ADVANCED:
        return <StepFive onNext={onNext} onBack={onBack} values={values} />
      case StepNumber.GENERATING_POSTS:
        return (
          <FormLoading config={loadingConfig} onBack={onBack} onNext={onNext} />
        )
      case StepNumber.EVALUATION:
        return (
          <StepSix
            onDeploy={onDeploy}
            onBack={onBack}
            generatedPosts={generatedPosts}
          />
        )
      case StepNumber.BUILD:
        return (
          <FormLoading config={loadingConfig} onBack={onBack} onNext={onNext} />
        )
      default:
        return <></>
    }
  }

  return (
    <>
      {renderContent()}
      {showModal && (
        <FormDialog
          showModal={showModal}
          setShowModal={setShowModal}
          modalContent={modalContent}
        />
      )}
    </>
  )
}
