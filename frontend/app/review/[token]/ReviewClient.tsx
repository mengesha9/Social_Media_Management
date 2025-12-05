"use client"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Separator } from "@/components/ui/separator"
import { Textarea } from "@/components/ui/textarea"
import {
  getActionMediaReferences,
  getActionTitleFromData,
  getPrimaryActionText,
} from "@/lib/review/action-utils"
import { toast } from "@/utils/toast"
import type { Action } from "@squib/db"
import { format } from "date-fns"
import { useMemo, useState } from "react"

type ReviewAction = {
  id: string
  status: "pending" | "approved" | "scheduled" | "rejected" | "failed"
  type: string
  postAt: string | null
  createdAt: string
  updatedAt: string
  data: Action | null
  sortOrder: number
}

type ReviewFeedback = {
  id: string
  actionId: string | null
  feedbackType: "comment" | "approved" | "rejected"
  comment: string | null
  authorName: string | null
  authorEmail: string | null
  authorPhone: string | null
  submittedAt: string
}

type ReviewLink = {
  id: string
  status: string
  expiresAt: string | null
  agent: { id: string; name: string } | null
  notes: string | null
  actions: ReviewAction[]
  feedback: ReviewFeedback[]
  createdAt: string
  viewCount: number
}

type Props = {
  token: string
  initialReviewLink: ReviewLink
}

type ActionState = {
  isSubmitting: boolean
  mode: "idle" | "approving" | "rejecting" | "comment"
}

export function ReviewClient({ token, initialReviewLink }: Props) {
  const [actions, setActions] = useState<ReviewAction[]>(initialReviewLink.actions)
  const [feedback, setFeedback] = useState<ReviewFeedback[]>(initialReviewLink.feedback)
  const [contactName, setContactName] = useState("")
  const [contactEmail, setContactEmail] = useState("")
  const [contactPhone, setContactPhone] = useState("")
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({})
  const [generalComment, setGeneralComment] = useState("")
  const [actionState, setActionState] = useState<Record<string, ActionState>>({})
  const [generalSubmitting, setGeneralSubmitting] = useState(false)

  const sortedActions = useMemo(() => {
    return [...actions].sort(
      (a, b) => a.sortOrder - b.sortOrder || a.createdAt.localeCompare(b.createdAt),
    )
  }, [actions])

  const agentName = initialReviewLink.agent?.name ?? "Your AI agent"

  const updateActionState = (actionId: string, state: Partial<ActionState>) => {
    setActionState((prev) => ({
      ...prev,
      [actionId]: {
        isSubmitting: state.isSubmitting ?? prev[actionId]?.isSubmitting ?? false,
        mode: state.mode ?? prev[actionId]?.mode ?? "idle",
      },
    }))
  }

  const appendFeedback = (entry: ReviewFeedback) => {
    setFeedback((prev) => [entry, ...prev])
  }

  const updateActionStatus = (actionId: string, status: ReviewAction["status"]) => {
    setActions((prev) =>
      prev.map((action) =>
        action.id === actionId
          ? { ...action, status, updatedAt: new Date().toISOString() }
          : action,
      ),
    )
  }

  const getActionFeedback = (actionId: string) => {
    return feedback.filter((entry) => entry.actionId === actionId)
  }

  const getCommentDraft = (actionId: string) => commentDrafts[actionId] ?? ""

  const setCommentDraft = (actionId: string, value: string) => {
    setCommentDrafts((prev) => ({
      ...prev,
      [actionId]: value,
    }))
  }

  const sharedContactPayload = () => ({
    authorName: contactName ? contactName.trim() : undefined,
    authorEmail: contactEmail ? contactEmail.trim() : undefined,
    authorPhone: contactPhone ? contactPhone.trim() : undefined,
  })

  const submitFeedback = async (actionId: string | null, comment: string) => {
    const payload: Record<string, unknown> = {
      comment: comment.trim(),
      ...sharedContactPayload(),
    }

    if (actionId) {
      payload.actionId = actionId
    }

    const response = await fetch(`/api/review/${token}/feedback`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    })

    const data = (await response.json()) as {
      success: boolean
      feedback?: ReviewFeedback
      error?: string
    }

    if (!response.ok || !data.success || !data.feedback) {
      throw new Error(data?.error || "Failed to submit feedback")
    }

    appendFeedback(data.feedback)
  }

  const handleApprove = async (action: ReviewAction) => {
    if (action.status !== "pending") {
      toast({
        title: "Already processed",
        description: "This item has already been handled. Refresh to see current status.",
      })
      return
    }

    const comment = getCommentDraft(action.id).trim()

    updateActionState(action.id, { isSubmitting: true, mode: "approving" })

    try {
      const payload: Record<string, unknown> = {
        actionId: action.id,
        comment: comment || undefined,
        ...sharedContactPayload(),
      }

      const response = await fetch(`/api/review/${token}/approve`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      })

      const data = (await response.json()) as {
        success: boolean
        feedback?: ReviewFeedback
        error?: string
      }

      if (!response.ok || !data.success) {
        throw new Error(data?.error || "Failed to approve")
      }

      if (data.feedback) {
        appendFeedback(data.feedback)
      }

      updateActionStatus(action.id, "approved")
      setCommentDraft(action.id, "")

      toast({
        title: "Approved",
        description: "Great! This item is now scheduled to publish.",
        variant: "success",
      })
    } catch (error) {
      toast({
        title: "Unable to approve",
        description: error instanceof Error ? error.message : "Please try again shortly.",
        variant: "destructive",
      })
    } finally {
      updateActionState(action.id, { isSubmitting: false, mode: "idle" })
    }
  }

  const handleReject = async (action: ReviewAction) => {
    const comment = getCommentDraft(action.id).trim()

    if (!comment) {
      toast({
        title: "A note helps!",
        description: "Please let us know what needs to change before rejecting.",
        variant: "warning",
      })
      return
    }

    updateActionState(action.id, { isSubmitting: true, mode: "rejecting" })

    try {
      const payload: Record<string, unknown> = {
        actionId: action.id,
        comment,
        ...sharedContactPayload(),
      }

      const response = await fetch(`/api/review/${token}/reject`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      })

      const data = (await response.json()) as {
        success: boolean
        feedback?: ReviewFeedback
        error?: string
      }

      if (!response.ok || !data.success) {
        throw new Error(data?.error || "Failed to reject")
      }

      if (data.feedback) {
        appendFeedback(data.feedback)
      }

      updateActionStatus(action.id, "rejected")
      setCommentDraft(action.id, "")

      toast({
        title: "Marked for changes",
        description: "Thanks! The team will revisit this content with your notes.",
        variant: "default",
      })
    } catch (error) {
      toast({
        title: "Unable to reject",
        description: error instanceof Error ? error.message : "Please try again shortly.",
        variant: "destructive",
      })
    } finally {
      updateActionState(action.id, { isSubmitting: false, mode: "idle" })
    }
  }

  const handleCommentSubmit = async (actionId: string) => {
    const draft = getCommentDraft(actionId).trim()
    if (!draft) {
      toast({
        title: "Comment is empty",
        description: "Add a note before sending.",
        variant: "warning",
      })
      return
    }

    updateActionState(actionId, { isSubmitting: true, mode: "comment" })

    try {
      await submitFeedback(actionId, draft)

      toast({
        title: "Feedback sent",
        description: "Thanks for the notes—we'll keep improving.",
        variant: "success",
      })

      setCommentDraft(actionId, "")
    } catch (error) {
      toast({
        title: "Unable to send",
        description: error instanceof Error ? error.message : "Please try again shortly.",
        variant: "destructive",
      })
    } finally {
      updateActionState(actionId, { isSubmitting: false, mode: "idle" })
    }
  }

  const handleGeneralFeedback = async () => {
    const draft = generalComment.trim()
    if (!draft) {
      toast({
        title: "Comment is empty",
        description: "Add a note before sending.",
        variant: "warning",
      })
      return
    }

    setGeneralSubmitting(true)

    try {
      await submitFeedback(null, draft)
      toast({
        title: "Feedback sent",
        description: "Thanks for the feedback!",
        variant: "success",
      })
      setGeneralComment("")
    } catch (error) {
      toast({
        title: "Unable to send",
        description: error instanceof Error ? error.message : "Please try again shortly.",
        variant: "destructive",
      })
    } finally {
      setGeneralSubmitting(false)
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-8 px-4 py-10">
      <header className="flex flex-col gap-3 text-center">
        <h1 className="text-foreground text-3xl font-semibold tracking-tight">
          Review content from {agentName}
        </h1>
        {initialReviewLink.notes && (
          <p className="text-muted-foreground text-sm">{initialReviewLink.notes}</p>
        )}
        <div className="border-border bg-muted/40 text-muted-foreground flex flex-col gap-2 rounded-lg border p-4 text-sm">
          <p>
            Decisions apply immediately—approving a post will schedule or publish it right away.
          </p>
          <p>You're welcome to leave comments alongside approvals or rejections.</p>
        </div>
      </header>

      <section className="border-border bg-background/60 grid gap-4 rounded-lg border p-6 shadow-sm">
        <h2 className="text-foreground text-lg font-medium">How can we reach you?</h2>
        <div className="grid gap-4 md:grid-cols-3">
          <div className="grid gap-2">
            <label className="text-muted-foreground text-sm font-medium" htmlFor="contact-name">
              Your name
            </label>
            <Input
              id="contact-name"
              placeholder="Optional"
              value={contactName}
              onChange={(event) => setContactName(event.target.value)}
            />
          </div>
          <div className="grid gap-2">
            <label className="text-muted-foreground text-sm font-medium" htmlFor="contact-email">
              Email
            </label>
            <Input
              id="contact-email"
              type="email"
              placeholder="Optional"
              value={contactEmail}
              onChange={(event) => setContactEmail(event.target.value)}
            />
          </div>
          <div className="grid gap-2">
            <label className="text-muted-foreground text-sm font-medium" htmlFor="contact-phone">
              Phone
            </label>
            <Input
              id="contact-phone"
              placeholder="Optional"
              value={contactPhone}
              onChange={(event) => setContactPhone(event.target.value)}
            />
          </div>
        </div>
      </section>

      <section className="grid gap-6">
        {sortedActions.map((action) => {
          const statusVariant: "default" | "secondary" | "destructive" | "outline" =
            action.status === "approved"
              ? "default"
              : action.status === "rejected" || action.status === "failed"
                ? "destructive"
                : action.status === "scheduled"
                  ? "secondary"
                  : "outline"

          const state = actionState[action.id]
          const isProcessing = state?.isSubmitting ?? false
          const mood = state?.mode ?? "idle"
          const actionTitle = getActionTitleFromData(action.data)
          const actionText = getPrimaryActionText(action.data)
          const media = getActionMediaReferences(action.data)

          return (
            <Card key={action.id} className="border-border/80 bg-background/80 shadow-sm">
              <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-col gap-1">
                  <CardTitle className="text-foreground text-xl font-semibold">
                    {actionTitle}
                  </CardTitle>
                  <div className="text-muted-foreground flex flex-wrap items-center gap-3 text-sm">
                    <span className="flex items-center gap-1">
                      <Badge variant={statusVariant as any} className="capitalize">
                        {action.status}
                      </Badge>
                    </span>
                    <span className="flex items-center gap-1">
                      <strong className="text-foreground font-medium">Created:</strong>{" "}
                      {format(new Date(action.createdAt), "MMM d, yyyy • h:mm a")}
                    </span>
                    {action.postAt && (
                      <span className="flex items-center gap-1">
                        <strong className="text-foreground font-medium">Scheduled:</strong>{" "}
                        {format(new Date(action.postAt), "MMM d, yyyy • h:mm a")}
                      </span>
                    )}
                  </div>
                </div>
              </CardHeader>
              <CardContent className="grid gap-6">
                <div className="grid gap-2">
                  <h3 className="text-muted-foreground text-sm font-semibold tracking-wide uppercase">
                    Draft content
                  </h3>
                  <div className="border-border bg-muted/40 text-foreground rounded-md border p-4 text-sm leading-relaxed">
                    <p className="whitespace-pre-wrap">{actionText}</p>
                  </div>
                </div>

                {media.length > 0 && (
                  <div className="grid gap-2">
                    <h3 className="text-muted-foreground text-sm font-semibold tracking-wide uppercase">
                      Attached media
                    </h3>
                    <div className="flex flex-wrap gap-3">
                      {media.map((item) => (
                        <a
                          key={item.id}
                          href={item.url}
                          target="_blank"
                          rel="noreferrer"
                          className="border-border bg-muted/40 text-foreground hover:bg-muted inline-flex items-center rounded-md border px-3 py-2 text-sm transition-colors"
                        >
                          {item.url}
                        </a>
                      ))}
                    </div>
                  </div>
                )}

                <div className="grid gap-2">
                  <h3 className="text-muted-foreground text-sm font-semibold tracking-wide uppercase">
                    Your feedback
                  </h3>
                  {getActionFeedback(action.id).length === 0 ? (
                    <p className="border-border/70 bg-background/60 text-muted-foreground rounded-md border border-dashed p-3 text-sm">
                      No comments yet. Share a note to guide revisions.
                    </p>
                  ) : (
                    <div className="border-border bg-background/50 grid gap-3 rounded-md border p-3">
                      {getActionFeedback(action.id).map((entry) => (
                        <div key={entry.id} className="grid gap-1 text-sm">
                          <div className="flex items-center gap-2">
                            <Badge
                              variant={badgeVariantForFeedback(entry.feedbackType)}
                              className="capitalize"
                            >
                              {entry.feedbackType === "comment"
                                ? "Comment"
                                : entry.feedbackType === "approved"
                                  ? "Approved"
                                  : "Changes requested"}
                            </Badge>
                            <span className="text-muted-foreground text-xs">
                              {format(new Date(entry.submittedAt), "MMM d, yyyy • h:mm a")}
                            </span>
                          </div>
                          {entry.comment && <p className="text-foreground">{entry.comment}</p>}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="grid gap-3">
                  <Textarea
                    placeholder="Leave a comment or request changes"
                    value={getCommentDraft(action.id)}
                    onChange={(event) => setCommentDraft(action.id, event.target.value)}
                    className="min-h-[100px]"
                    disabled={isProcessing}
                  />
                  <div className="flex flex-wrap items-center gap-3">
                    <Button
                      onClick={() => handleCommentSubmit(action.id)}
                      disabled={isProcessing || !getCommentDraft(action.id).trim()}
                      variant="outline"
                    >
                      {mood === "comment" && isProcessing ? "Sending…" : "Send comment"}
                    </Button>
                    <Separator orientation="vertical" className="hidden h-6 sm:block" />
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        onClick={() => handleApprove(action)}
                        disabled={isProcessing || action.status !== "pending"}
                      >
                        {mood === "approving" && isProcessing ? "Approving…" : "Approve"}
                      </Button>
                      <Button
                        onClick={() => handleReject(action)}
                        disabled={isProcessing || action.status !== "pending"}
                        variant="outline"
                      >
                        {mood === "rejecting" && isProcessing ? "Sending…" : "Request changes"}
                      </Button>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          )
        })}
      </section>

      <section className="border-border bg-background/60 grid gap-4 rounded-lg border p-6 shadow-sm">
        <h2 className="text-foreground text-lg font-medium">General feedback</h2>
        <p className="text-muted-foreground text-sm">
          Have broader notes or questions? Share them here and the team will follow up.
        </p>
        <Textarea
          placeholder="Overall impressions or additional direction…"
          value={generalComment}
          onChange={(event) => setGeneralComment(event.target.value)}
          className="min-h-[120px]"
          disabled={generalSubmitting}
        />
        <div>
          <Button
            onClick={handleGeneralFeedback}
            disabled={generalSubmitting || !generalComment.trim()}
          >
            {generalSubmitting ? "Sending…" : "Send general feedback"}
          </Button>
        </div>
      </section>
    </div>
  )
}
function badgeVariantForFeedback(
  type: ReviewFeedback["feedbackType"],
): "default" | "destructive" | "secondary" | "outline" {
  switch (type) {
    case "approved":
      return "default"
    case "rejected":
      return "destructive"
    default:
      return "secondary"
  }
}
