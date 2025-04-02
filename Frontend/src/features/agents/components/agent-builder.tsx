"use client"

import React, { useEffect } from "react"
import { useRouter, useSearchParams } from "next/navigation"

import BuildMenu from "@/components/agents/build/build-menu"
import StepAdvance from "@/components/agents/build/forms/step-advance"
import StepAuth, {
  AuthData,
  BackgroundData,
} from "@/components/agents/build/forms/step-auth"
import StepProfile from "@/components/agents/build/forms/step-profile"
import StepVoice from "@/components/agents/build/forms/step-voice"
import StepEval from "@/components/agents/build/forms/step-eval"
import StandardHeader from "@/components/interface/header/standard-header"
import GridLayout from "@/components/layout/grid/grid-layout"
import GridSection from "@/components/layout/grid/grid-section"
import SectionLayout from "@/components/layout/section-layout"
import AgentLoading from "@/components/agents/build/loading-states/agent-loading"
import { useAgentBuildForm } from "@/context/agent-build-provider"

interface AgentBuilderProps {
  mode?: "build" | "edit"
  params?: Promise<{ agent_id: string }>
  selectedAgentType?: string
}

const AgentBuilder: React.FC<AgentBuilderProps> = ({
  mode = "build",
  params,
  selectedAgentType = "default",
}) => {
  const router = useRouter()
  const searchParams = useSearchParams()
  const {
    form,
    buildStep,
    setBuildStep,
    progress,
    incompleteFields,
    isLoadingPosts,
    loadingProgress,
    loadingStatus,
    evaluationPosts,
    approvedPosts,
    rejectedPostsVisible,
    postFeedback,
    setPostFeedback,
    onApprovePost,
    onRejectPost,
    onApproveEvaluation,
  } = useAgentBuildForm()

  useEffect(() => {
    const handleNavigation = async () => {
      const newAgentId = params ? (await params).agent_id : null
      const formStep = searchParams.get("formStep") || "2"
      const basePath = newAgentId
        ? `/dashboard/ai-agents/newModify/${newAgentId}?formStep=${formStep}`
        : `/dashboard/ai-agents/newBuild?formStep=${formStep}`

      const currentBuildStep = searchParams.get("buildStep")

      if (
        currentBuildStep === null ||
        parseInt(currentBuildStep) !== buildStep
      ) {
        router.push(`${basePath}&buildStep=${buildStep}`, { scroll: false })
      }
    }

    handleNavigation()
  }, [params, router, searchParams, buildStep])

  const renderStepComponent = () => {
    const isLastStep = buildStep === 3
    const isFormComplete = incompleteFields.every((count) => count === 0)

    switch (buildStep) {
      case 0:
        const formValues = form.getValues()
        const authData: AuthData = {
          isComplete: true,
          data: {
            username: formValues.username || "",
            password: formValues.password || "",
            email: formValues.email || "",
          },
        }
        const backgroundData: BackgroundData = {
          isComplete: true,
          data: {
            linkedIn: formValues.linkedInURL || "",
            website: formValues.websiteURL || "",
          },
        }

        return (
          <StepAuth
            defaultData={{
              authData,
              backgroundData,
            }}
            onUpdateAuth={(values) => {
              form.setValue("username", values.username)
              form.setValue("password", values.password)
              form.setValue("email", values.email)
            }}
            onUpdateBackground={(values) => {
              form.setValue("linkedInURL", values.linkedIn)
              form.setValue("websiteURL", values.website)
            }}
            onCancel={() => router.push("/dashboard/ai-agents")}
            mode={mode === "edit" ? "modify" : "build"}
            isLastStep={isLastStep}
            onContinue={() => setBuildStep(1)}
          />
        )
      case 1:
        return (
          <StepProfile
            defaultData={form.getValues()}
            onContinue={() => setBuildStep(2)}
            onPrevious={() => setBuildStep(0)}
            onUpdateData={(values) => {
              form.setValue("name", values.name)
              form.setValue("bio", values.bio)
              form.setValue("system", values.system)
              form.setValue("lore", values.lore)
              form.setValue("postExamples", values.postExamples)
            }}
            onCancel={() => router.push("/dashboard/ai-agents")}
            mode={mode === "edit" ? "modify" : "build"}
            isLastStep={isLastStep}
          />
        )
      case 2:
        return (
          <StepVoice
            defaultData={form.getValues()}
            onContinue={() => setBuildStep(3)}
            onPrevious={() => setBuildStep(1)}
            onUpdateData={(values) => {
              form.setValue("adjectives", values.adjectives)
              form.setValue("knowledge", values.knowledge)
              form.setValue("topics", values.topics)
              form.setValue("style", values.style)
              form.setValue("template", values.template)
              form.setValue("terms", values.terms)
            }}
            onCancel={() => router.push("/dashboard/ai-agents")}
            mode={mode === "edit" ? "modify" : "build"}
            isLastStep={isLastStep}
          />
        )
      case 3:
        return (
          <StepAdvance
            defaultData={form.getValues()}
            onPrevious={() => setBuildStep(2)}
            onUpdateData={(values) => {
              form.setValue("model", values.model)
              form.setValue("suggestedReplies", values.suggestedReplies)
              form.setValue("postRange.min", values.postRange.min)
              form.setValue("postRange.max", values.postRange.max)
            }}
            onCancel={() => router.push("/dashboard/ai-agents")}
            mode={mode === "edit" ? "modify" : "build"}
            isFormComplete={isFormComplete}
          />
        )
      case 4:
        return (
          <StepEval
            onPrevious={() => setBuildStep(3)}
            onUpdateData={onApproveEvaluation}
            onCancel={() => router.push("/dashboard/ai-agents")}
            mode={mode === "edit" ? "modify" : "build"}
            isLastStep={isLastStep}
            evaluationPosts={evaluationPosts}
            isLoadingPosts={isLoadingPosts}
            onApprovePost={onApprovePost}
            onRejectPost={onRejectPost}
            approvedPosts={approvedPosts}
            rejectedPostsVisible={rejectedPostsVisible}
            postFeedback={postFeedback}
            setPostFeedback={setPostFeedback}
          />
        )
      default:
        return null
    }
  }

  const agentConfig: { [key: string]: string } = {
    x: "X",
    instagram: "Instagram",
  }

  return (
    <div className="flex flex-col gap-6">
      {isLoadingPosts ? (
        <AgentLoading
          loadingProgress={loadingProgress}
          loadingStatus={loadingStatus}
          type="posts"
        />
      ) : (
        <SectionLayout
          flexDirection="column"
          horizontalPadding="none"
          className="h-full"
        >
          <StandardHeader
            title={`${mode === "build" ? "Build" : "Modify"} your ${
              agentConfig[selectedAgentType || "AI"]
            } agent`}
            subtitle={`${
              mode === "build"
                ? "Create your Twitter agent in easy steps"
                : "Easily update your Twitter agent to keep it current"
            }`}
            size="md"
          />
          <GridLayout fullScreen columns={4} gap="md">
            <GridSection columns={1}>
              <BuildMenu
                buildStep={buildStep}
                setBuildStep={setBuildStep}
                steps={4}
                completedSteps={progress}
                mode={mode === "edit" ? "modify" : "build"}
              />
            </GridSection>
            <GridSection columns={3}>{renderStepComponent()}</GridSection>
          </GridLayout>
        </SectionLayout>
      )}
    </div>
  )
}

export default AgentBuilder
