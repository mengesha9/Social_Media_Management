"use client"
import React from "react"
import { useResearch } from "./research-provider"
import BasicInformationResearch from "./steps/basic-information-research"
import GoalsResearch from "./steps/goals-research"
import VoiceResearch from "./steps/voice-research"
import ReferencesResearch from "./steps/references-research"
import ReviewResearch from "./steps/review-research"
import { Loader2Icon } from "lucide-react"

export default function ResearchContent() {
  const { formStep, isAnimatingStepChange, fullFormData, didValuesLoad } =
    useResearch()

  if (!didValuesLoad) {
    return (
      <div className="flex h-full w-full items-center justify-center">
        <Loader2Icon className="text-muted-foreground/50 size-14 animate-spin" />
      </div>
    )
  }

  return (
    <>
      {formStep === 0 && (
        <div
          className={
            isAnimatingStepChange
              ? "animate-menu-fade-out"
              : "animate-menu-fade-in"
          }
        >
          <BasicInformationResearch defaultValues={fullFormData} />
        </div>
      )}
      {formStep === 1 && (
        <div
          className={
            isAnimatingStepChange
              ? "animate-menu-fade-out"
              : "animate-menu-fade-in"
          }
        >
          <GoalsResearch defaultValues={fullFormData} />
        </div>
      )}
      {formStep === 2 && (
        <div
          className={
            isAnimatingStepChange
              ? "animate-menu-fade-out"
              : "animate-menu-fade-in"
          }
        >
          <VoiceResearch defaultValues={fullFormData} />
        </div>
      )}
      {formStep === 3 && (
        <div
          className={
            isAnimatingStepChange
              ? "animate-menu-fade-out"
              : "animate-menu-fade-in"
          }
        >
          <ReferencesResearch defaultValues={fullFormData} />
        </div>
      )}
      {formStep === 4 && (
        <div
          className={
            isAnimatingStepChange
              ? "animate-menu-fade-out"
              : "animate-menu-fade-in"
          }
        >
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
