"use client"
import React from "react"
import { useConfig } from "./config-provider"
import { Loader2Icon } from "lucide-react"
import ConfigLogin from "./config-login"
import ConfigBehavior from "./config-behavior"
import ConfigReview from "./config-review"

export default function ConfigContent() {
  const { formStep, isAnimatingStepChange, didValuesLoad, fullConfigState } =
    useConfig()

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
          <ConfigLogin defaultValues={fullConfigState} />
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
          {/* @ts-ignore can ignore this */}
          <ConfigBehavior defaultValues={fullConfigState} />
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
          <ConfigReview />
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
