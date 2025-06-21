"use client"
import React from "react"
import { useResearch } from "./research-provider"
import BasicInformationResearch from "./steps/basic-information-research"
import GoalsResearch from "./steps/goals-research"
import VoiceResearch from "./steps/voice-research"
import ReferencesResearch from "./steps/references-research"
import ReviewResearch from "./steps/review-research"

export default function ResearchContent() {
  const { formStep, isAnimatingStepChange, fullFormData, didValuesLoad } =
    useResearch()

  if (!didValuesLoad) {
    return <div>Loading...</div>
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
      {formStep === null && <div>No step selected</div>}
    </>
  )
}
