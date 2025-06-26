import { Progress } from "@/components/ui/progress"
import React from "react"
import useFeedback from "./feedback-provider"

export default function FeedbackFormProgress() {
  const { fullFeedbackState } = useFeedback()
  const completedStepCount = fullFeedbackState.reduce((acc, curr) => {
    if (curr.isRejected === null) {
      return acc + 1
    }
    return acc
  }, 0)
  const progressPercentage =
    (completedStepCount / fullFeedbackState.length) * 100
  return (
    <>
      <div className="mt-auto flex flex-col gap-2">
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
    </>
  )
}
