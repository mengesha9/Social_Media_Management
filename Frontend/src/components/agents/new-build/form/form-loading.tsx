"use client"

import { ClipboardIcon } from "@heroicons/react/24/outline"
import { useEffect, useState } from "react"

import Separator from "@/components/interface/separator/separator"
import { Button } from "@/components/ui/button"
import { LoadingConfig } from "@/hooks/agents/types"

type FormLoadingProps = {
  config: LoadingConfig
  onBack?: () => void
  onNext: () => void
}

export default function FormLoading({
  config,
  onBack,
  onNext,
}: FormLoadingProps) {
  const [loadingState, setLoadingState] = useState<LoadingConfig>(config)

  useEffect(() => {
    setLoadingState(config)
  }, [config])

  return (
    <FormLoadingWrapper>
      <FormLoadingHeader
        title={loadingState.details.title}
        description={loadingState.details.description}
      />
      <Separator />
      <div className="flex flex-col gap-8">
        <FormLoadingSteps steps={loadingState.steps} />
        <div className="flex justify-between">
          {onBack && (
            <Button variant="outline" size="sm" onClick={onBack}>
              Cancel
            </Button>
          )}
          <div className="flex-1 flex justify-end">
            <Button
              size="sm"
              onClick={onNext}
              disabled={!loadingState.isComplete || loadingState.isLoading}
            >
              Continue
            </Button>
          </div>
        </div>
      </div>
    </FormLoadingWrapper>
  )
}

export const FormLoadingHeader = ({
  title,
  description,
}: {
  title: string
  description: string
}) => {
  return (
    <div className="flex flex-col gap-2 items-center justify-center">
      <h3 className="text-2xl font-medium text-gray-900">{title}</h3>
      <p className="text-gray-900 text-sm text-center">{description}</p>
    </div>
  )
}

export const FormLoadingSteps = ({
  steps,
}: {
  steps: { id: number; name: string; loading: boolean; complete: boolean }[]
}) => {
  const [animatedProgress, setAnimatedProgress] = useState<
    Record<number, number>
  >({})

  useEffect(() => {
    const intervals: Record<number, NodeJS.Timeout> = {}

    steps.forEach((step) => {
      if (intervals[step.id]) {
        clearInterval(intervals[step.id])
      }

      if (step.complete) {
        intervals[step.id] = setInterval(() => {
          setAnimatedProgress((prev) => {
            const currentProgress = prev[step.id] || 0
            if (currentProgress >= 100) {
              clearInterval(intervals[step.id])
              return prev
            }

            const distance = 100 - currentProgress
            const increment = Math.max(0.5, distance * 0.08)

            return {
              ...prev,
              [step.id]: Math.min(currentProgress + increment, 100),
            }
          })
        }, 30)
      } else if (step.loading) {
        intervals[step.id] = setInterval(() => {
          setAnimatedProgress((prev) => {
            const currentProgress = prev[step.id] || 0

            if (currentProgress >= 95) {
              clearInterval(intervals[step.id])
              return prev
            }

            const baseIncrement = (95 - currentProgress) / 30
            const randomFactor = 0.5 + Math.random() * 0.5
            const increment = baseIncrement * randomFactor

            return {
              ...prev,
              [step.id]: Math.min(currentProgress + increment, 95),
            }
          })
        }, 40)
      } else {
        setAnimatedProgress((prev) => ({
          ...prev,
          [step.id]: 0,
        }))
      }
    })

    return () => {
      Object.values(intervals).forEach(clearInterval)
    }
  }, [steps])

  return (
    <div className="flex flex-col gap-2">
      {steps.map((step) => {
        const currentProgress = animatedProgress[step.id] || 0
        const displayProgress = `${Math.round(currentProgress)}%`

        return (
          <div key={step.id}>
            <div className="bg-white flex flex-col gap-2 border border-gray-200 rounded-md p-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-fit h-fit bg-white border border-gray-200 rounded-full p-2">
                    <ClipboardIcon className="w-4 h-4 text-gray-900" />
                  </div>
                  <h3 className="text-sm font-medium text-gray-900">
                    {step.name}
                  </h3>
                </div>
                <div className="text-sm font-medium text-gray-700">
                  {displayProgress}
                </div>
              </div>

              <div className="w-full bg-gray-200 rounded-full h-1.5 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-tr from-purple-800 to-purple-600 transition-all duration-300"
                  style={{
                    width: `${currentProgress}%`,
                    transition: "width 0.3s ease-out",
                  }}
                />
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}

export const FormLoadingWrapper = ({
  children,
}: {
  children: React.ReactNode
}) => {
  return (
    <div className="absolute inset-0 top-1/3 -translate-y-1/2 flex items-center justify-center mt-24">
      <div className="flex flex-col gap-6 justify-start w-[300px]">
        {children}
      </div>
    </div>
  )
}
