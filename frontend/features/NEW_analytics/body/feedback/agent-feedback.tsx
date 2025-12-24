"use client"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { Textarea } from "@/components/ui/textarea"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import {
  getActionMediaReferences,
  getActionTitleFromData,
  getPrimaryActionText,
} from "@/lib/review/action-utils"
import { trpc } from "@/lib/trpc/react"
import { toast } from "@/utils/toast"
import { format, formatDistanceToNow } from "date-fns"
import { ChevronLeftIcon, ChevronRightIcon, ClipboardIcon, MailIcon, PhoneIcon } from "lucide-react"
import { FormEvent, useEffect, useMemo, useState } from "react"
import { useAgentAnalytics, type AgentReviewLinkSummary } from "../../analytics-provider"

export default function AgentFeedback() {
  const {
    reviewLinks,
    setReviewLinks,
    isReviewLoading,
    refreshReviewLinks,
    agentData,
    refreshAgentData,
    reviewFilters,
    setReviewFilters,
    reviewPagination,
    setReviewPage,
    userRole,
  } = useAgentAnalytics()
  const [searchValue, setSearchValue] = useState(reviewFilters.search)

  // Check if user can manage feedback (admin or owner roles only)
  const canManageFeedback = useMemo(() => {
    if (!userRole) return true // Non-agency users (standalone) have full access
    return userRole === "owner" || userRole === "admin"
  }, [userRole])

  // tRPC mutation for revoking review links
  const revokeMutation = trpc.review.revokeReviewLink.useMutation()

  useEffect(() => {
    setSearchValue(reviewFilters.search)
  }, [reviewFilters.search])

  const summary = useMemo(() => {
    const totalLinksOnPage = reviewLinks.length
    const totalFeedback = reviewLinks.reduce((acc, link) => acc + link.feedbackCount, 0)
    const unresolvedFeedback = reviewLinks.reduce(
      (acc, link) => acc + link.unresolvedFeedbackCount,
      0,
    )
    const pendingActions = reviewLinks.reduce(
      (acc, link) =>
        acc +
        link.actions.filter(
          (action) => action.status === "pending" || action.status === "scheduled",
        ).length,
      0,
    )

    return {
      totalLinksOnPage,
      totalFeedback,
      unresolvedFeedback,
      pendingActions,
    }
  }, [reviewLinks])

  const copyShareLink = async (token: string) => {
    const url =
      typeof window === "undefined"
        ? token
        : `${window.location.origin.replace(/\/$/, "")}/review/${token}`

    try {
      await navigator.clipboard.writeText(url)
      toast({
        title: "Link copied",
        description: "Share this URL with your client to review content.",
        variant: "success",
      })
    } catch (error) {
      toast({
        title: "Unable to copy",
        description: error instanceof Error ? error.message : "Copy the link manually.",
        variant: "destructive",
      })
    }
  }

  const revokeShareLink = async (reviewLinkId: string) => {
    const toastId = toast({
      title: "Revoking review link…",
      description: "Please wait while we disable the public link.",
    })

    try {
      await revokeMutation.mutateAsync({
        reviewLinkId,
        agentId: agentData.id,
      })

      toast.dismiss(toastId)
      toast({
        title: "Review link revoked",
        description: "The link is no longer accessible.",
        variant: "success",
      })

      // Optimistically update the UI
      setReviewLinks((prev) =>
        prev.map((link) =>
          link.id === reviewLinkId
            ? {
                ...link,
                status: "revoked",
              }
            : link,
        ),
      )

      // Refresh to get the latest data
      refreshReviewLinks().catch(() => {
        toast({
          title: "Link revoked, but refresh failed",
          description: "Manual reload might be required to see updated stats.",
          variant: "warning",
        })
      })
    } catch (error) {
      toast.dismiss(toastId)
      toast({
        title: "Unable to revoke link",
        description: error instanceof Error ? error.message : "Please try again later.",
        variant: "destructive",
      })
    }
  }

  const handleStatusChange = (value: string) => {
    setReviewFilters((prev) => ({
      ...prev,
      status: value,
    }))
  }

  const handleSearchSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setReviewFilters((prev) => ({
      ...prev,
      search: searchValue.trim(),
    }))
  }

  const handleSearchReset = () => {
    setSearchValue("")
    setReviewFilters((prev) => ({
      ...prev,
      search: "",
    }))
  }

  const totalLinks = reviewPagination.total
  const pageStart = totalLinks === 0 ? 0 : reviewPagination.page * reviewPagination.limit + 1
  const pageEnd = totalLinks === 0 ? 0 : Math.min(pageStart + reviewLinks.length - 1, totalLinks)
  const totalPages =
    reviewPagination.limit > 0 ? Math.max(1, Math.ceil(totalLinks / reviewPagination.limit)) : 1
  const canPrev = reviewPagination.page > 0
  const canNext = (reviewPagination.page + 1) * reviewPagination.limit < totalLinks
  const statusOptions: Array<{ label: string; value: string }> = [
    { label: "All statuses", value: "all" },
    { label: "Active", value: "active" },
    { label: "Completed", value: "completed" },
    { label: "Expired", value: "expired" },
    { label: "Revoked", value: "revoked" },
  ]

  if (isReviewLoading && reviewLinks.length === 0) {
    return (
      <div className="flex flex-col gap-4 p-4">
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-48 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6 p-4">
      <header className="border-border bg-background/80 flex flex-col gap-4 rounded-lg border p-4 shadow-sm">
        <h2 className="text-foreground text-xl font-semibold">
          Client feedback for {agentData?.name ?? "your agent"}
        </h2>
        <p className="text-muted-foreground text-sm">
          Track approvals, comments, and requests for revisions shared through review links.
        </p>
      </header>

      <section className="grid gap-4 md:grid-cols-4">
        <SummaryCard label="Total review links" value={totalLinks} />
        <SummaryCard label="Client comments (page)" value={summary.totalFeedback} />
        <SummaryCard label="Pending approvals (page)" value={summary.pendingActions} />
        <SummaryCard
          label="Unresolved feedback (page)"
          value={summary.unresolvedFeedback}
          tone="warning"
        />
      </section>

      <section className="border-border/80 bg-background/80 grid gap-4 rounded-lg border p-4 shadow-sm">
        <div className="grid gap-4 md:grid-cols-4">
          <div className="grid gap-1">
            <span className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
              Status
            </span>
            <Select value={reviewFilters.status} onValueChange={handleStatusChange}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Filter by status" />
              </SelectTrigger>
              <SelectContent>
                {statusOptions.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <form onSubmit={handleSearchSubmit} className="grid gap-1 md:col-span-2">
            <span className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
              Search
            </span>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input
                placeholder="Search by email, phone, notes, or metadata"
                value={searchValue}
                onChange={(event) => setSearchValue(event.target.value)}
                className="sm:flex-1"
              />
              <div className="flex gap-2">
                <Button type="submit" variant="secondary">
                  Apply
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={handleSearchReset}
                  disabled={!reviewFilters.search && searchValue === ""}
                >
                  Clear
                </Button>
              </div>
            </div>
          </form>
        </div>
      </section>

      {reviewLinks.length === 0 ? (
        <EmptyFeedbackState />
      ) : (
        <section className="grid gap-6">
          <div className="border-border/70 bg-background/80 text-muted-foreground flex items-center justify-between rounded-lg border p-3 text-sm">
            {totalLinks === 0 ? (
              <span>No review links found for the current filters.</span>
            ) : (
              <span>
                Showing {pageStart}-{pageEnd} of {totalLinks} review links •{" "}
                {summary.totalLinksOnPage} on this page
              </span>
            )}
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setReviewPage(reviewPagination.page - 1)}
                disabled={!canPrev}
                className="gap-1"
              >
                <ChevronLeftIcon className="size-4" />
                Prev
              </Button>
              <span className="text-foreground text-xs font-medium">
                Page {reviewPagination.page + 1} / {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setReviewPage(reviewPagination.page + 1)}
                disabled={!canNext}
                className="gap-1"
              >
                Next
                <ChevronRightIcon className="size-4" />
              </Button>
            </div>
          </div>

          {reviewLinks.map((link) => (
            <Card key={link.id} className="border-border/80 bg-background/80 shadow-sm">
              <CardHeader className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                <div className="grid gap-2">
                  <CardTitle className="text-foreground flex flex-wrap items-center gap-3">
                    <span>Share link</span>
                    <Badge variant={badgeVariantByStatus(link.status)} className="capitalize">
                      {link.status}
                    </Badge>
                    <span className="text-muted-foreground text-xs">
                      {format(new Date(link.createdAt), "MMM d, yyyy • h:mm a")}
                    </span>
                  </CardTitle>
                  <div className="text-muted-foreground flex flex-wrap items-center gap-3 text-sm">
                    <span>
                      {link.feedbackCount} message{link.feedbackCount === 1 ? "" : "s"}
                    </span>
                    <span>
                      {link.actionCount} action{link.actionCount === 1 ? "" : "s"}
                    </span>
                    {link.lastViewedAt && (
                      <span>
                        Viewed{" "}
                        {formatDistanceToNow(new Date(link.lastViewedAt), { addSuffix: true })}
                      </span>
                    )}
                    {link.expiresAt && (
                      <span>
                        Expires {formatDistanceToNow(new Date(link.expiresAt), { addSuffix: true })}
                      </span>
                    )}
                  </div>
                  {link.notes && <p className="text-muted-foreground text-sm">{link.notes}</p>}
                </div>
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-2"
                    onClick={() => copyShareLink(link.token)}
                    disabled={link.status !== "active"}
                  >
                    <ClipboardIcon className="size-4" />
                    Copy share link
                  </Button>
                  {link.status === "active" &&
                    (canManageFeedback ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-destructive hover:text-destructive"
                        onClick={() => revokeShareLink(link.id)}
                      >
                        Revoke link
                      </Button>
                    ) : (
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <div>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-destructive hover:text-destructive"
                              disabled
                            >
                              Revoke link
                            </Button>
                          </div>
                        </TooltipTrigger>
                        <TooltipContent>
                          Only agency owners and admins can revoke review links
                        </TooltipContent>
                      </Tooltip>
                    ))}
                </div>
              </CardHeader>
              <CardContent className="grid gap-6">
                <div className="text-muted-foreground flex flex-wrap items-center gap-4 text-sm">
                  {link.recipientEmail && (
                    <span className="inline-flex items-center gap-2">
                      <MailIcon className="size-4" />
                      {link.recipientEmail}
                    </span>
                  )}
                  {link.recipientPhone && (
                    <span className="inline-flex items-center gap-2">
                      <PhoneIcon className="size-4" />
                      {link.recipientPhone}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-2">
                    Views: <strong className="text-foreground font-medium">{link.viewCount}</strong>
                  </span>
                </div>

                <FeedbackGroups
                  link={link}
                  onRefresh={refreshReviewLinks}
                  onRefreshAgent={refreshAgentData}
                />
              </CardContent>
            </Card>
          ))}
        </section>
      )}
    </div>
  )
}

function SummaryCard({
  label,
  value,
  tone = "default",
}: {
  label: string
  value: number
  tone?: "default" | "warning"
}) {
  return (
    <Card
      className={`border-border/80 bg-background/80 shadow-sm ${tone === "warning" ? "ring-warning-border ring-1" : ""}`}
    >
      <CardContent className="flex flex-col gap-1 p-4">
        <span className="text-muted-foreground text-sm">{label}</span>
        <span className="text-foreground text-2xl font-semibold">{value}</span>
      </CardContent>
    </Card>
  )
}

function EmptyFeedbackState() {
  return (
    <Card className="border-border/80 bg-background/80 shadow-sm">
      <CardContent className="flex flex-col gap-3 p-8 text-center">
        <h3 className="text-foreground text-lg font-semibold">No client feedback yet</h3>
        <p className="text-muted-foreground text-sm">
          Share a review link from the approval dialog to collect comments, approvals, and revision
          requests without asking clients to log into Squib.
        </p>
      </CardContent>
    </Card>
  )
}

function FeedbackGroups({
  link,
  onRefresh,
  onRefreshAgent,
}: {
  link: AgentReviewLinkSummary
  onRefresh: () => Promise<void> | void
  onRefreshAgent?: () => Promise<void> | void
}) {
  const generalFeedback = link.feedback.filter((entry) => entry.actionId === null)
  const actionFeedbackMap = new Map<string, AgentReviewLinkSummary["feedback"]>()

  for (const entry of link.feedback) {
    if (!entry.actionId) continue
    if (!actionFeedbackMap.has(entry.actionId)) {
      actionFeedbackMap.set(entry.actionId, [])
    }
    actionFeedbackMap.get(entry.actionId)!.push(entry)
  }

  return (
    <div className="grid gap-6">
      {generalFeedback.length > 0 && (
        <div className="grid gap-3">
          <h3 className="text-muted-foreground text-sm font-semibold tracking-wide uppercase">
            General feedback
          </h3>
          <div className="grid gap-3">
            {generalFeedback.map((entry) => (
              <FeedbackCard key={entry.id} feedback={entry} />
            ))}
          </div>
        </div>
      )}

      <div className="grid gap-4">
        {link.actions.map((action) => {
          const feedback = actionFeedbackMap.get(action.actionId) ?? []
          const hasFeedback = feedback.length > 0
          const media = getActionMediaReferences(action.data)
          const actionText = getPrimaryActionText(action.data)
          const title = getActionTitleFromData(action.data)

          return (
            <div
              key={action.reviewLinkActionId}
              className="border-border/70 bg-muted/30 rounded-lg border p-4"
            >
              <div className="border-border/60 text-muted-foreground flex flex-col gap-2 border-b pb-3 text-sm md:flex-row md:items-start md:justify-between">
                <div className="flex flex-col gap-1">
                  <span className="text-foreground text-base font-semibold">{title}</span>
                  <div className="text-muted-foreground flex flex-wrap items-center gap-3 text-xs">
                    {action.status && (
                      <Badge variant={badgeVariantByStatus(action.status)} className="capitalize">
                        {action.status}
                      </Badge>
                    )}
                    {action.postAt && (
                      <span>
                        Scheduled {format(new Date(action.postAt), "MMM d, yyyy • h:mm a")}
                      </span>
                    )}
                    {action.updatedAt && (
                      <span>
                        Updated{" "}
                        {formatDistanceToNow(new Date(action.updatedAt), { addSuffix: true })}
                      </span>
                    )}
                  </div>
                </div>
                <FeedbackActionControls
                  action={action}
                  agentId={link.agentId}
                  onRefresh={onRefresh}
                  onRefreshAgent={onRefreshAgent}
                />
              </div>

              <div className="grid gap-3 pt-3">
                <div className="border-border/60 bg-background/70 text-foreground rounded-md border p-3 text-sm">
                  <p className="leading-relaxed whitespace-pre-wrap">{actionText}</p>
                </div>

                {media.length > 0 && (
                  <div className="flex flex-wrap gap-2 text-sm">
                    {media.map((item) => (
                      <a
                        key={item.id}
                        href={item.url}
                        target="_blank"
                        rel="noreferrer"
                        className="border-border bg-muted/40 text-foreground hover:bg-muted inline-flex items-center rounded-md border px-3 py-1 text-xs transition-colors"
                      >
                        {item.url}
                      </a>
                    ))}
                  </div>
                )}

                {hasFeedback ? (
                  <div className="grid gap-3">
                    {feedback.map((entry) => (
                      <FeedbackCard key={entry.id} feedback={entry} />
                    ))}
                  </div>
                ) : (
                  <p className="text-muted-foreground text-sm">No comments on this draft yet.</p>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function FeedbackActionControls({
  action,
  agentId,
  onRefresh,
  onRefreshAgent,
}: {
  action: AgentReviewLinkSummary["actions"][number]
  agentId: string
  onRefresh: () => Promise<void> | void
  onRefreshAgent?: () => Promise<void> | void
}) {
  const { userRole } = useAgentAnalytics()
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isRejectDialogOpen, setIsRejectDialogOpen] = useState(false)
  const [rejectReason, setRejectReason] = useState("")

  const approveMutation = trpc.actions.approve.useMutation()
  const rejectMutation = trpc.actions.reject.useMutation()

  const actionable = action.status === "pending" || action.status === "scheduled"
  if (!actionable) {
    return null
  }

  // Check if user can manage feedback (admin or owner roles only)
  const canManageFeedback = !userRole || userRole === "owner" || userRole === "admin"

  const runRefresh = async () => {
    await Promise.resolve(onRefresh())
    if (onRefreshAgent) {
      await Promise.resolve(onRefreshAgent())
    }
  }

  const handleApprove = async () => {
    setIsSubmitting(true)
    try {
      await approveMutation.mutateAsync({
        id: action.actionId,
        time: "instant",
      })

      toast({
        title: "Action approved",
        description: "The content has been queued for publishing.",
        variant: "success",
      })

      await runRefresh()
    } catch (error) {
      toast({
        title: "Unable to approve",
        description: error instanceof Error ? error.message : "Please try again later.",
        variant: "destructive",
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleReject = async () => {
    setIsSubmitting(true)
    try {
      await rejectMutation.mutateAsync({
        id: action.actionId,
        rejectionReason: rejectReason.trim() || undefined,
      })

      toast({
        title: "Changes requested",
        description: "We captured your feedback for the agent.",
      })

      setRejectReason("")
      setIsRejectDialogOpen(false)
      await runRefresh()
    } catch (error) {
      toast({
        title: "Unable to reject",
        description: error instanceof Error ? error.message : "Please try again later.",
        variant: "destructive",
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-end gap-2 text-xs">
        {canManageFeedback ? (
          <>
            <Button size="sm" onClick={handleApprove} loading={isSubmitting}>
              Approve
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setIsRejectDialogOpen(true)}
              disabled={isSubmitting}
            >
              Request changes
            </Button>
          </>
        ) : (
          <>
            <Tooltip>
              <TooltipTrigger asChild>
                <div>
                  <Button size="sm" disabled>
                    Approve
                  </Button>
                </div>
              </TooltipTrigger>
              <TooltipContent>Only agency owners and admins can approve content</TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger asChild>
                <div>
                  <Button size="sm" variant="outline" disabled>
                    Request changes
                  </Button>
                </div>
              </TooltipTrigger>
              <TooltipContent>Only agency owners and admins can request changes</TooltipContent>
            </Tooltip>
          </>
        )}
      </div>
      <Dialog open={isRejectDialogOpen} onOpenChange={setIsRejectDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Request changes</DialogTitle>
            <DialogDescription>
              Share optional notes so your team knows what to update before re-sharing.
            </DialogDescription>
          </DialogHeader>
          <Textarea
            placeholder="Let the team know what needs to change..."
            value={rejectReason}
            onChange={(event) => setRejectReason(event.target.value)}
            className="min-h-[120px]"
            disabled={isSubmitting}
          />
          <DialogFooter>
            <Button
              variant="ghost"
              onClick={() => setIsRejectDialogOpen(false)}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleReject} loading={isSubmitting}>
              Send request
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

function FeedbackCard({ feedback }: { feedback: AgentReviewLinkSummary["feedback"][number] }) {
  return (
    <div className="border-border/70 bg-background/70 text-foreground rounded-md border p-3 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant={badgeVariantForFeedback(feedback.feedbackType)} className="capitalize">
          {feedback.feedbackType === "comment"
            ? "Comment"
            : feedback.feedbackType === "approved"
              ? "Approved"
              : "Changes requested"}
        </Badge>
        <span className="text-muted-foreground text-xs">
          {format(new Date(feedback.submittedAt), "MMM d, yyyy • h:mm a")}
        </span>
      </div>
      {feedback.comment && (
        <p className="text-foreground mt-2 leading-relaxed whitespace-pre-wrap">
          {feedback.comment}
        </p>
      )}
      <div className="text-muted-foreground mt-3 flex flex-wrap items-center gap-4 text-xs">
        {feedback.authorName && <span>{feedback.authorName}</span>}
        {feedback.authorEmail && (
          <span className="inline-flex items-center gap-1">
            <MailIcon className="size-3" />
            {feedback.authorEmail}
          </span>
        )}
        {feedback.authorPhone && (
          <span className="inline-flex items-center gap-1">
            <PhoneIcon className="size-3" />
            {feedback.authorPhone}
          </span>
        )}
      </div>
    </div>
  )
}

function badgeVariantByStatus(status: string | null) {
  switch (status) {
    case "approved":
      return "default"
    case "rejected":
    case "failed":
      return "destructive"
    case "scheduled":
      return "secondary"
    case "pending":
      return "outline"
    default:
      return "outline"
  }
}

function badgeVariantForFeedback(
  type: "comment" | "approved" | "rejected",
): "default" | "secondary" | "destructive" {
  switch (type) {
    case "comment":
      return "secondary"
    case "approved":
      return "default"
    case "rejected":
      return "destructive"
  }
}
