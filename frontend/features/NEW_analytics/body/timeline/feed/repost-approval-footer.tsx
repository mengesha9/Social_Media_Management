import { useState } from "react"
import { Button } from "@/components/ui/button"
import { InferSelectModel, actionsTable, TwitterRepostData } from "@squib/db"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "@/utils/toast"
import { AGENT_ACTION_APPROVE_URL, AGENT_ACTION_REJECT_URL } from "@/constants/api"
import { fetchWithAuthClient } from "@/lib/fetches/fetchWithAuthClient"
import { useAgentAnalytics } from "@/features/NEW_analytics/analytics-provider"
import { trackError } from "@/lib/posthog-events"

interface RepostApprovalFooterProps {
  action: InferSelectModel<typeof actionsTable> & { data: TwitterRepostData }
  onSuccess?: () => void
}

export default function RepostApprovalFooter({
  action,
  onSuccess,
}: RepostApprovalFooterProps) {
  const { setActions } = useAgentAnalytics()
  const [isApproving, setIsApproving] = useState(false)
  const [isRejecting, setIsRejecting] = useState(false)
  const [showRejectInput, setShowRejectInput] = useState(false)
  const [rejectReason, setRejectReason] = useState("")

  // Get the reposted tweet data
  const repostedTweet = (action.data as any).repostedTweet

  const handleApprove = async () => {
    // Optimistically update the UI
    setActions((prev) =>
      prev.map((a) =>
        a.id === action.id ? { ...a, status: "approved" as const } : a
      )
    )

    setIsApproving(true)

    try {
      const res = await fetchWithAuthClient(AGENT_ACTION_APPROVE_URL(action.id), {
        method: "POST",
        body: JSON.stringify({
          time: "instant", // Reposts are always instant, never scheduled
        }),
      })

      if (!res.ok) {
        let errorMessage = "Failed to approve repost"
        try {
          const errorData = await res.text()
          if (errorData) {
            errorMessage = errorData
          }
        } catch (e) {
          // Use default error message
        }
        throw new Error(errorMessage)
      }

      toast({
        title: "Repost Approved!",
        description: "The repost action has been approved and will be executed shortly.",
      })

      onSuccess?.()
    } catch (error) {
      // Revert the optimistic update on error
      setActions((prev) =>
        prev.map((a) =>
          a.id === action.id ? { ...a, status: "pending" as const } : a
        )
      )

      trackError("content_approval_failed", "Failed to approve repost", {
        agent_id: action.agentId,
        action_id: action.id,
      })

      toast({
        title: "Approval Failed",
        description: error instanceof Error ? error.message : "Failed to approve repost",
        variant: "destructive",
      })
    } finally {
      setIsApproving(false)
    }
  }

  const handleReject = async () => {
    if (!rejectReason.trim()) {
      toast({
        title: "Rejection Reason Required",
        description: "Please provide a reason for rejecting this repost",
        variant: "destructive",
      })
      return
    }

    // Optimistically update the UI
    setActions((prev) =>
      prev.map((a) =>
        a.id === action.id
          ? { ...a, status: "rejected" as const, rejectionReason: rejectReason.trim() }
          : a
      )
    )

    setIsRejecting(true)

    try {
      const res = await fetchWithAuthClient(AGENT_ACTION_REJECT_URL(action.id), {
        method: "POST",
        body: JSON.stringify({
          rejectionReason: rejectReason.trim(),
        }),
      })

      if (!res.ok) {
        throw new Error("Failed to reject repost")
      }

      toast({
        title: "Repost Rejected",
        description: "The repost action has been rejected.",
      })

      onSuccess?.()
    } catch (error) {
      // Revert the optimistic update on error
      setActions((prev) =>
        prev.map((a) =>
          a.id === action.id ? { ...a, status: "pending" as const, rejectionReason: null } : a
        )
      )

      trackError("content_rejection_failed", "Failed to reject repost", {
        agent_id: action.agentId,
        action_id: action.id,
      })

      toast({
        title: "Rejection Failed",
        description: error instanceof Error ? error.message : "Failed to reject repost",
        variant: "destructive",
      })
    } finally {
      setIsRejecting(false)
    }
  }

  return (
    <div className="space-y-3">
      {/* Binary Action Buttons - Matches standard footer design */}
      <div className="flex items-center justify-between pt-3 border-t">
        <div className="flex gap-2">
          <Button
            size="sm"
            onClick={handleApprove}
            disabled={isApproving || isRejecting}
            loading={isApproving}
          >
            Approve Repost
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              if (showRejectInput) {
                handleReject()
              } else {
                setShowRejectInput(true)
              }
            }}
            disabled={isApproving || isRejecting}
            loading={isRejecting}
          >
            {showRejectInput ? "Confirm Reject" : "Reject"}
          </Button>
        </div>
      </div>

      {/* Rejection reason input */}
      {showRejectInput && (
        <div className="space-y-2">
          <Textarea
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="Why are you rejecting this repost? (minimum 10 characters)"
            className="text-sm min-h-[80px]"
            autoFocus
          />
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setShowRejectInput(false)
              setRejectReason("")
            }}
            className="w-full"
          >
            Cancel
          </Button>
        </div>
      )}
    </div>
  )
}

