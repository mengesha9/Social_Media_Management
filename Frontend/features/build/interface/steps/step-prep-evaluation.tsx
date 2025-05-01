"use client"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { useAgentBuild } from "@/context/build/agent-build-provider"
import { useEffect, useState } from "react"
import { ProgressStep } from "./ui/progress-step"

export const StepPrepEvaluation = ({
  isLoading,
  cancelLoading,
}: {
  isLoading: boolean
  cancelLoading: () => void
}) => {
  const { setStep, setDisplayHeader } = useAgentBuild()
  const [evaluationProgress, setEvaluationProgress] = useState(0)
  const [postProgress, setPostProgress] = useState(0)

  useEffect(() => {
    setDisplayHeader(false)

    return () => {
      setDisplayHeader(true)
    }
  }, [setDisplayHeader])

  // Start first progress bar animation immediately, but slower
  useEffect(() => {
    let evaluationInterval: NodeJS.Timeout | null = null

    evaluationInterval = setInterval(() => {
      setEvaluationProgress((prev) => {
        const newProgress = prev + 1
        if (newProgress >= 100) {
          if (evaluationInterval) clearInterval(evaluationInterval)
          return 100
        }
        return newProgress
      })
    }, 50) // Slowed down from 30ms to 50ms

    return () => {
      if (evaluationInterval) clearInterval(evaluationInterval)
    }
  }, [])

  // Start the second progress bar after the first one reaches 100%, but slower
  useEffect(() => {
    if (evaluationProgress === 100) {
      let postInterval: NodeJS.Timeout | null = null

      postInterval = setInterval(() => {
        setPostProgress((prev) => {
          const newProgress = prev + 1

          // If we reach 90% and still loading, pause
          if (newProgress >= 90 && isLoading) {
            if (postInterval) clearInterval(postInterval)
            return 90
          }

          // If loading is done, go to 100%
          if (!isLoading && newProgress >= 90) {
            if (postInterval) clearInterval(postInterval)
            return 100
          }

          // If we reach 100%, stop interval
          if (newProgress >= 100) {
            if (postInterval) clearInterval(postInterval)
            return 100
          }

          return newProgress
        })
      }, 50) // Slowed down from 30ms to 50ms

      return () => {
        if (postInterval) clearInterval(postInterval)
      }
    }
  }, [evaluationProgress, isLoading])

  // Force progress to 100% when loading completes
  useEffect(() => {
    if (!isLoading && postProgress >= 90) {
      setPostProgress(100)
    }
  }, [isLoading, postProgress])

  return (
    <div className="col-span-4 col-start-5 mt-32 flex flex-col gap-4">
      <div className="flex flex-col justify-center gap-2 text-center">
        <h3 className="text-xl font-medium">Evaluation Preparation</h3>
        <p className="text-muted-foreground text-sm">
          We are preparing your evaluation data and generating posts to evaluate
          your agent.
        </p>
      </div>
      <Separator />
      <div className="flex flex-col gap-2">
        <ProgressStep
          title="Creating Evaluation Data"
          progress={evaluationProgress}
        />
        <ProgressStep title="Generating Posts" progress={postProgress} />
      </div>
      <div className="flex flex-row justify-between">
        <Button
          onClick={cancelLoading}
          className="w-fit"
          size="sm"
          variant="outline"
        >
          Cancel
        </Button>
        <Button
          onClick={() => setStep(6)}
          disabled={isLoading || postProgress < 100}
          className="w-fit"
          size="sm"
        >
          Next
        </Button>
      </div>
    </div>
  )
}
