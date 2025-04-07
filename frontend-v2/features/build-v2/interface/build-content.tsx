"use client"

import { useBuild } from "@/features/build-v2/use-build"
import { Camera, Check, Cog, Link, Volume2 } from "lucide-react"
import BuildMenu from "./build-menu"
import StepEvaluation from "./steps/step-evaluation"
import StepInspiration from "./steps/step-inspiration"
import StepProfile from "./steps/step-profile"
import StepSettings from "./steps/step-settings"
import StepSocial from "./steps/step-social"
import StepVoice from "./steps/step-voice"
import { FullAgentInfo } from "@/types/agent"
import { useAgentBuild } from "@/context/build/agent-build-provider"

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

export default function BuildContent() {
  const { step } = useAgentBuild()

  switch (step) {
    case 1:
      return <StepSocial />

    // case 2:
    //   return <StepProfile />
    // case 3:
    //   return <StepVoice />
    // case 4:
    //   return <StepSettings />
    // case 5:
    //   return <StepEvaluation />
    default:
      return <div>Invalid step</div>
  }

  // const {
  //   // navigation
  //   currentStep,
  //   setCurrentStep,
  //   currentStepData,
  //   handleNextStep,
  //   handlePreviousStep,

  //   // form
  //   updateFormData,
  //   formData,

  //   // actions
  //   startScrape,
  //   scrapingStatus,
  //   resetScrapingStatus,
  //   scrapingProgress,
  //   startEvaluation,
  //   evaluationStatus,
  //   resetEvaluationStatus,
  //   deployAgent,
  //   deployStatus,
  // } = useBuild({ agent })

  // const isBuildMode = agent === undefined
  // const isSocialStep = currentStep === "social"
  // const isInspirationStep = currentStep === "inspiration"
  // const isScraping = scrapingStatus === "scraping" || scrapingStatus === "done"
  // const isGenerating =
  //   evaluationStatus === "generating" || evaluationStatus === "done"
  // const isEvaluationStep = currentStep === "evaluation"
  // const isDeploying = deployStatus === "deploying" || deployStatus === "done"

  // const displayMenu = !(
  //   (isBuildMode &&
  //     (isSocialStep ||
  //       isInspirationStep ||
  //       isGenerating ||
  //       isEvaluationStep ||
  //       isDeploying)) ||
  //   (!isBuildMode &&
  //     (isInspirationStep || isGenerating || isEvaluationStep || isDeploying))
  // )

  // return (
  //   <>
  //     {!isScraping && !isGenerating && (
  //       <div className="mt-6 flex flex-col gap-2">
  //         <h1 className="text-xl font-medium">
  //           {isBuildMode ? "Build Your Agent" : "Modify Your Agent"}
  //         </h1>
  //         <p className="text-md text-gray-700">
  //           {isBuildMode
  //             ? "Follow the instruction to build your very own, fully autonomous agent"
  //             : "Modify your agent to change its behavior"}
  //         </p>
  //       </div>
  //     )}
  //     <div className="grid grid-cols-12 gap-6">
  //       {displayMenu && (
  //         <BuildMenu
  //           menuItems={navigationItems}
  //           currentStep={currentStep}
  //           setCurrentStep={setCurrentStep}
  //           mode={mode}
  //         />
  //       )}
  //       {currentStep === "social" && (
  //         <StepSocial
  //           formData={formData}
  //           currentStepData={currentStepData}
  //           handleNextStep={handleNextStep}
  //           updateFormData={updateFormData}
  //           startScrape={startScrape}
  //           scrapingStatus={scrapingStatus}
  //           resetScrapingStatus={resetScrapingStatus}
  //           mode={mode}
  //           scrapingProgress={scrapingProgress}
  //         />
  //       )}
  //       {currentStep === "inspiration" && (
  //         <StepInspiration
  //           formData={formData}
  //           currentStepData={currentStepData}
  //           handlePreviousStep={handlePreviousStep}
  //           handleNextStep={handleNextStep}
  //           updateFormData={updateFormData}
  //           startScrape={startScrape}
  //           scrapingStatus={scrapingStatus}
  //           resetScrapingStatus={resetScrapingStatus}
  //           mode={mode}
  //         />
  //       )}
  //       {currentStep === "profile" && (
  //         <StepProfile
  //           mode={mode}
  //           formData={formData}
  //           currentStepData={currentStepData}
  //           handlePreviousStep={handlePreviousStep}
  //           handleNextStep={handleNextStep}
  //           updateFormData={updateFormData}
  //         />
  //       )}
  //       {currentStep === "voice" && (
  //         <StepVoice
  //           formData={formData}
  //           currentStepData={currentStepData}
  //           handlePreviousStep={handlePreviousStep}
  //           handleNextStep={handleNextStep}
  //           updateFormData={updateFormData}
  //           mode={mode}
  //         />
  //       )}
  //       {currentStep === "settings" && (
  //         <StepSettings
  //           formData={formData}
  //           currentStepData={currentStepData}
  //           handlePreviousStep={handlePreviousStep}
  //           handleNextStep={handleNextStep}
  //           updateFormData={updateFormData}
  //           startEvaluation={startEvaluation}
  //           evaluationStatus={evaluationStatus}
  //           resetEvaluationStatus={resetEvaluationStatus}
  //         />
  //       )}
  //       {currentStep === "evaluation" && (
  //         <StepEvaluation
  //           mode={mode}
  //           generatedPosts={[]}
  //           currentStepData={currentStepData}
  //           deployAgent={deployAgent}
  //           deployStatus={deployStatus}
  //         />
  //       )}
  //     </div>
  //   </>
  // )
}
