"use client"

import { CheckIcon, ArrowRightIcon } from "lucide-react"
import Link from "next/link"
import { useState } from "react"

interface Step {
  id: number
  title: string
  description: string
  completed: boolean
  current?: boolean
  route?: string
}

interface HorizontalStepperProps {
  steps: Step[]
}

export function HorizontalStepper({ steps }: HorizontalStepperProps) {
  const initialStep = steps.find((step) => step.current) || steps[0]
  const [selectedStep, setSelectedStep] = useState<Step>(initialStep)

  return (
    <div className="bg-accent-background dark:bg-card border-border overflow-hidden rounded-lg border">
      <div className="flex">
        {/* Left side - Compact vertical stepper */}
        <div className="bg-muted dark:bg-muted/50 border-border flex flex-col border-r px-6 py-8">
          {steps.map((step, index) => (
            <button
              key={step.id}
              onClick={() => setSelectedStep(step)}
              className="relative flex items-center py-2 cursor-pointer hover:opacity-80 transition-opacity w-full text-left"
            >
              {/* Connecting line to next step */}
              {index < steps.length - 1 && (
                <div className="bg-border-hover dark:bg-muted-less absolute top-6 left-[11px] h-6 w-0.5" />
              )}

              {/* Step indicator */}
              <div
                className={`relative z-10 flex h-6 w-6 items-center justify-center rounded-full border-2 transition-all duration-300 ${
                  step.completed
                    ? "bg-success border-success text-success-foreground"
                    : selectedStep.id === step.id
                      ? "bg-primary border-primary text-primary-foreground"
                      : "bg-muted dark:bg-card border-border text-muted-foreground"
                }`}
              >
                {step.completed ? (
                  <CheckIcon className="h-3 w-3" />
                ) : (
                  <span className="text-xs font-medium">{step.id}</span>
                )}
              </div>

              {/* Step title */}
              <span
                className={`ml-3 text-sm font-medium transition-colors duration-300 ${
                  step.completed
                    ? "text-foreground-secondary"
                    : selectedStep.id === step.id
                      ? "text-foreground"
                      : "text-muted-foreground"
                }`}
              >
                {step.title}
              </span>
            </button>
          ))}
        </div>

        {/* Right side - Current step content */}
        <div className="relative flex-1 p-8">
          <div className="mb-6">
            <h3 className="text-foreground mb-2 text-xl font-semibold">{selectedStep.title}</h3>
            <p className="text-foreground-secondary leading-relaxed">{selectedStep.description}</p>
          </div>

          {/* Action Button - Bottom Right */}
          {selectedStep.route && (
            <div className="absolute right-8 bottom-8">
              <Link href={selectedStep.route}>
                <button className="bg-primary-button-bg text-primary-foreground hover:bg-primary-button-bg-dark inline-flex cursor-pointer items-center gap-2 rounded-md px-6 py-3 font-medium transition-colors duration-200">
                  {selectedStep.completed ? "Review" : "Continue"}
                  <ArrowRightIcon className="h-4 w-4" />
                </button>
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
