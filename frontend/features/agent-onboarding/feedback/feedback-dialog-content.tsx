"use client"
import { Button } from "@/components/ui/button"
import {
  DialogClose,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { trackOnboardingStep } from "@/lib/posthog-product-events"
import { moveUserToFinalOnboardingStep } from "@/mutations/onboarding/moveUserToFinalOnboardingStep"
import { clearAllOnboardingData } from "@/utils/local-storage"
import { toast } from "@/utils/toast"
import { useRouter } from "next/navigation"
import { useState } from "react"

export default function FeedbackDialogContent({
  agentId,
  inviteToken,
}: {
  agentId: string
  inviteToken?: string
}) {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)

  const handleContinue = async () => {
    setIsLoading(true)
    const { error, inviteData } = await moveUserToFinalOnboardingStep(agentId, inviteToken)
    if (error) {
      toast({
        title: "Failed to complete refinement",
        description: error,
        variant: "destructive",
      })
    } else {
      toast({
        title: "Refinement complete",
        description: "You have successfully built your agent.",
      })
      // Track completion of curation and feedback steps
      trackOnboardingStep("curation", "completed", agentId)
      trackOnboardingStep("feedback", "completed", agentId)
      clearAllOnboardingData()

      // For invites requiring OAuth, redirect to invite page to start OAuth
      if (inviteData && inviteData.requiresOAuth) {
        router.push(`/invite/${inviteToken}`)
      } else {
        router.push("/dashboard/overview")
      }
    }
    setIsLoading(false)
  }

  return (
    <>
      <DialogHeader className="mb-4">
        <DialogTitle>Complete Refinement</DialogTitle>
        <DialogDescription>
          Complete the refinement process and launch your agent.
        </DialogDescription>
      </DialogHeader>
      <DialogFooter>
        <DialogClose asChild className="cursor-pointer">
          <Button variant="ghost" disabled={isLoading}>
            Cancel
          </Button>
        </DialogClose>
        <Button
          hoverArrow
          loading={isLoading}
          onClick={handleContinue}
          className="text-primary-foreground"
        >
          Continue to Dashboard
        </Button>
      </DialogFooter>
    </>
  )
}
