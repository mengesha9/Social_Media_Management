"use client"

import React, { useState } from "react"
import { useConfig } from "./config-provider"
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { toast } from "@/utils/toast"
import { useRouter } from "next/navigation"
import { finishOnboarding } from "@/mutations/onboarding/finishOnboarding"
import { clearAllOnboardingData } from "@/utils/local-storage"

export default function ConfigReview() {
  const [isLoading, setIsLoading] = useState(false)
  const { handleSetFormStep, fullConfigState } = useConfig()
  const router = useRouter()

  const onFinish = async () => {
    setIsLoading(true)
    const { error } = await finishOnboarding({
      quoteFrequency: fullConfigState.quoteFrequency ?? 0,
      likeFrequency: fullConfigState.likeFrequency ?? 0,
      repostFrequency: fullConfigState.repostFrequency ?? 0,
      replyFrequency: fullConfigState.replyFrequency ?? 0,
      postFrequency: fullConfigState.postFrequency ?? 0,
      quoteBehavior: fullConfigState.quoteBehavior ?? "",
      likeBehavior: fullConfigState.likeBehavior ?? "",
      repostBehavior: fullConfigState.repostBehavior ?? "",
      replyBehavior: fullConfigState.replyBehavior ?? "",
      postBehavior: fullConfigState.postBehavior ?? "",
    })
    if (error) {
      console.error(error)
      toast({
        title: "Error",
        description: "Failed to create Persona",
        variant: "destructive",
      })
      setIsLoading(false)
      return
    }
    // Clear all onboarding data when onboarding is complete
    clearAllOnboardingData()

    router.push("/dashboard/overview")

    setIsLoading(false)
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-col gap-2">
          <h2 className="text-2xl font-medium">Review</h2>
          <p className="text-muted-foreground text-sm">
            Review your Persona and create it.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => handleSetFormStep(1)}>
            <ChevronLeftIcon className="size-4" />
            Back
          </Button>
        </div>
      </div>
      <Separator className="my-4" />

      <div className="flex flex-col items-center justify-center py-12 text-center">
        <div className="mb-8 max-w-md">
          <h3 className="mb-4 text-xl font-semibold">
            You&apos;re Ready to Launch Your Persona!
          </h3>
          <p className="text-muted-foreground">
            Your AI persona has been configured with your unique personality,
            behaviors, and engagement preferences. Once created, it will begin
            interacting on X using your authentic voice and style.
          </p>
        </div>

        <Button
          onClick={onFinish}
          loading={isLoading}
          size="lg"
          className="px-8 py-3 text-lg font-medium"
        >
          Create Persona
          <ChevronRightIcon className="ml-2 size-5" />
        </Button>
      </div>
    </div>
  )
}
