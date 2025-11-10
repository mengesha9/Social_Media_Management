import { useState } from "react"
import { Button } from "@/components/ui/button"
import { InferSelectModel, actionsTable, TwitterRepostData } from "@squib/db"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "@/utils/toast"
import {
  AGENT_ACTION_APPROVE_URL,
  AGENT_ACTION_FLAG_URL,
  AGENT_ACTION_REJECT_URL,
} from "@/constants/api"
import { fetchWithAuthClient } from "@/lib/fetches/fetchWithAuthClient"
import { useAgentAnalytics } from "@/features/NEW_analytics/analytics-provider"
import { trackError } from "@/lib/posthog-events"
import { trackContentInteraction } from "@/lib/posthog-product-events"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { FlagIcon } from "lucide-react"
import FlaggedBanner from "./flagged-banner"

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
  const [isFlagDialogOpen, setIsFlagDialogOpen] = useState(false)
  const [flagReason, setFlagReason] = useState("")

  // Get the reposted tweet data
  const repostedTweet = (action.data as any).repostedTweet

  const handleSubmitFlag = async () => {
    const trimmedReason = flagReason.trim()
    setIsApproving(true)
    try {
      const res = await fetchWithAuthClient(AGENT_ACTION_FLAG_URL(action.id), {
        method: "POST",
        body: JSON.stringify({ reason: trimmedReason || undefined }),
      })
      if (!res.ok) {
        throw new Error(await res.text())
      }

      trackContentInteraction("flagged", "repost", action.agentId)
      setActions((prev) => prev.filter((a) => a.id !== action.id))
      setIsFlagDialogOpen(false)
      setFlagReason("")
      toast({
        title: "Flagged for admin review",
        description: "We’ll notify the admin team to review this repost.",
      })
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Failed to flag this repost"
      trackError("content_flag_failed", "Failed to flag repost", {
        agent_id: action.agentId,
        action_id: action.id,
        error: message,
      })
      toast({
        title: "Flag failed",
        description: message,
        variant: "destructive",
      })
    } finally {
      setIsApproving(false)
    }
  }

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

  if (action.status === "flagged") {
    return (
      <div className="space-y-3">
        <FlaggedBanner action={action} />
        <p className="text-xs text-muted-foreground">
          This engagement is paused until an admin reviews it.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-3">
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
          <Dialog
            open={isFlagDialogOpen}
            onOpenChange={(open) => {
              if (isApproving || isRejecting) return
              setIsFlagDialogOpen(open)
              if (!open) {
                setFlagReason("")
              }
            }}
          >
            <DialogTrigger asChild>
              <Button
                size="sm"
                variant="outline"
                loading={isApproving}
                onClick={() => setIsFlagDialogOpen(true)}
              >
                <FlagIcon className="size-4 mr-2" />
                Flag for Admin
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-lg">
              <DialogHeader>
                <DialogTitle>Flag for admin review</DialogTitle>
                <DialogDescription>
                  Explain why this engagement needs another look from an admin.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-2">
                <Label htmlFor="flag-repost-reason">Reason (optional)</Label>
                <Textarea
                  id="flag-repost-reason"
                  value={flagReason}
                  onChange={(event) => setFlagReason(event.target.value)}
                  placeholder="What should the admin double-check?"
                  maxLength={1500}
                  className="min-h-[100px]"
                />
              </div>
              <DialogFooter className="gap-2">
                <Button
                  variant="outline"
                  onClick={() => {
                    setIsFlagDialogOpen(false)
                    setFlagReason("")
                  }}
                  disabled={isApproving}
                >
                  Cancel
                </Button>
                <Button onClick={handleSubmitFlag} loading={isApproving}>
                  Submit flag
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </div>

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

