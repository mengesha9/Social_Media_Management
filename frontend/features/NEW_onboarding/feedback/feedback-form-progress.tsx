"use client"
import { Progress } from "@/components/ui/progress"
import React from "react"
import useFeedback from "./feedback-provider"

export default function FeedbackFormProgress() {
  const { fullFeedbackState, isRefining } = useFeedback()
  const completedStepCount = fullFeedbackState.reduce((acc, curr) => {
    if (curr.isRejected !== null) {
      return acc + 1
    }
    return acc
  }, 0)
  const progressPercentage = isRefining
    ? 0
    : (completedStepCount / fullFeedbackState.length) * 100
  return (
    <div
      className={`${isRefining ? "opacity-50" : ""} mt-auto flex flex-col gap-2`}
    >
      <div className="flex items-center justify-between">
        <span className="text-muted-foreground flex items-center gap-1">
          <h3 className="text-sm font-medium">Completion</h3>
        </span>
        <span className="text-muted-foreground text-xs">
          {progressPercentage.toFixed(0)}%
        </span>
      </div>
      <Progress value={progressPercentage} />
    </div>
  )
}
