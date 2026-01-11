import { LengthControlSlider } from "@/components/custom/length-control-slider"
import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Form } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { useAgentStatus } from "@/context/agent-status/agent-status-provider"
import DialogUpgradeAccount from "@/features/dialogs/dialog-upgrade-account"
import { useAgentAnalytics } from "@/features/NEW_analytics/analytics-provider"
import { fetchWithAuthClient } from "@/lib/fetches/fetchWithAuthClient"
import { trackError } from "@/lib/posthog-events"
import { trackContentInteraction } from "@/lib/posthog-product-events"
import { trpc } from "@/lib/trpc/react"
import regenerateActionContent from "@/mutations/agent/actions/regenerateActionContent"
import { toast } from "@/utils/toast"
import {
  actionsTable,
  InferSelectModel,
  LinkedInLikeData,
  LinkedInPostData,
  LinkedInReplyData,
  LinkedInRepostData,
  TwitterPostData,
  TwitterQuoteData,
  TwitterReplyData,
} from "@squib/db"
import { format } from "date-fns"
import { BotIcon, CalendarIcon, FlagIcon, RefreshCwIcon, RulerIcon, ZapIcon } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { useForm } from "react-hook-form"
import FlaggedBanner from "./flagged-banner"

const getPlatformDisplayName = (client: "twitter" | "linkedin" | "reddit" | undefined) => {
  if (client === "linkedin") return "LinkedIn"
  if (client === "reddit") return "Reddit"
  return "X"
}

export default function FeedItemFooter({
  action,
  isApproveModalOpen = false,
  setIsApproveModalOpen,
  isRejecting = false,
  setIsRejecting,
}: {
  action: InferSelectModel<typeof actionsTable>
  isApproveModalOpen?: boolean
  setIsApproveModalOpen?: (id: string | null) => void
  isRejecting?: boolean
  setIsRejecting?: (id: string | null) => void
}) {
  const { setActions, agentData, user } = useAgentAnalytics()
  const [isLoading, setIsLoading] = useState(false)
  const [isFlagDialogOpen, setIsFlagDialogOpen] = useState(false)
  const [flagReason, setFlagReason] = useState("")
  const rejectionRef = useRef<HTMLInputElement>(null)
  const { agentStatus } = useAgentStatus()

  const isReadOnly =
    agentData &&
    user &&
    !!agentData.agencyBucketId && // Agent is in an agency bucket
    !user.agencyId // User is NOT part of any agency (they're a client, not an agency member)

  // Check if user is a viewer role in agency (can only flag and share, cannot approve/reject/regenerate)
  const isViewerRole =
    agentData &&
    user &&
    !!agentData.agencyBucketId && // Agent is in an agency bucket
    !!user.agencyId && // User is part of an agency
    user.agencyRole?.role === "viewer"

  const rejectMutation = trpc.actions.reject.useMutation()
  const flagMutation = trpc.actions.flag.useMutation()

  // Use provided state or fallback to local state
  const [localIsOpen, setLocalIsOpen] = useState(false)
  const [localIsRejecting, setLocalIsRejecting] = useState(false)
  const [isRegenerateOpen, setIsRegenerateOpen] = useState(false)
  const [showUpgradeDialog, setShowUpgradeDialog] = useState(false)

  const isOpen = isApproveModalOpen ?? localIsOpen
  const setIsOpen = setIsApproveModalOpen
    ? (open: boolean) => setIsApproveModalOpen(open ? action.id : null)
    : setLocalIsOpen

  const isRejectingState = isRejecting ?? localIsRejecting
  const setIsRejectingState = setIsRejecting
    ? (rejecting: boolean) => setIsRejecting(rejecting ? action.id : null)
    : setLocalIsRejecting

  const status = agentStatus?.find((status) => status.id === action.agentId)?.status || "starting"
  const actionData = action.data as
    | TwitterPostData
    | TwitterReplyData
    | TwitterQuoteData
    | LinkedInPostData
    | LinkedInReplyData
    | LinkedInLikeData
    | LinkedInRepostData

  // Check if action has variations
  const hasVariations = (actionData as any).variations && (actionData as any).variations.length > 1

  // Check if original post data is missing or too old for reply/quote actions
  // For LinkedIn replies, only show warning if post is > 1 month old
  const isOriginalPostMissing = (() => {
    if (action.client === "linkedin" && action.type === "reply") {
      const linkedInReplyData = actionData as LinkedInReplyData
      if (!linkedInReplyData.post) return true

      // Check if post is more than 1 month old
      // Handle both Date objects and ISO string formats (from JSONB)
      const postedAtValue = linkedInReplyData.post.postedAt
      const postDate =
        typeof postedAtValue === "string"
          ? new Date(postedAtValue)
          : postedAtValue instanceof Date
            ? postedAtValue
            : new Date(postedAtValue as any)

      const now = new Date()
      const oneMonthAgo = new Date(now)
      oneMonthAgo.setMonth(now.getMonth() - 1)

      // Check if date is valid and older than 1 month
      if (isNaN(postDate.getTime())) {
        return false // Don't show warning if we can't parse the date
      }

      return postDate < oneMonthAgo
    }

    // For Twitter and other clients, use existing logic
    return (
      (action.type === "reply" && !(actionData as TwitterReplyData).replyingTo) ||
      (action.type === "quote" && !(actionData as TwitterQuoteData).quotedTweet) ||
      (action.type === "repost" && !(actionData as any).repostedTweet) ||
      (action.type === "like" && !(actionData as any).likedTweet)
    )
  })()

  // Reset rejecting state when action status changes to rejected
  useEffect(() => {
    if (action.status === "rejected" && isRejectingState) {
      setIsRejectingState(false)
    }
  }, [action.status, isRejectingState, setIsRejectingState])

  const handleReject = async () => {
    const rejectionReason = rejectionRef.current?.value || undefined

    // Track content rejection
    trackContentInteraction(
      "rejected",
      actionData.type === "post" ? "post" : actionData.type === "reply" ? "reply" : "quote",
      action.agentId,
    )

    // Optimistically update the UI immediately
    setActions((prev) =>
      prev.map((a) =>
        a.id === action.id
          ? { ...a, status: "rejected" as const, rejectionReason: rejectionReason || null }
          : a,
      ),
    )

    setIsLoading(true)
    try {
      await rejectMutation.mutateAsync({
        id: action.id,
        rejectionReason: rejectionReason,
      })
    } catch (error) {
      // Revert the optimistic update on error
      setActions((prev) =>
        prev.map((a) =>
          a.id === action.id ? { ...a, status: "pending" as const, rejectionReason: null } : a,
        ),
      )
      trackError("content_rejection_failed", "Failed to reject content", {
        agent_id: action.agentId,
        action_id: action.id,
      })
      toast({
        title: "Failed to reject action",
        description: "Check the agent's logs for more information",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  const handleSubmitFlag = async () => {
    const trimmedReason = flagReason.trim()
    setIsLoading(true)
    try {
      await flagMutation.mutateAsync({
        id: action.id,
        reason: trimmedReason || undefined,
      })

      trackContentInteraction(
        "flagged",
        actionData.type === "post" ? "post" : actionData.type === "reply" ? "reply" : "quote",
        action.agentId,
      )

      setActions((prev) => prev.filter((a) => a.id !== action.id))
      setIsFlagDialogOpen(false)
      setFlagReason("")
      toast({
        title: "Flagged for review",
        description: "We'll notify the admin team to review this action.",
      })
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to flag action for review"
      trackError("content_flag_failed", "Failed to flag action", {
        agent_id: action.agentId,
        action_id: action.id,
        error: message,
      })
      toast({
        title: "Failed to flag",
        description: message,
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  if (isReadOnly) {
    return (
      <div className="flex gap-2">
        <Tooltip>
          <TooltipTrigger asChild>
            <div>
              <Button size="sm" disabled>
                Approve
              </Button>
            </div>
          </TooltipTrigger>
          <TooltipContent variant="outline">
            <p>You have read-only access to this agent. You cannot approve or reject actions.</p>
          </TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <div>
              <Button variant="ghost" size="sm" disabled>
                Reject
              </Button>
            </div>
          </TooltipTrigger>
          <TooltipContent variant="outline">
            <p>You have read-only access to this agent. You cannot approve or reject actions.</p>
          </TooltipContent>
        </Tooltip>
      </div>
    )
  }

  // Viewer role users can only view and flag, not approve/reject/regenerate
  if (isViewerRole && action.status === "pending") {
    return (
      <>
        {isOriginalPostMissing && (
          <div className="mb-2 rounded-md border border-yellow-200 bg-yellow-50 p-2 dark:border-yellow-800/50 dark:bg-yellow-900/20">
            <p className="text-xs text-yellow-800 dark:text-yellow-200">
              ⚠️ Warning: The original post may no longer be available. This action might fail when
              approved.
            </p>
          </div>
        )}
        <div className="flex items-center justify-between">
          <div className="flex min-w-0 flex-wrap gap-2">
            <Tooltip>
              <TooltipTrigger asChild>
                <div>
                  <Button size="sm" disabled>
                    <span className="hidden sm:inline">
                      {action.type === "post"
                        ? "Approve Post"
                        : action.type === "reply"
                          ? "Approve Reply"
                          : action.type === "quote"
                            ? "Approve Quote"
                            : "Approve"}
                    </span>
                    <span className="sm:hidden">Approve</span>
                  </Button>
                </div>
              </TooltipTrigger>
              <TooltipContent variant="outline">
                <p>You have viewer access. Only members and above can approve actions.</p>
              </TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <div>
                  <Button size="sm" variant="outline" disabled>
                    <RefreshCwIcon className="size-4 sm:mr-2" />
                    <span className="hidden sm:inline">Regenerate</span>
                  </Button>
                </div>
              </TooltipTrigger>
              <TooltipContent variant="outline">
                <p>You have viewer access. Only members and above can regenerate actions.</p>
              </TooltipContent>
            </Tooltip>

            {agentData?.type === "agency" && (
              <Dialog
                open={isFlagDialogOpen}
                onOpenChange={(open) => {
                  if (isLoading) return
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
                    loading={isLoading}
                    onClick={() => setIsFlagDialogOpen(true)}
                  >
                    <FlagIcon className="size-4 sm:mr-2" />
                    <span className="hidden sm:inline">Flag for Admin</span>
                  </Button>
                </DialogTrigger>
                <DialogContent className="sm:max-w-lg">
                  <DialogHeader>
                    <DialogTitle>Flag for admin review</DialogTitle>
                    <DialogDescription>
                      Let the admin team know why this action needs another look. Add context so
                      they can approve or reject it confidently.
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-2">
                    <Label htmlFor="flag-reason">Reason (optional)</Label>
                    <Textarea
                      id="flag-reason"
                      value={flagReason}
                      onChange={(event) => setFlagReason(event.target.value)}
                      placeholder="What should the admin double-check?"
                      maxLength={1500}
                      className="h-32 resize-none"
                    />
                  </div>
                  <DialogFooter className="gap-2">
                    <Button
                      variant="outline"
                      onClick={() => {
                        setIsFlagDialogOpen(false)
                        setFlagReason("")
                      }}
                      disabled={isLoading}
                    >
                      Cancel
                    </Button>
                    <Button onClick={handleSubmitFlag} loading={isLoading}>
                      Submit flag
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            )}

            <Tooltip>
              <TooltipTrigger asChild>
                <div>
                  <Button variant="ghost" size="sm" disabled>
                    Reject
                  </Button>
                </div>
              </TooltipTrigger>
              <TooltipContent variant="outline">
                <p>You have viewer access. Only members and above can reject actions.</p>
              </TooltipContent>
            </Tooltip>
          </div>
          <div className="hidden md:block">
            <TooltipProvider>
              <Tooltip delayDuration={0}>
                <TooltipTrigger asChild>
                  <button className="border-muted-foreground/40 hover:border-muted-foreground/60 bg-background hover:bg-muted text-muted-foreground hover:text-foreground inline-flex h-6 w-6 cursor-help items-center justify-center rounded-full border text-xs transition-all select-none">
                    ?
                  </button>
                </TooltipTrigger>
                <TooltipContent
                  side="left"
                  className="bg-background/95 border-border text-muted-foreground backdrop-blur-sm"
                >
                  <div className="space-y-2">
                    <p>
                      Your agent intelligently created this action card based on current relevance.
                    </p>
                    <p className="text-xs">
                      As a viewer, you can only flag actions for admin review. Contact your admin
                      for approval permissions.
                    </p>
                  </div>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>
        </div>
      </>
    )
  }

  if (status === "starting" || status === "stopped") {
    return (
      <div className="flex gap-2">
        <Tooltip>
          <TooltipTrigger asChild>
            <div>
              <Button size="sm" disabled>
                Approve
              </Button>
            </div>
          </TooltipTrigger>
          <TooltipContent variant="outline">
            <p>This agent is not running. Please start the agent to approve actions.</p>
          </TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <div>
              <Button variant="ghost" size="sm" disabled>
                Reject
              </Button>
            </div>
          </TooltipTrigger>
          <TooltipContent variant="outline">
            <p>This agent is not running. Please start the agent to reject actions.</p>
          </TooltipContent>
        </Tooltip>
      </div>
    )
  }

  if (action.status === "pending") {
    return (
      <>
        {isOriginalPostMissing && (
          <div className="mb-2 rounded-md border border-yellow-200 bg-yellow-50 p-2 dark:border-yellow-800/50 dark:bg-yellow-900/20">
            <p className="text-xs text-yellow-800 dark:text-yellow-200">
              ⚠️ Warning: The original post may no longer be available. This action might fail when
              approved.
            </p>
          </div>
        )}
        {isRejectingState && (
          <Input
            ref={rejectionRef}
            autoFocus
            placeholder="Reason for rejection (optional)"
            maxLength={500}
            className="bg-background-secondary w-full"
          />
        )}
        <div className="flex items-center justify-between">
          <div className="flex min-w-0 flex-wrap gap-2">
            {isRejectingState ? (
              <Button variant="destructive" loading={isLoading} onClick={handleReject} size="sm">
                Reject
              </Button>
            ) : (
              <Dialog open={isOpen} onOpenChange={setIsOpen}>
                <DialogTrigger asChild>
                  <Button size="sm" loading={isLoading}>
                    <span className="hidden sm:inline">
                      {action.type === "post"
                        ? "Approve Post"
                        : action.type === "reply"
                          ? "Approve Reply"
                          : action.type === "quote"
                            ? "Approve Quote"
                            : "Approve"}
                    </span>
                    <span className="sm:hidden">Approve</span>
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-2xl!">
                  <ApproveDialog
                    isLoading={isLoading}
                    action={action}
                    actionData={actionData}
                    setIsLoading={setIsLoading}
                    setIsOpen={setIsOpen}
                    setShowUpgradeDialog={setShowUpgradeDialog}
                  />
                </DialogContent>
              </Dialog>
            )}
            <DialogUpgradeAccount
              open={showUpgradeDialog}
              onOpenChange={setShowUpgradeDialog}
              featureName={
                action.type === "quote"
                  ? "Quoting"
                  : action.type === "repost"
                    ? "Reposting"
                    : "This feature"
              }
            />

            {/* Regenerate Button - Only for posts, replies, and quotes */}
            {(actionData.type === "post" ||
              actionData.type === "reply" ||
              actionData.type === "quote") && (
              <Dialog open={isRegenerateOpen} onOpenChange={setIsRegenerateOpen}>
                <DialogTrigger asChild>
                  <Button size="sm" variant="outline" loading={isLoading}>
                    <RefreshCwIcon className="size-4 sm:mr-2" />
                    <span className="hidden sm:inline">Regenerate</span>
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-2xl!">
                  <RegenerateDialog
                    isLoading={isLoading}
                    action={action}
                    actionData={actionData}
                    setIsLoading={setIsLoading}
                    setIsOpen={setIsRegenerateOpen}
                  />
                </DialogContent>
              </Dialog>
            )}

            {agentData?.type === "agency" && (
              <Dialog
                open={isFlagDialogOpen}
                onOpenChange={(open) => {
                  if (isLoading) return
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
                    loading={isLoading}
                    onClick={() => setIsFlagDialogOpen(true)}
                  >
                    <FlagIcon className="size-4 sm:mr-2" />
                    <span className="hidden sm:inline">Flag for Admin</span>
                  </Button>
                </DialogTrigger>
                <DialogContent className="sm:max-w-lg">
                  <DialogHeader>
                    <DialogTitle>Flag for admin review</DialogTitle>
                    <DialogDescription>
                      Let the admin team know why this action needs another look. Add context so
                      they can approve or reject it confidently.
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-2">
                    <Label htmlFor="flag-reason">Reason (optional)</Label>
                    <Textarea
                      id="flag-reason"
                      value={flagReason}
                      onChange={(event) => setFlagReason(event.target.value)}
                      placeholder="What should the admin double-check?"
                      maxLength={1500}
                      className="h-32 resize-none"
                    />
                  </div>
                  <DialogFooter className="gap-2">
                    <Button
                      variant="outline"
                      onClick={() => {
                        setIsFlagDialogOpen(false)
                        setFlagReason("")
                      }}
                      disabled={isLoading}
                    >
                      Cancel
                    </Button>
                    <Button onClick={handleSubmitFlag} loading={isLoading}>
                      Submit flag
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            )}

            <Button
              onClick={() => setIsRejectingState(!isRejectingState)}
              loading={isLoading}
              variant="ghost"
              size="sm"
            >
              {isRejectingState ? "Cancel" : "Reject"}
            </Button>
          </div>
          <div className="hidden md:block">
            <TooltipProvider>
              <Tooltip delayDuration={0}>
                <TooltipTrigger asChild>
                  <button className="border-muted-foreground/40 hover:border-muted-foreground/60 bg-background hover:bg-muted text-muted-foreground hover:text-foreground inline-flex h-6 w-6 cursor-help items-center justify-center rounded-full border text-xs transition-all select-none">
                    ?
                  </button>
                </TooltipTrigger>
                <TooltipContent
                  side="left"
                  className="bg-background/95 border-border text-muted-foreground backdrop-blur-sm"
                >
                  <div className="space-y-2">
                    <p>
                      Your agent intelligently created this action card based on current relevance.
                    </p>
                    <p className="text-xs">
                      <span className="font-medium">Approve:</span> Reinforces this style
                      <br />
                      <span className="font-medium">Reject:</span> Teaches avoidance
                      <br />
                      <span className="font-medium">Edit:</span> Fine-tunes to your preference
                    </p>
                    <p className="text-xs italic">
                      Tip: Use variations above to adjust style while keeping content.
                    </p>
                  </div>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>
        </div>
      </>
    )
  }

  if (action.flaggedAt) {
    return (
      <div className="flex flex-col gap-3">
        <FlaggedBanner action={action} />
        <p className="text-muted-foreground text-xs">
          This action is waiting for an admin to review it.
        </p>
      </div>
    )
  }

  return null
}

const formatTime = (date: Date) => {
  const pad = (n: number) => n.toString().padStart(2, "0")
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`
}

const ApproveDialog = ({
  isLoading,
  action,
  actionData,
  setIsLoading,
  setIsOpen,
  setShowUpgradeDialog,
}: {
  isLoading: boolean
  action: InferSelectModel<typeof actionsTable>
  actionData:
    | TwitterPostData
    | TwitterReplyData
    | TwitterQuoteData
    | LinkedInPostData
    | LinkedInReplyData
    | LinkedInLikeData
    | LinkedInRepostData
  setIsLoading: (isLoading: boolean) => void
  setIsOpen: (isOpen: boolean) => void
  setShowUpgradeDialog?: (show: boolean) => void
}) => {
  const [scheduleMode, setScheduleMode] = useState<"instant" | "auto" | "schedule">("auto")
  const { setActions, agentData } = useAgentAnalytics()
  const { agentStatus } = useAgentStatus()
  const [enableLengthOverride, setEnableLengthOverride] = useState(false)

  const [postDate, setPostDate] = useState(() => {
    const now = new Date()
    now.setHours(now.getHours() + 2)
    return now
  })

  // Determine if this action type supports length override (posts, replies, quotes)
  const supportsLengthOverride =
    actionData.type === "post" || actionData.type === "reply" || actionData.type === "quote"

  // Get character for default length constraints
  const character = agentData?.character
  const platform = action.client || "twitter"

  // Determine defaults based on action type and platform
  const getDefaultLengthConstraints = () => {
    if (!character) return [8, 56] as [number, number]

    if (platform === "linkedin") {
      return character.postLengthConstraints
        ? ([character.postLengthConstraints.min / 5, character.postLengthConstraints.max / 5] as [
            number,
            number,
          ])
        : ([150, 300] as [number, number])
    }

    // Twitter
    if (actionData.type === "reply") {
      return character.replyLengthConstraints
        ? ([character.replyLengthConstraints.min / 5, character.replyLengthConstraints.max / 5] as [
            number,
            number,
          ])
        : ([10, 30] as [number, number])
    }

    // Post or quote
    return character.postLengthConstraints
      ? ([character.postLengthConstraints.min / 5, character.postLengthConstraints.max / 5] as [
          number,
          number,
        ])
      : ([15, 45] as [number, number])
  }

  const form = useForm({
    defaultValues: {
      lengthOverride: getDefaultLengthConstraints(),
    },
  })

  const approveMutation = trpc.actions.approve.useMutation()

  const handleApprove = async () => {
    // Check if agent is engagement_only - quoting is restricted
    if (agentData?.type === "engagement_only" && actionData.type === "quote") {
      if (setShowUpgradeDialog) {
        setShowUpgradeDialog(true)
      }
      setIsOpen(false)
      return
    }

    // Check if agent needs OAuth re-authentication
    const agentStatusData = agentStatus?.find((a) => a.id === action.agentId)
    if (agentStatusData?.statusReason?.includes("OAuth re-authentication required")) {
      const platformName = getPlatformDisplayName(agentStatusData.client)
      toast({
        title: "Re-authentication Required",
        description: `Please re-authenticate your ${platformName} account before approving actions.`,
        variant: "destructive",
      })
      return
    }

    // Track content approval
    trackContentInteraction(
      "approved",
      actionData.type === "post" ? "post" : actionData.type === "reply" ? "reply" : "quote",
      action.agentId,
    )

    // Optimistically update the UI immediately
    // For "instant" mode, set to "approved"; for "auto" and "schedule", set to "scheduled"
    setActions((prev) =>
      prev.map((a) =>
        a.id === action.id
          ? scheduleMode === "instant"
            ? { ...a, status: "approved" as const }
            : scheduleMode === "schedule"
              ? { ...a, status: "scheduled" as const, postAt: postDate }
              : { ...a, status: "scheduled" as const }
          : a,
      ),
    )

    setIsLoading(true)
    setIsOpen(false) // Close the dialog immediately for better UX

    try {
      // Prepare length override if enabled and supported
      const lengthOverride =
        enableLengthOverride && supportsLengthOverride
          ? {
              min: Math.round(form.getValues("lengthOverride")[0]),
              max: Math.round(form.getValues("lengthOverride")[1]),
            }
          : undefined

      // Call tRPC mutation
      const result = await approveMutation.mutateAsync({
        id: action.id,
        time: scheduleMode === "schedule" ? postDate.toISOString() : scheduleMode,
        lengthOverride,
      })

      // For scheduled actions, update with the scheduled time from response
      if (scheduleMode !== "instant" && result.postAt) {
        setActions((prev) =>
          prev.map((a) => (a.id === action.id ? { ...a, postAt: new Date(result.postAt) } : a)),
        )
      }
    } catch (error) {
      // Don't revert immediately - first check if backend set it to "failed" with retry data
      // Refetch the action to get its true status
      try {
        const actionRes = await fetchWithAuthClient(`/api/actions/${action.id}`)
        if (actionRes.ok) {
          const actionData = await actionRes.json()
          if (actionData.action) {
            // Update with the actual status from backend (might be "failed" with retry data)
            setActions((prev) => prev.map((a) => (a.id === action.id ? actionData.action : a)))

            // If it's failed, don't show generic error toast - the failed UI will handle it
            if (actionData.action.status === "failed") {
              return
            }
          }
        }
      } catch (refetchError) {
        // If refetch fails, revert to pending
        setActions((prev) =>
          prev.map((a) =>
            a.id === action.id ? { ...a, status: "pending" as const, postAt: null } : a,
          ),
        )
      }

      // Check for OAuth re-authentication errors
      const errorMsg = error instanceof Error ? error.message : String(error)
      if (errorMsg.includes("OAuth re-authentication required")) {
        const agentStatusData = agentStatus?.find((a) => a.id === action.agentId)
        const platformName = getPlatformDisplayName(agentStatusData?.client)
        const oauthPath =
          agentStatusData?.client === "linkedin"
            ? "linkedin"
            : agentStatusData?.client === "reddit"
              ? "reddit"
              : "twitter"
        toast({
          title: "Re-authentication Required",
          description: `Your ${platformName} account credentials have expired. Redirecting to re-authenticate...`,
          variant: "destructive",
        })

        // Redirect to OAuth flow
        setTimeout(() => {
          window.location.href = `/auth/${oauthPath}/oauth?returnUrl=${encodeURIComponent(window.location.pathname)}`
        }, 1500)
        return
      }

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
        setActions((prev) =>
          prev.map((a) =>
            a.id === action.id ? { ...a, status: "pending" as const, postAt: null } : a,
          ),
        )
        return
      }

      // Check if this is a deleted/unavailable post error
      let errorMessage = "Check the agent's logs for more information"
      let errorTitle = "Failed to approve action"

      // Check for Twitter rate limit error
      if (
        errorMsg.includes("rate limit") ||
        errorMsg.includes("Too Many Requests") ||
        errorMsg.includes("429")
      ) {
        errorTitle = "Rate limit reached"
        errorMessage = errorMsg.includes("Please try again")
          ? errorMsg
          : "Twitter rate limit reached. Please try again later."
      } else if (
        errorMsg.includes("deleted or not visible") ||
        errorMsg.includes("You attempted to reply to a Tweet that is deleted") ||
        errorMsg.includes("Create tweet failed: 403") ||
        errorMsg.toLowerCase().includes("tweet that is deleted")
      ) {
        errorTitle = "Post no longer available"
        errorMessage =
          action.type === "reply"
            ? "The original post has been deleted or is no longer visible. Your reply cannot be posted."
            : action.type === "quote"
              ? "The original post has been deleted or is no longer visible. Your quote cannot be posted."
              : action.type === "repost"
                ? "The original post has been deleted or is no longer visible. It cannot be reposted."
                : action.type === "like"
                  ? "The original post has been deleted or is no longer visible. It cannot be liked."
                  : "The original post has been deleted or is no longer visible. This action cannot be completed."
      }

      trackError("content_approval_failed", "Failed to approve content", {
        agent_id: action.agentId,
        action_id: action.id,
      })
      toast({
        title: errorTitle,
        description: errorMessage,
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  const handleDateSelect = (selectedDate: Date) => {
    setPostDate((prev) => {
      const d = new Date(prev)
      d.setFullYear(selectedDate.getFullYear(), selectedDate.getMonth(), selectedDate.getDate())
      return d
    })
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>Approve Action</DialogTitle>
      </DialogHeader>
      <div className="grid grid-cols-3 gap-2">
        <div
          onClick={() => setScheduleMode("instant")}
          className={`${scheduleMode === "instant" ? "border-primary-border bg-primary/10" : "hover:bg-accent bg-background-secondary cursor-pointer"} flex flex-col gap-2 rounded-sm border p-3 transition-colors duration-100`}
        >
          <span className="medium flex items-center gap-2">
            <ZapIcon className="size-5" />
            Instant
          </span>
          <span className="text-muted-foreground text-sm">
            {action.type === "quote" && "Quote this post "}
            {action.type === "reply" && "Reply to this post "}
            {action.type === "post" && "Post this "}
            {action.type === "repost" && "Repost this "}
            {action.type === "like" && "Like this "}
            immediately
          </span>
        </div>
        <div
          onClick={() => setScheduleMode("auto")}
          className={`${scheduleMode === "auto" ? "border-primary-border bg-primary/10" : "hover:bg-accent bg-background-secondary cursor-pointer"} flex flex-col gap-2 rounded-sm border p-3 transition-colors duration-100`}
        >
          <span className="medium flex items-center gap-2">
            <BotIcon className="size-5" />
            AI Schedule
          </span>
          <span className="text-muted-foreground text-sm">
            Our AI will pick the best time to
            {action.type === "quote" && " quote this"}
            {action.type === "reply" && " reply to this"}
            {action.type === "post" && " post this"}
            {action.type === "repost" && " repost this"}
            {action.type === "like" && " like this"}
          </span>
        </div>
        <div
          onClick={() => setScheduleMode("schedule")}
          className={`${scheduleMode === "schedule" ? "border-primary-border bg-primary/10" : "hover:bg-accent bg-background-secondary cursor-pointer"} flex flex-col gap-2 rounded-sm border p-3 transition-colors duration-100`}
        >
          <span className="medium flex items-center gap-2">
            <CalendarIcon className="size-5" />
            Schedule
          </span>
          <span className="text-muted-foreground text-sm">
            Pick a time to
            {action.type === "quote" && " quote this"}
            {action.type === "reply" && " reply to this"}
            {action.type === "post" && " post this"}
            {action.type === "repost" && " repost this"}
            {action.type === "like" && " like this"}
          </span>
        </div>
      </div>
      {scheduleMode === "schedule" && (
        <div className="grid grid-cols-2 items-stretch gap-2 rounded-md border p-2">
          <Popover>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                data-empty={!postDate}
                className="data-[empty=true]:text-muted-foreground bg-background-secondary h-full w-[280px] justify-start text-left font-normal"
              >
                <CalendarIcon />
                {postDate ? format(postDate, "PPP") : <span>Pick a date</span>}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0">
              <Calendar
                mode="single"
                selected={new Date(postDate.getFullYear(), postDate.getMonth(), postDate.getDate())}
                onSelect={handleDateSelect}
                disabled={(date) => date < new Date(new Date().setHours(0, 0, 0, 0))}
                required
              />
            </PopoverContent>
          </Popover>
          <Input
            type="time"
            value={formatTime(postDate)}
            onChange={(e) => {
              const [h, m] = e.target.value.split(":").map((x) => parseInt(x, 10))
              setPostDate((prev) => {
                const d = new Date(prev)
                d.setHours(h, m)
                return d
              })
            }}
            className="bg-background-secondary"
            required
          />
        </div>
      )}

      {/* Length Override Section - Only for posts, replies, and quotes */}
      {supportsLengthOverride && (
        <div className="space-y-3 rounded-md border p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <RulerIcon className="text-muted-foreground size-4" />
              <Label htmlFor="length-override" className="cursor-pointer text-sm font-medium">
                Customize Length (Optional)
              </Label>
            </div>
            <Switch
              id="length-override"
              checked={enableLengthOverride}
              onCheckedChange={setEnableLengthOverride}
            />
          </div>

          {enableLengthOverride && (
            <Form {...form}>
              <LengthControlSlider
                form={form}
                name="lengthOverride"
                label={`${actionData.type === "reply" ? "Reply" : "Post"} Length`}
                min={platform === "linkedin" ? 50 : 8}
                max={platform === "linkedin" ? 600 : 56}
                step={platform === "linkedin" ? 10 : 2}
                type={actionData.type === "reply" ? "reply" : "post"}
                description={
                  platform === "linkedin"
                    ? "Adjust the length in words for this LinkedIn post (50-600 words)"
                    : actionData.type === "reply"
                      ? "Adjust the length in words for this reply (8-56 words, ~32-280 characters)"
                      : "Adjust the length in words for this post (8-56 words, ~32-280 characters)"
                }
              />
            </Form>
          )}
        </div>
      )}
      <DialogFooter>
        <DialogClose asChild>
          <Button variant="ghost" disabled={isLoading}>
            Cancel
          </Button>
        </DialogClose>
        <Button onClick={handleApprove} loading={isLoading}>
          Approve
        </Button>
      </DialogFooter>
    </>
  )
}

const RegenerateDialog = ({
  isLoading,
  action,
  actionData,
  setIsLoading,
  setIsOpen,
}: {
  isLoading: boolean
  action: InferSelectModel<typeof actionsTable>
  actionData:
    | TwitterPostData
    | TwitterReplyData
    | TwitterQuoteData
    | LinkedInPostData
    | LinkedInReplyData
  setIsLoading: (isLoading: boolean) => void
  setIsOpen: (isOpen: boolean) => void
}) => {
  const { setActions, agentData } = useAgentAnalytics()
  const [enableLengthOverride, setEnableLengthOverride] = useState(false)

  // Get character for default length constraints
  const character = agentData?.character
  const platform = action.client || "twitter"

  // Determine defaults based on action type and platform
  const getDefaultLengthConstraints = () => {
    if (!character) return [8, 56] as [number, number]

    if (platform === "linkedin") {
      return character.postLengthConstraints
        ? ([character.postLengthConstraints.min / 5, character.postLengthConstraints.max / 5] as [
            number,
            number,
          ])
        : ([150, 300] as [number, number])
    }

    // Twitter
    if (actionData.type === "reply") {
      return character.replyLengthConstraints
        ? ([character.replyLengthConstraints.min / 5, character.replyLengthConstraints.max / 5] as [
            number,
            number,
          ])
        : ([10, 30] as [number, number])
    }

    // Post or quote
    return character.postLengthConstraints
      ? ([character.postLengthConstraints.min / 5, character.postLengthConstraints.max / 5] as [
          number,
          number,
        ])
      : ([15, 45] as [number, number])
  }

  const form = useForm({
    defaultValues: {
      lengthOverride: getDefaultLengthConstraints(),
    },
  })

  const handleRegenerate = async () => {
    setIsLoading(true)
    setIsOpen(false) // Close dialog immediately for better UX

    try {
      // Prepare length override if enabled
      const lengthOverride = enableLengthOverride
        ? {
            min: Math.round(form.getValues("lengthOverride")[0]),
            max: Math.round(form.getValues("lengthOverride")[1]),
          }
        : undefined

      // Call regeneration mutation
      const result = await regenerateActionContent(action.id, lengthOverride)

      if (result.error) {
        throw new Error(result.error)
      }

      // Update local state with new content
      if (result.action) {
        setActions((prev) => {
          const updatedActions = prev.map((a) =>
            a.id === action.id ? { ...a, ...result.action } : a,
          )
          const updatedActionInState = updatedActions.find((a) => a.id === action.id)
          const finalContent = (updatedActionInState?.data as any)?.content
          return updatedActions
        })
      } else {
        console.warn("⚠️ No action in result:", result)
      }

      toast({
        title: "Content Regenerated",
        description: "The content has been regenerated with your preferences",
      })
    } catch (error) {
      trackError("content_regeneration_failed", "Failed to regenerate content", {
        agent_id: action.agentId,
        action_id: action.id,
      })
      toast({
        title: "Regeneration Failed",
        description: error instanceof Error ? error.message : "Failed to regenerate content",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>Regenerate Content</DialogTitle>
        <p className="text-muted-foreground text-sm">
          Generate new content for this {actionData.type} with optional length adjustments
        </p>
      </DialogHeader>

      {/* Length Override Section */}
      <div className="space-y-3 rounded-md border p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <RulerIcon className="text-muted-foreground size-4" />
            <Label htmlFor="regen-length-override" className="cursor-pointer text-sm font-medium">
              Customize Length (Optional)
            </Label>
          </div>
          <Switch
            id="regen-length-override"
            checked={enableLengthOverride}
            onCheckedChange={setEnableLengthOverride}
          />
        </div>

        {enableLengthOverride && (
          <Form {...form}>
            <LengthControlSlider
              form={form}
              name="lengthOverride"
              label={`${actionData.type === "reply" ? "Reply" : "Post"} Length`}
              min={platform === "linkedin" ? 50 : 8}
              max={platform === "linkedin" ? 600 : 56}
              step={platform === "linkedin" ? 10 : 2}
              type={actionData.type === "reply" ? "reply" : "post"}
              description={
                platform === "linkedin"
                  ? "Adjust the length in words for this LinkedIn post (50-600 words)"
                  : actionData.type === "reply"
                    ? "Adjust the length in words for this reply (8-56 words, ~32-280 characters)"
                    : "Adjust the length in words for this post (8-56 words, ~32-280 characters)"
              }
            />
          </Form>
        )}
      </div>

      <DialogFooter>
        <DialogClose asChild>
          <Button variant="ghost" disabled={isLoading}>
            Cancel
          </Button>
        </DialogClose>
        <Button onClick={handleRegenerate} loading={isLoading}>
          <RefreshCwIcon className="mr-2 size-4" />
          Regenerate
        </Button>
      </DialogFooter>
    </>
  )
}
