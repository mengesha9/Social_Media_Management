"use client"
import { Button } from "@/components/ui/button"
import React, { useState } from "react"
import useFeedback from "./feedback-provider"
import { Separator } from "@/components/ui/separator"
import { CheckIcon, ChevronLeftIcon } from "lucide-react"
import startFeedbackRefinement from "@/mutations/onboarding/startFeedbackRefinement"
import { toast } from "@/utils/toast"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { fullFeedbackSchema } from "@/schemas/onboarding/feedback-schemas"
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog"
import FeedbackDialogContent from "./feedback-dialog-content"
import Link from "next/link"
import { clearAllOnboardingData } from "@/utils/local-storage"

export default function FeedbackReview() {
  const [isRefiningLoading, setIsRefiningLoading] = useState(false)
  const {
    fullFeedbackState,
    setIsRefining,
    handleSetFormStep,
    refinementCount,
    onboarding,
    agentPlatform,
  } = useFeedback()

  // Don't show replies step for LinkedIn agents
  const showRepliesStep = agentPlatform === "twitter"

  const handleBeginRefining = async () => {
    setIsRefiningLoading(true)

    const validateFullFeedbackState = fullFeedbackSchema.safeParse(fullFeedbackState)
    if (!validateFullFeedbackState.success) {
      toast({
        title: "Error",
        description: "Invalid feedback state",
      })
      setIsRefiningLoading(false)
      return
    }

    const { error } = await startFeedbackRefinement(
      validateFullFeedbackState.data,
      onboarding.agentId!,
    )
    if (error) {
      toast({
        title: "Error",
        description: "Failed to start feedback refinement",
        variant: "destructive",
      })
    } else {
      setIsRefining(true)
    }
    // Clear all onboarding data when refinement starts successfully
    clearAllOnboardingData()
    setIsRefiningLoading(false)
  }

  const itemsAccepted = fullFeedbackState.filter((item) => item.isRejected === false)
  const itemsRejected = fullFeedbackState.filter((item) => item.isRejected === true)

  const itemsPending = fullFeedbackState.filter((item) => item.isRejected === null)

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-col gap-2">
          <h2 className="text-2xl font-medium">Review</h2>
          <p className="text-muted-foreground text-sm">
            Please review the feedback you have provided.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => handleSetFormStep(showRepliesStep ? 1 : 0)}>
            <ChevronLeftIcon className="size-4" />
            Back
          </Button>
          {itemsPending.length === 0 ? (
            itemsRejected.length === 0 ? (
              <Tooltip>
                <TooltipTrigger>
                  <div>
                    <Button disabled>Refine Persona</Button>
                  </div>
                </TooltipTrigger>
                <TooltipContent>
                  <p>You must reject a post or reply to refine the persona.</p>
                </TooltipContent>
              </Tooltip>
            ) : (
              <Button onClick={handleBeginRefining} loading={isRefiningLoading}>
                Refine Persona
              </Button>
            )
          ) : (
            <Tooltip>
              <TooltipTrigger>
                <div>
                  <Button disabled>Refine Persona</Button>
                </div>
              </TooltipTrigger>
              <TooltipContent>
                <p>You must give feedback to all items before you can continue.</p>
              </TooltipContent>
            </Tooltip>
          )}
          {refinementCount > 0 && (
            <Link href="/dashboard/overview">
              <Button variant="outline">Go to Dashboard</Button>
            </Link>
          )}
          {(refinementCount > 0 || (itemsPending.length === 0 && itemsRejected.length === 0)) && (
            <Dialog>
              <DialogTrigger>
                <Button>Complete Refinement</Button>
              </DialogTrigger>
              <DialogContent>
                <FeedbackDialogContent agentId={onboarding.agentId!} />
              </DialogContent>
            </Dialog>
          )}
        </div>
      </div>
      <Separator />
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-3 gap-4">
          <div className="h-fit rounded-lg border p-2">
            <div className="flex flex-col gap-3 rounded-md border p-3">
              <p className="text-2xl font-bold">{itemsAccepted.length}</p>
              <div className="flex items-center gap-2">
                <CheckIcon className="size-4" />
                <p className="text-muted-foreground text-sm">Accepted</p>
              </div>
            </div>
            <div className="mt-2 flex flex-col gap-2">
              {itemsAccepted.map((item) => (
                <div key={item.id} className="flex items-center gap-2 rounded-md border p-2">
                  <p className="text-muted-foreground text-[13px]">{item.post}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="h-fit rounded-lg border p-2">
            <div className="flex flex-col gap-3 rounded-md border p-3">
              <p className="text-2xl font-bold">{itemsRejected.length}</p>
              <div className="flex items-center gap-2">
                <CheckIcon className="size-4" />
                <p className="text-muted-foreground text-sm">Rejected</p>
              </div>
            </div>
            <div className="mt-2 flex flex-col gap-2">
              {itemsRejected.map((item) => (
                <div key={item.id} className="flex flex-col gap-2 rounded-md border p-2">
                  <p className="text-muted-foreground text-[13px]">{item.post}</p>
                  {item.feedback && <p className="text-foreground text-[13px]">{item.feedback}</p>}
                </div>
              ))}
            </div>
          </div>
          <div className="h-fit rounded-lg border p-2">
            <div className="flex flex-col gap-3 rounded-md border p-3">
              <p className="text-2xl font-bold">{itemsPending.length}</p>
              <div className="flex items-center gap-2">
                <CheckIcon className="size-4" />
                <p className="text-muted-foreground text-sm">Unanswered</p>
              </div>
            </div>
            <div className="mt-2 flex flex-col gap-2">
              {itemsPending.map((item) => (
                <div key={item.id} className="flex flex-col gap-2 rounded-md border p-2">
                  <p className="text-muted-foreground text-[13px]">{item.post}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
