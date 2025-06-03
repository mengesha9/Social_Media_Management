"use client"

import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { useOnboarding } from "@/context/onboarding/onboarding-provider"
import { ReplyTempActionInfo } from "@/types/onboarding"
import { toast } from "@/utils/toast"
import { Loader2 } from "lucide-react"
import { useEffect, useState } from "react"

export function ReplyReviewForm() {
  const {
    replyContentFeedback,
    updateContentFeedback,
    submitReplyContentFeedback,
    isGeneratingContent,
  } = useOnboarding()

  // Check if all replies have been reviewed (have an action value)
  const allRepliesReviewed =
    replyContentFeedback.length > 0 &&
    replyContentFeedback.every((item) => item.action !== undefined)

  const handleApprove = (id: string) => {
    updateContentFeedback(id, "reply", "approved")

    toast({
      title: "Reply Approved",
      description: "Reply has been approved",
    })
  }

  const handleReject = (
    id: string,
    reason: string,
    reject: "approved" | "rejected" | undefined
  ) => {
    updateContentFeedback(id, "reply", reject, reason)

    if (reject === "rejected") {
      toast({
        title: "Reply Rejected",
        description: "Reply has been rejected",
      })
    }
  }

  const handleSubmit = () => {
    submitReplyContentFeedback()
  }

  if (isGeneratingContent) {
    return (
      <div className="flex h-72 w-full items-center justify-center">
        <Loader2 className="h-4 w-4 animate-spin" />
      </div>
    )
  }

  return (
    <div className="flex h-fit w-full flex-col gap-4">
      <div className="grid grid-cols-2 gap-4">
        {replyContentFeedback.map((item, index) => (
          <ReplyReviewCard
            key={`${item.content.id}-${index}`}
            item={item.content}
            rejectionReason={item.rejectionReason}
            action={item.action}
            onApprove={() => handleApprove(item.content.id)}
            onReject={(
              reason: string,
              reject: "approved" | "rejected" | undefined
            ) => handleReject(item.content.id, reason, reject)}
          />
        ))}
      </div>
      <div className="flex justify-end">
        <Button size="sm" onClick={handleSubmit} disabled={!allRepliesReviewed}>
          Submit
        </Button>
      </div>
    </div>
  )
}

function ReplyReviewCard({
  item,
  rejectionReason,
  action,
  onApprove,
  onReject,
}: {
  item: ReplyTempActionInfo
  rejectionReason?: string | null
  action?: "approved" | "rejected" | undefined
  onApprove: () => void
  onReject: (
    reason: string,
    reject: "approved" | "rejected" | undefined
  ) => void
}) {
  const [showRejectionReason, setShowRejectionReason] =
    useState(!!rejectionReason)
  const [feedback, setFeedback] = useState(rejectionReason || "")

  useEffect(() => {
    setFeedback(rejectionReason || "")
    setShowRejectionReason(!!rejectionReason)
  }, [rejectionReason])

  const handleReject = () => {
    setShowRejectionReason(true)
    onReject(feedback, "rejected")
  }

  const handleReset = () => {
    setShowRejectionReason(false)
    onReject("", undefined)
  }

  return (
    <div className="flex flex-col justify-between gap-3 rounded-md border border-gray-200 bg-white p-4 shadow-sm">
      <div className="flex flex-col gap-2">
        <h4 className="text-sm">
          <span className="font-medium">Agent</span> wants to reply to
        </h4>
        <div className="flex flex-col gap-2 rounded-md border border-gray-200 bg-gray-50 p-4">
          <p className="text-sm text-gray-800">@{item.data.tweet.username}</p>
          <p className="text-sm text-gray-800">{item.data.tweet.text}</p>
        </div>
        <span className="text-sm text-gray-700">with</span>
        <div className="flex flex-col gap-2 rounded-md border border-gray-200 bg-gray-50 p-4">
          <p className="text-sm text-gray-800">{item.data.replyContent}</p>
        </div>
      </div>
      {showRejectionReason && (
        <>
          <div>
            <Textarea
              placeholder="Rejection reason"
              className="h-24"
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
            />
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={handleReset}>
              {feedback ? "Reset" : "Cancel"}
            </Button>
            <Button
              variant="destructive"
              size="sm"
              onClick={handleReject}
              disabled={!feedback}
            >
              Confirm Rejection
            </Button>
          </div>
        </>
      )}
      {!showRejectionReason && (
        <div className="flex flex-row justify-between gap-2">
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={onApprove}>
              Approve
            </Button>
            {!action && (
              <Button
                variant="destructive"
                size="sm"
                onClick={() => setShowRejectionReason(true)}
              >
                Reject
              </Button>
            )}
          </div>
          {action === "approved" && (
            <Button variant="outline" size="sm" onClick={handleReset}>
              Reset
            </Button>
          )}
        </div>
      )}
    </div>
  )
}
