"use client"
import useFeedback from "./feedback-provider"
import { Loader2Icon } from "lucide-react"
import FeedbackForm from "./feedback-form"
import FeedbackReview from "./feedback-review"

import FeedbackRefiningLoader from "./feedback-refining-loader"

export default function FeedbackContent() {
  const { formStep, isAnimatingStepChange, didValuesLoad, isRefining, user } =
    useFeedback()

  if (!didValuesLoad) {
    return (
      <div className="flex h-full w-full items-center justify-center">
        <Loader2Icon className="text-muted-foreground/50 size-14 animate-spin" />
      </div>
    )
  }

  if (isRefining) {
    return <FeedbackRefiningLoader user={user} />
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
          <FeedbackForm type="post" />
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
          <FeedbackForm type="reply" />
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
          <FeedbackReview />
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
