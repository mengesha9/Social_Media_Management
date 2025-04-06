"use client"

import { AgentSchema } from "@/new-src/actions/types/agent"
import { CharacterSchema } from "@/new-src/hooks/build/types"
import { useBuild } from "@/new-src/hooks/build/use-build"
import { Camera, Check, Cog, Link, Volume2 } from "lucide-react"
import BuildHeader from "./build-header"
import BuildMenu from "./build-menu"
import BuildWrapper from "./build-wrapper"
import StepEvaluation from "./steps/step-evaluation"
import StepInspiration from "./steps/step-inspiration"
import StepProfile from "./steps/step-profile"
import StepSettings from "./steps/step-settings"
import StepSocial from "./steps/step-social"
import StepVoice from "./steps/step-voice"

export type BuildStep =
  | "social"
  | "profile"
  | "voice"
  | "settings"
  | "inspiration"
  | "evaluation"

export type NavigationItem = {
  step: BuildStep
  icon: React.ElementType
  title: string
  description: string
}

export const navigationItems: NavigationItem[] = [
  {
    step: "social",
    icon: Camera,
    title: "Connect Social Media",
    description: "Link your social accounts for agent integration",
  },
  {
    step: "inspiration",
    icon: Link,
    title: "Inspiration",
    description: "Get inspiration from other social accounts",
  },
  {
    step: "profile",
    icon: Link,
    title: "Agent Profile",
    description: "Define your agent's background",
  },
  {
    step: "voice",
    icon: Volume2,
    title: "Voice Configuration",
    description: "Customize how your agent communicates",
  },
  {
    step: "settings",
    icon: Cog,
    title: "Advanced Settings",
    description: "Fine-tune performance and behavior parameters",
  },
  {
    step: "evaluation",
    icon: Check,
    title: "Evaluation",
    description:
      "Evaluate your agent by giving feedback to the generated content",
  },
]

export default function BuildContent({
  mode,
  character,
  agent,
}: {
  mode: "build" | "edit"
  character?: CharacterSchema
  agent?: AgentSchema
}) {
  const {
    // navigation
    currentStep,
    setCurrentStep,
    currentStepData,
    handleNextStep,
    handlePreviousStep,

    // form
    updateFormData,
    formData,

    // actions
    startScrape,
    scrapingStatus,
    resetScrapingStatus,
    scrapingProgress,
    startEvaluation,
    evaluationStatus,
    resetEvaluationStatus,
    deployAgent,
    deployStatus,
  } = useBuild({ character, agent, mode })

  const isBuildMode = mode === "build"
  const isEditMode = mode === "edit"
  const isSocialStep = currentStep === "social"
  const isInspirationStep = currentStep === "inspiration"
  const isScraping = scrapingStatus === "scraping" || scrapingStatus === "done"
  const isGenerating =
    evaluationStatus === "generating" || evaluationStatus === "done"
  const isEvaluationStep = currentStep === "evaluation"
  const isDeploying = deployStatus === "deploying" || deployStatus === "done"

  const displayMenu = !(
    (isBuildMode &&
      (isSocialStep ||
        isInspirationStep ||
        isGenerating ||
        isEvaluationStep ||
        isDeploying)) ||
    (isEditMode &&
      (isInspirationStep || isGenerating || isEvaluationStep || isDeploying))
  )

  return (
    <>
      {!isScraping && !isGenerating && <BuildHeader mode={mode} />}
      <BuildWrapper>
        {displayMenu && (
          <BuildMenu
            menuItems={navigationItems}
            currentStep={currentStep}
            setCurrentStep={setCurrentStep}
            mode={mode}
          />
        )}
        {currentStep === "social" && (
          <StepSocial
            formData={formData}
            currentStepData={currentStepData}
            handleNextStep={handleNextStep}
            updateFormData={updateFormData}
            startScrape={startScrape}
            scrapingStatus={scrapingStatus}
            resetScrapingStatus={resetScrapingStatus}
            mode={mode}
            scrapingProgress={scrapingProgress}
          />
        )}
        {currentStep === "inspiration" && (
          <StepInspiration
            formData={formData}
            currentStepData={currentStepData}
            handlePreviousStep={handlePreviousStep}
            handleNextStep={handleNextStep}
            updateFormData={updateFormData}
            startScrape={startScrape}
            scrapingStatus={scrapingStatus}
            resetScrapingStatus={resetScrapingStatus}
            mode={mode}
          />
        )}
        {currentStep === "profile" && (
          <StepProfile
            mode={mode}
            formData={formData}
            currentStepData={currentStepData}
            handlePreviousStep={handlePreviousStep}
            handleNextStep={handleNextStep}
            updateFormData={updateFormData}
          />
        )}
        {currentStep === "voice" && (
          <StepVoice
            formData={formData}
            currentStepData={currentStepData}
            handlePreviousStep={handlePreviousStep}
            handleNextStep={handleNextStep}
            updateFormData={updateFormData}
            mode={mode}
          />
        )}
        {currentStep === "settings" && (
          <StepSettings
            formData={formData}
            currentStepData={currentStepData}
            handlePreviousStep={handlePreviousStep}
            handleNextStep={handleNextStep}
            updateFormData={updateFormData}
            startEvaluation={startEvaluation}
            evaluationStatus={evaluationStatus}
            resetEvaluationStatus={resetEvaluationStatus}
          />
        )}
        {currentStep === "evaluation" && (
          <StepEvaluation
            mode={mode}
            generatedPosts={[]}
            currentStepData={currentStepData}
            deployAgent={deployAgent}
            deployStatus={deployStatus}
          />
        )}
      </BuildWrapper>
    </>
  )
}
