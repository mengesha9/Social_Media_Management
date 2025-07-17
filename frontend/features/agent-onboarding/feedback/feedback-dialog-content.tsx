"use client"
import { Button } from "@/components/ui/button"
import {
  DialogClose,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { moveUserToFinalOnboardingStep } from "@/mutations/onboarding/moveUserToFinalOnboardingStep"
import { toast } from "@/utils/toast"
import { useRouter } from "next/navigation"
import React, { useState } from "react"

export default function FeedbackDialogContent({ agentId }: { agentId: string }) {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)

  const handleContinue = async () => {
    setIsLoading(true)
    const { error } = await moveUserToFinalOnboardingStep(agentId)
    if (error) {
      toast({
        title: "Failed to complete refinement",
        description: error,
        variant: "destructive",
      })
    } else {
      toast({
        title: "Refinement complete",
        description: "You can now continue to the final step.",
      })
      router.push("/dashboard/overview")
    }
    setIsLoading(false)
  }

  return (
    <>
      <DialogHeader className="mb-4">
        <DialogTitle>Complete Refinement</DialogTitle>
        <DialogDescription>
          Complete the refinement process and move to the final step.
        </DialogDescription>
      </DialogHeader>
      <DialogFooter>
        <DialogClose asChild>
          <Button variant="ghost" disabled={isLoading}>
            Cancel
          </Button>
        </DialogClose>
        <Button hoverArrow loading={isLoading} onClick={handleContinue}>
          Continue
        </Button>
      </DialogFooter>
    </>
  )
}
