"use client"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { trackContentInteraction } from "@/lib/posthog-product-events"
import { trpc } from "@/lib/trpc/react"
import { FlaggedActionRecord } from "@/types/flagged-action"
import { toast } from "@/utils/toast"
import { formatDistanceToNow } from "date-fns"
import { Loader2, RefreshCw, Send, Undo2, XCircle } from "lucide-react"
import { useCallback, useMemo, useState } from "react"

type FlaggedActionsPanelClientProps = {
  initialActions: FlaggedActionRecord[]
  initialMeta: FlaggedActionsMeta
}

type ClientFilter = "all" | FlaggedActionRecord["agentClient"]
type TypeFilter = "all" | FlaggedActionRecord["type"]

type FlaggedActionsMeta = {
  page: number
  pageSize: number
  totalCount: number
  client: ClientFilter
  type: TypeFilter
}

const STATUS_COLORS: Record<FlaggedActionRecord["agentClient"], string> = {
  twitter: "bg-sky-500/10 text-sky-400 border border-sky-500/30",
  linkedin: "bg-blue-500/10 text-blue-400 border border-blue-500/30",
  reddit: "bg-orange-500/10 text-orange-400 border border-orange-500/30",
}

const ACTION_LABELS: Record<FlaggedActionRecord["type"], string> = {
  post: "Post",
  reply: "Reply",
  quote: "Quote",
  like: "Like",
  repost: "Repost",
  comment: "Comment",
  upvote: "Upvote",
  downvote: "Downvote",
  dm: "DM",
}

const CLIENT_OPTIONS: { label: string; value: ClientFilter }[] = [
  { label: "All platforms", value: "all" },
  { label: "Twitter / X", value: "twitter" },
  { label: "LinkedIn", value: "linkedin" },
  { label: "Reddit", value: "reddit" },
]

const TYPE_OPTIONS: { label: string; value: TypeFilter }[] = [
  { label: "All types", value: "all" },
  { label: "Posts", value: "post" },
  { label: "Replies", value: "reply" },
  { label: "Quotes", value: "quote" },
  { label: "Likes", value: "like" },
  { label: "Reposts", value: "repost" },
  { label: "Comments", value: "comment" },
  { label: "Upvotes", value: "upvote" },
  { label: "Downvotes", value: "downvote" },
]

function extractPreview(action: FlaggedActionRecord): string {
  const data = action.data as any
  switch (action.type) {
    case "post": {
      if (typeof data.content === "string") return data.content
      if (data.content?.text) return data.content.text
      if (data.title) return `${data.title}\n${data.content || ""}`
      return ""
    }
    case "reply":
    case "quote": {
      if (typeof data.content === "string") return data.content
      if (data.content?.text) return data.content.text
      return ""
    }
    case "comment": {
      return data.content || data.responseContent || ""
    }
    case "like":
    case "repost":
    case "upvote":
    case "downvote": {
      if (data.reasoning) return data.reasoning
      if (data.targetPost?.title) return data.targetPost.title
      if (data.targetPost?.content) return data.targetPost.content
      if (data.targetComment?.content) return data.targetComment.content
      return ""
    }
    default:
      return ""
  }
}

const EMPTY_STATE_MESSAGE =
  "No items are currently flagged. When an assistant flags an action for review, it will appear here for approval."

export default function FlaggedActionsPanelClient({
  initialActions,
  initialMeta,
}: FlaggedActionsPanelClientProps) {
  const [actions, setActions] = useState<FlaggedActionRecord[]>(initialActions)
  const [meta, setMeta] = useState<FlaggedActionsMeta>(initialMeta)
  const [filters, setFilters] = useState<{ client: ClientFilter; type: TypeFilter }>({
    client: initialMeta.client,
    type: initialMeta.type,
  })
  const [workingActionId, setWorkingActionId] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [rejectDialog, setRejectDialog] = useState<{ id: string; reason: string }>({
    id: "",
    reason: "",
  })
  const [isRejectOpen, setIsRejectOpen] = useState(false)

  const loadPage = useCallback(
    async (
      pageOverride?: number,
      clientOverride?: ClientFilter,
      typeOverride?: TypeFilter,
      suppressToast?: boolean,
    ) => {
      const nextClient = clientOverride ?? filters.client
      const nextType = typeOverride ?? filters.type
      const targetPage = pageOverride ?? meta.page

      setIsLoading(true)
      let didSucceed = false
      try {
        const params = new URLSearchParams({
          page: targetPage.toString(),
          pageSize: meta.pageSize.toString(),
        })
        if (nextClient !== "all") params.set("client", nextClient)
        if (nextType !== "all") params.set("type", nextType)

        const response = await fetch(`/api/admin/actions/flagged?${params.toString()}`, {
          cache: "no-store",
        })
        if (!response.ok) {
          throw new Error(await response.text())
        }
        const json = await response.json()
        const metaFromServer = json.meta ?? {}

        setActions(json.data ?? [])
        setMeta({
          page: metaFromServer.page ?? targetPage,
          pageSize: metaFromServer.pageSize ?? meta.pageSize,
          totalCount: metaFromServer.totalCount ?? 0,
          client: nextClient,
          type: nextType,
        })
        setFilters({ client: nextClient, type: nextType })

        didSucceed = true
      } catch (error) {
        const message = error instanceof Error ? error.message : "Failed to load flagged actions"
        toast({
          title: "Request failed",
          description: message,
          variant: "destructive",
        })
      } finally {
        setIsLoading(false)
        setIsRefreshing(false)
      }
      return didSucceed
    },
    [filters.client, filters.type, meta.page, meta.pageSize],
  )

  const refresh = useCallback(async () => {
    setIsRefreshing(true)
    const success = await loadPage(meta.page, filters.client, filters.type, true)
    if (success) {
      toast({ title: "Flagged actions refreshed" })
    }
  }, [filters.client, filters.type, loadPage, meta.page])

  const resolveFlagMutation = trpc.actions.resolveFlag.useMutation()

  const resolveFlagToPending = useCallback(
    async (actionId: string, resolutionNote?: string) => {
      await resolveFlagMutation.mutateAsync({
        id: actionId,
        resolution: "pending",
        resolutionReason: resolutionNote,
      })
    },
    [resolveFlagMutation],
  )

  const approveMutation = trpc.actions.approve.useMutation()

  const handleApprove = useCallback(
    async (action: FlaggedActionRecord) => {
      setWorkingActionId(action.id)
      try {
        await resolveFlagToPending(action.id, "Approved by admin")
        await approveMutation.mutateAsync({
          id: action.id,
          time: "instant",
        })
        trackContentInteraction("approved", action.type, action.agentId)

        const shouldGoBack = actions.length === 1 && meta.page > 1
        await loadPage(shouldGoBack ? meta.page - 1 : meta.page, filters.client, filters.type, true)
        toast({
          title: "Action approved",
          description: "The action has been sent for execution.",
        })
      } catch (error) {
        const message = error instanceof Error ? error.message : "Failed to approve action"
        toast({
          title: "Approval failed",
          description: message,
          variant: "destructive",
        })
      } finally {
        setWorkingActionId(null)
      }
    },
    [
      actions.length,
      filters.client,
      filters.type,
      loadPage,
      meta.page,
      resolveFlagToPending,
      approveMutation,
    ],
  )

  const handleReturnToPending = useCallback(
    async (action: FlaggedActionRecord) => {
      setWorkingActionId(action.id)
      try {
        await resolveFlagToPending(action.id)
        const shouldGoBack = actions.length === 1 && meta.page > 1
        await loadPage(shouldGoBack ? meta.page - 1 : meta.page, filters.client, filters.type, true)
        toast({
          title: "Returned to pending",
          description: "The action is back in the team review queue.",
        })
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "Failed to return action to pending"
        toast({
          title: "Return failed",
          description: message,
          variant: "destructive",
        })
      } finally {
        setWorkingActionId(null)
      }
    },
    [actions.length, filters.client, filters.type, loadPage, meta.page, resolveFlagToPending],
  )

  const rejectMutation = trpc.actions.reject.useMutation()

  const handleReject = useCallback(
    async (action: FlaggedActionRecord, reason: string) => {
      setWorkingActionId(action.id)
      try {
        const note = reason.trim()
        await resolveFlagToPending(action.id, note ? `Rejected: ${note}` : "Rejected by admin")
        await rejectMutation.mutateAsync({
          id: action.id,
          rejectionReason: note || undefined,
        })
        trackContentInteraction("rejected", action.type, action.agentId)
        const shouldGoBack = actions.length === 1 && meta.page > 1
        await loadPage(shouldGoBack ? meta.page - 1 : meta.page, filters.client, filters.type, true)
        toast({
          title: "Action rejected",
          description: "Feedback recorded and the action was rejected.",
        })
      } catch (error) {
        const message = error instanceof Error ? error.message : "Failed to reject action"
        toast({
          title: "Rejection failed",
          description: message,
          variant: "destructive",
        })
      } finally {
        setWorkingActionId(null)
        setIsRejectOpen(false)
        setRejectDialog({ id: "", reason: "" })
      }
    },
    [
      actions.length,
      filters.client,
      filters.type,
      loadPage,
      meta.page,
      resolveFlagToPending,
      rejectMutation,
    ],
  )

  const flaggedCountSummary = useMemo(() => {
    if (meta.totalCount === 0) return "No flagged actions"
    if (meta.totalCount === 1) return "1 flagged action"
    return `${meta.totalCount} flagged actions`
  }, [meta.totalCount])

  const totalPages = Math.max(1, Math.ceil(meta.totalCount / meta.pageSize))
  const rangeStart = meta.totalCount === 0 ? 0 : (meta.page - 1) * meta.pageSize + 1
  const rangeEnd = Math.min(meta.page * meta.pageSize, meta.totalCount)

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="space-y-2">
          <h3 className="text-xl font-semibold">Flagged Actions</h3>
          <p className="text-muted-foreground text-sm">{flaggedCountSummary}</p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:gap-4">
          <div className="flex flex-col gap-1">
            <Label className="text-muted-foreground text-xs font-medium uppercase">Platform</Label>
            <Select
              value={filters.client}
              onValueChange={(value) => loadPage(1, value as ClientFilter, filters.type, true)}
              disabled={isLoading || isRefreshing}
            >
              <SelectTrigger className="w-44">
                <SelectValue placeholder="All platforms" />
              </SelectTrigger>
              <SelectContent>
                {CLIENT_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-1">
            <Label className="text-muted-foreground text-xs font-medium uppercase">
              Action type
            </Label>
            <Select
              value={filters.type}
              onValueChange={(value) => loadPage(1, filters.client, value as TypeFilter, true)}
              disabled={isLoading || isRefreshing}
            >
              <SelectTrigger className="w-44">
                <SelectValue placeholder="All types" />
              </SelectTrigger>
              <SelectContent>
                {TYPE_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button variant="outline" onClick={refresh} disabled={isRefreshing || isLoading}>
            {isRefreshing ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <RefreshCw className="mr-2 h-4 w-4" />
            )}
            Refresh
          </Button>
        </div>
      </div>

      {actions.length === 0 ? (
        <Card>
          <CardContent className="text-muted-foreground flex min-h-[160px] items-center justify-center text-sm">
            {EMPTY_STATE_MESSAGE}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {actions.map((action) => {
            const preview = extractPreview(action)
            const flaggedAgo = action.flaggedAt
              ? formatDistanceToNow(new Date(action.flaggedAt), { addSuffix: true })
              : "Unknown"
            const isWorking = workingActionId === action.id
            const flagReason = action.flagReason ? action.flagReason.trim() : ""

            return (
              <Card key={action.id} className="border-border/50">
                <CardHeader className="gap-2">
                  <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                    <CardTitle className="text-base font-semibold">
                      {action.agentName || "Unnamed Agent"}
                    </CardTitle>
                    <div className="text-muted-foreground flex flex-wrap items-center gap-2 text-xs">
                      <Badge className={STATUS_COLORS[action.agentClient]} variant="outline">
                        {action.agentClient.toUpperCase()}
                      </Badge>
                      <Badge variant="secondary">{ACTION_LABELS[action.type]}</Badge>
                      <span>Flagged {flaggedAgo}</span>
                    </div>
                  </div>
                  <div className="text-muted-foreground text-xs">
                    Flagged by{" "}
                    {action.flaggedBy ? (
                      <span className="font-medium">
                        {action.flaggedBy.fullName || action.flaggedBy.email}
                      </span>
                    ) : (
                      "Unknown"
                    )}
                    {action.flaggedAt ? ` • ${flaggedAgo}` : null}
                  </div>
                  {action.agentOwner && (
                    <div className="text-muted-foreground text-xs">
                      Agent owner:{" "}
                      <span className="font-medium">
                        {action.agentOwner.fullName || action.agentOwner.email}
                      </span>
                    </div>
                  )}
                </CardHeader>
                <CardContent className="space-y-3">
                  {flagReason && (
                    <div className="bg-destructive/10 border-destructive/30 rounded-md border p-3">
                      <p className="text-destructive text-sm font-semibold">Flag reason</p>
                      <p className="text-destructive/80 mt-1 text-sm leading-relaxed whitespace-pre-wrap">
                        {flagReason}
                      </p>
                    </div>
                  )}
                  {preview ? (
                    <div className="bg-muted/40 border-border/40 rounded-md border p-3 text-sm leading-relaxed whitespace-pre-wrap">
                      {preview}
                    </div>
                  ) : (
                    <p className="text-muted-foreground text-sm">
                      No preview available for this action.
                    </p>
                  )}
                  <div className="text-muted-foreground text-xs">
                    Created {formatDistanceToNow(new Date(action.createdAt), { addSuffix: true })}
                  </div>
                </CardContent>
                <CardFooter className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      onClick={() => handleApprove(action)}
                      disabled={isWorking || isLoading}
                    >
                      {isWorking ? (
                        <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Send className="mr-2 h-3.5 w-3.5" />
                      )}
                      Approve &amp; Post
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleReturnToPending(action)}
                      disabled={isWorking || isLoading}
                    >
                      {isWorking ? (
                        <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Undo2 className="mr-2 h-3.5 w-3.5" />
                      )}
                      Return to Pending
                    </Button>
                    <Dialog
                      open={isRejectOpen && rejectDialog.id === action.id}
                      onOpenChange={(open) => {
                        setIsRejectOpen(open)
                        setRejectDialog(
                          open ? { id: action.id, reason: "" } : { id: "", reason: "" },
                        )
                      }}
                    >
                      <DialogTrigger asChild>
                        <Button size="sm" variant="destructive" disabled={isWorking || isLoading}>
                          <XCircle className="mr-2 h-3.5 w-3.5" />
                          Reject
                        </Button>
                      </DialogTrigger>
                      <DialogContent className="sm:max-w-lg">
                        <DialogHeader>
                          <DialogTitle>Reject flagged action</DialogTitle>
                          <DialogDescription>
                            Share feedback so the executive assistant understands why this was
                            rejected.
                          </DialogDescription>
                        </DialogHeader>
                        <div className="space-y-2">
                          <Textarea
                            placeholder="Why should this action be rejected?"
                            value={rejectDialog.reason}
                            onChange={(event) =>
                              setRejectDialog((prev) => ({ ...prev, reason: event.target.value }))
                            }
                            maxLength={1500}
                            className="min-h-[120px]"
                          />
                        </div>
                        <DialogFooter className="gap-2">
                          <Button variant="outline" onClick={() => setIsRejectOpen(false)}>
                            Cancel
                          </Button>
                          <Button
                            variant="destructive"
                            onClick={() => handleReject(action, rejectDialog.reason)}
                            disabled={isWorking || isLoading}
                          >
                            {isWorking ? (
                              <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <XCircle className="mr-2 h-3.5 w-3.5" />
                            )}
                            Reject action
                          </Button>
                        </DialogFooter>
                      </DialogContent>
                    </Dialog>
                  </div>
                </CardFooter>
              </Card>
            )
          })}
        </div>
      )}

      <div className="border-border/60 flex flex-col gap-3 rounded-md border p-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-muted-foreground text-xs">
          {meta.totalCount === 0
            ? "No flagged actions to review."
            : `Showing ${rangeStart}-${rangeEnd} of ${meta.totalCount}`}
        </p>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => loadPage(Math.max(1, meta.page - 1), undefined, undefined, true)}
            disabled={meta.page <= 1 || isLoading}
          >
            Previous
          </Button>
          <span className="text-muted-foreground text-xs">
            Page {meta.page} of {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              loadPage(Math.min(totalPages, meta.page + 1), undefined, undefined, true)
            }
            disabled={meta.page >= totalPages || isLoading}
          >
            Next
          </Button>
        </div>
      </div>
    </div>
  )
}
