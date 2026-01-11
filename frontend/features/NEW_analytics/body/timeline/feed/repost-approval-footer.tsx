import { Button } from "@/components/ui/button"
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
import { Textarea } from "@/components/ui/textarea"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import DialogUpgradeAccount from "@/features/dialogs/dialog-upgrade-account"
import { useAgentAnalytics } from "@/features/NEW_analytics/analytics-provider"
import { trackError } from "@/lib/posthog-events"
import { trackContentInteraction } from "@/lib/posthog-product-events"
import { trpc } from "@/lib/trpc/react"
import { toast } from "@/utils/toast"
import { actionsTable, InferSelectModel, TwitterRepostData } from "@squib/db"
import { FlagIcon } from "lucide-react"
import { useState } from "react"
import FlaggedBanner from "./flagged-banner"

interface RepostApprovalFooterProps {
  action: InferSelectModel<typeof actionsTable> & { data: TwitterRepostData }
  onSuccess?: () => void
}

export default function RepostApprovalFooter({ action, onSuccess }: RepostApprovalFooterProps) {
  const { setActions, agentData, user } = useAgentAnalytics()
  const [isApproving, setIsApproving] = useState(false)
  const [isRejecting, setIsRejecting] = useState(false)
  const [showRejectInput, setShowRejectInput] = useState(false)
  const [rejectReason, setRejectReason] = useState("")
  const [isFlagDialogOpen, setIsFlagDialogOpen] = useState(false)
  const [flagReason, setFlagReason] = useState("")
  const [showUpgradeDialog, setShowUpgradeDialog] = useState(false)

  const flagMutation = trpc.actions.flag.useMutation()
  const approveMutation = trpc.actions.approve.useMutation()
  const rejectMutation = trpc.actions.reject.useMutation()

  // Get the reposted tweet data
  const repostedTweet = (action.data as any).repostedTweet

  // Check if user is a viewer role in agency (can only flag, cannot approve/reject)
  const isViewerRole =
    agentData &&
    user &&
    !!agentData.agencyBucketId && // Agent is in an agency bucket
    !!user.agencyId && // User is part of an agency
    user.agencyRole?.role === "viewer"

  const handleSubmitFlag = async () => {
    const trimmedReason = flagReason.trim()
    setIsApproving(true)
    try {
      await flagMutation.mutateAsync({
        id: action.id,
        reason: trimmedReason || undefined,
      })

      trackContentInteraction("flagged", "repost", action.agentId)
      setActions((prev) => prev.filter((a) => a.id !== action.id))
      setIsFlagDialogOpen(false)
      setFlagReason("")
      toast({
        title: "Flagged for admin review",
        description: "We'll notify the admin team to review this repost.",
      })
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to flag this repost"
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
    // Check if agent is engagement_only - reposting is restricted
    if (agentData?.type === "engagement_only") {
      setShowUpgradeDialog(true)
      return
    }

    // Optimistically update the UI
    setActions((prev) =>
      prev.map((a) => (a.id === action.id ? { ...a, status: "approved" as const } : a)),
    )

    setIsApproving(true)

    try {
      await approveMutation.mutateAsync({
        id: action.id,
        time: "instant", // Reposts are always instant, never scheduled
      })

      toast({
        title: "Repost Approved!",
        description: "The repost action has been approved and will be executed shortly.",
      })

      onSuccess?.()
    } catch (error) {
      // Revert the optimistic update on error
      setActions((prev) =>
        prev.map((a) => (a.id === action.id ? { ...a, status: "pending" as const } : a)),
      )

      const errorMsg = error instanceof Error ? error.message : String(error)

      if (
        errorMsg.includes("rate limited") ||
        errorMsg.includes("Rate limit") ||
        errorMsg.includes("TOO_MANY_REQUESTS")
      ) {
        toast({
          title: "Rate Limit Exceeded",
          description: errorMsg.includes("try again after")
            ? errorMsg
            : "Twitter API rate limit exceeded. Please try again later.",
          variant: "destructive",
        })
      } else {
        trackError("content_approval_failed", "Failed to approve repost", {
          agent_id: action.agentId,
          action_id: action.id,
        })

        toast({
          title: "Approval Failed",
          description: errorMsg,
          variant: "destructive",
        })
      }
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
          : a,
      ),
    )

    setIsRejecting(true)

    try {
      await rejectMutation.mutateAsync({
        id: action.id,
        rejectionReason: rejectReason.trim(),
      })

      toast({
        title: "Repost Rejected",
        description: "The repost action has been rejected.",
      })

      onSuccess?.()
    } catch (error) {
      // Revert the optimistic update on error
      setActions((prev) =>
        prev.map((a) =>
          a.id === action.id ? { ...a, status: "pending" as const, rejectionReason: null } : a,
        ),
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
        <p className="text-muted-foreground text-xs">
          This engagement is paused until an admin reviews it.
        </p>
      </div>
    )
  }

  // Viewer role users can only view and flag, not approve/reject
  if (isViewerRole) {
    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between border-t pt-3">
          <div className="flex gap-2">
            <Tooltip>
              <TooltipTrigger asChild>
                <div>
                  <Button size="sm" disabled>
                    Approve Repost
                  </Button>
                </div>
              </TooltipTrigger>
              <TooltipContent variant="outline">
                <p>You have viewer access. Only members and above can approve reposts.</p>
              </TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger asChild>
                <div>
                  <Button size="sm" variant="ghost" disabled>
                    Reject
                  </Button>
                </div>
              </TooltipTrigger>
              <TooltipContent variant="outline">
                <p>You have viewer access. Only members and above can reject reposts.</p>
              </TooltipContent>
            </Tooltip>
            {agentData?.type === "agency" && (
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
                    <FlagIcon className="mr-2 size-4" />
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
            )}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between border-t pt-3">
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
          {agentData?.type === "agency" && (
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
                  <FlagIcon className="mr-2 size-4" />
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
          )}
        </div>
      </div>

      {showRejectInput && (
        <div className="space-y-2">
          <Textarea
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="Why are you rejecting this repost? (minimum 10 characters)"
            className="min-h-[80px] text-sm"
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
      <DialogUpgradeAccount
        open={showUpgradeDialog}
        onOpenChange={setShowUpgradeDialog}
        featureName="Reposting"
      />
    </div>
  )
}
