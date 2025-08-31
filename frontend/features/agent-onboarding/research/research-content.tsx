"use client"
import React from "react"
import { useResearch } from "./research-provider"
import BasicInformationResearch from "./steps/basic-information-research"
import GoalsResearch from "./steps/goals-research"
import VoiceResearch from "./steps/voice-research"
import PostLengthResearch from "./steps/post-length-research"
import ReferencesResearch from "./steps/references-research"
import ReviewResearch from "./steps/review-research"
import { Loader2Icon } from "lucide-react"

export default function ResearchContent() {
  const { formStep, isAnimatingStepChange, fullFormData, didValuesLoad, platform } = useResearch()

  console.log("=== ResearchContent Render ===")
  console.log("Current formStep:", formStep)
  console.log("Platform:", platform)
  console.log("Did values load:", didValuesLoad)
  console.log("Is animating:", isAnimatingStepChange)

  if (!didValuesLoad) {
    console.log("Values not loaded yet, showing spinner")
    return (
      <div className="flex h-full w-full items-center justify-center">
        <Loader2Icon className="text-muted-foreground/50 size-14 animate-spin" />
      </div>
    )
  }

  console.log("Determining which step to render...")
  console.log("Step 3 check: formStep === 3 && platform === 'linkedin':", formStep === 3 && platform === "linkedin")
  console.log("Step 4 check: formStep === 4:", formStep === 4)

  return (
    <>
      {formStep === 0 && (
        <div className={isAnimatingStepChange ? "animate-menu-fade-out" : "animate-menu-fade-in"}>
          <BasicInformationResearch defaultValues={fullFormData} />
        </div>
      )}
      {formStep === 1 && (
        <div className={isAnimatingStepChange ? "animate-menu-fade-out" : "animate-menu-fade-in"}>
          <GoalsResearch defaultValues={fullFormData} />
        </div>
      )}
      {formStep === 2 && (
        <div className={isAnimatingStepChange ? "animate-menu-fade-out" : "animate-menu-fade-in"}>
          <VoiceResearch defaultValues={fullFormData} />
        </div>
      )}
      {formStep === 3 && platform === "linkedin" && (
        <div className={isAnimatingStepChange ? "animate-menu-fade-out" : "animate-menu-fade-in"}>
          <PostLengthResearch defaultValues={fullFormData} />
        </div>
      )}
      {formStep === 4 && (
        <div className={isAnimatingStepChange ? "animate-menu-fade-out" : "animate-menu-fade-in"}>
          <ReferencesResearch defaultValues={fullFormData} />
        </div>
      )}
      {formStep === 5 && (
        <div className={isAnimatingStepChange ? "animate-menu-fade-out" : "animate-menu-fade-in"}>
          <ReviewResearch />
        </div>
      )}
      {formStep === null && (
        <div className="flex h-full w-full items-center justify-center">
          <Loader2Icon className="text-muted-foreground/50 size-14 animate-spin" />
        </div>
      )}
    </>
  )
}
