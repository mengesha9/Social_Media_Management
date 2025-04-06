"use client"

import { useBuild } from "@/new-src/hooks/build/use-build"
import { Camera, Cog, Link, Volume2 } from "lucide-react"
import BuildMenu from "./build-menu"
import BuildWrapper from "./build-wrapper"
import StepProfile from "./steps/step-profile"
import StepSettings from "./steps/step-settings"
import StepSocial from "./steps/step-social"
import StepVoice from "./steps/step-voice"

export type BuildStep = "social" | "profile" | "voice" | "settings"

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
]

export default function Build() {
  const {
    currentStep,
    setCurrentStep,
    currentStepData,
    handleNextStep,
    handlePreviousStep,
    updateFormData,
    formData,
  } = useBuild()

  return (
    <BuildWrapper>
      <BuildMenu
        menuItems={navigationItems}
        currentStep={currentStep}
        setCurrentStep={setCurrentStep}
      />
      {currentStep === "social" && (
        <StepSocial
          formData={formData}
          currentStepData={currentStepData}
          handlePreviousStep={handlePreviousStep}
          handleNextStep={handleNextStep}
          updateFormData={updateFormData}
        />
      )}
      {currentStep === "profile" && (
        <StepProfile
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
        />
      )}
      {currentStep === "settings" && (
        <StepSettings
          formData={formData}
          currentStepData={currentStepData}
          handlePreviousStep={handlePreviousStep}
          handleNextStep={handleNextStep}
          updateFormData={updateFormData}
        />
      )}
    </BuildWrapper>
  )
}
