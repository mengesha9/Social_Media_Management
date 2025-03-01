"use client"

import useBuild from "@/hooks/agents/use-build"
import { StepNumber } from "@/hooks/agents/enums"
import { BuildSchema } from "@/hooks/agents/types"

import StepSocial from "@/components/agents/new-build/ui/form/content/step-social"
import StepCloning from "@/components/agents/new-build/ui/form/content/step-cloning"
import StepProfile from "@/components/agents/new-build/ui/form/content/step-profile"
import StepVoice from "@/components/agents/new-build/ui/form/content/step-voice"
import StepAdvanced from "@/components/agents/new-build/ui/form/content/step-advanced"
import StepEvaluation from "@/components/agents/new-build/ui/form/content/step-evaluation"
import FormDialog from "@/components/agents/new-build/form/form-dialog"
import FormLoading from "@/components/agents/new-build/form/form-loading"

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

  const renderContent = () => {
    switch (step) {
      case StepNumber.SOCIAL:
        return (
          <StepSocial
            onNext={onNext}
            onBack={onBack}
            onAuthenticate={onAuthenticate}
            values={values}
            mode={mode}
            isAuthenticated={isAuthenticated}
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
        return <StepVoice onNext={onNext} onBack={onBack} values={values} />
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
      <FormDialog
        showModal={showModal}
        setShowModal={setShowModal}
        modalContent={modalContent}
      />
    </>
  )
}
