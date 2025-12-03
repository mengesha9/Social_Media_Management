"use client"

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
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useAgentAnalytics } from "@/features/NEW_analytics/analytics-provider"
import { fetchWithAuthClient } from "@/lib/fetches/fetchWithAuthClient"
import { toast } from "@/utils/toast"
import { cn } from "@/utils/ui/utils"
import { InferSelectModel, actionsTable } from "@squib/db"
import { ClipboardIcon, Share2Icon } from "lucide-react"
import { useState } from "react"

type ShareReviewLinkDialogProps = {
  action: InferSelectModel<typeof actionsTable>
  size?: "sm" | "default"
  variant?: "outline" | "ghost" | "default"
  className?: string
}

export function ShareReviewLinkDialog({
  action,
  size = "sm",
  variant = "outline",
  className,
}: ShareReviewLinkDialogProps) {
  const { user, refreshReviewLinks } = useAgentAnalytics()
  const [isOpen, setIsOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [reviewerName, setReviewerName] = useState("")
  const [reviewerEmail, setReviewerEmail] = useState("")
  const [reviewerPhone, setReviewerPhone] = useState("")
  const [shareLink, setShareLink] = useState<string | null>(null)

  const resetForm = () => {
    setReviewerName("")
    setReviewerEmail("")
    setReviewerPhone("")
    setShareLink(null)
  }

  const handleOpenChange = (open: boolean) => {
    setIsOpen(open)
    if (!open) {
      resetForm()
    }
  }

  const handleCreateLink = async () => {
    const name = reviewerName.trim()
    const email = reviewerEmail.trim()
    const phone = reviewerPhone.trim()

    if (!name || !email) {
      toast({
        title: "Missing reviewer details",
        description: "Please provide a name and email to send the review link.",
        variant: "warning",
      })
      return
    }

    setIsLoading(true)
    try {
      const response = await fetchWithAuthClient("/api/review/links/reviewer", {
        method: "POST",
        body: JSON.stringify({
          agentId: action.agentId,
          createdByUserId: user?.id ?? null,
          actionIds: [action.id],
          reviewerName: name,
          reviewerEmail: email,
          reviewerPhone: phone || undefined,
        }),
      })

      const data = (await response.json()) as {
        success?: boolean
        token?: string
        error?: string
        email?: {
          success?: boolean
          error?: string
        } | null
      }
      if (!response.ok || !data?.success || !data?.token) {
        throw new Error(data?.error || "Failed to create review link")
      }

      const origin =
        typeof window !== "undefined" && window.location
          ? window.location.origin.replace(/\/$/, "")
          : ""
      const publicLink = origin ? `${origin}/review/${data.token}` : `/review/${data.token}`
      setShareLink(publicLink)

      let copiedToClipboard = false
      const canAttemptClipboard =
        typeof navigator !== "undefined" &&
        typeof navigator.clipboard !== "undefined" &&
        typeof document !== "undefined" &&
        typeof document.hasFocus === "function" &&
        document.hasFocus()

      if (canAttemptClipboard) {
        try {
          await navigator.clipboard.writeText(publicLink)
          toast({
            title: "Review link created",
            description: "We copied the link to your clipboard.",
            variant: "success",
          })
          copiedToClipboard = true
        } catch (error) {
          copiedToClipboard = false
        }
      }

      if (!copiedToClipboard) {
        toast({
          title: "Review link created",
          description: "Copy the link below and send it to your client.",
        })
      }

      if (data.email?.success) {
        toast({
          title: "Invite email sent",
          description: `We emailed ${email}.`,
          variant: "success",
        })
      } else if (data.email?.success === false) {
        toast({
          title: "Email invite failed",
          description: data.email.error ?? "Check your email settings and try again.",
          variant: "warning",
        })
      }

      if (refreshReviewLinks) {
        await refreshReviewLinks()
      }
    } catch (error) {
      toast({
        title: "Unable to create review link",
        description: error instanceof Error ? error.message : "Please try again later.",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  const handleCopyLink = async () => {
    if (!shareLink) return

    try {
      if (typeof navigator !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(shareLink)
        toast({
          title: "Link copied",
          description: "You can now send it to your client.",
          variant: "success",
        })
      } else {
        throw new Error("Clipboard unavailable")
      }
    } catch (error) {
      toast({
        title: "Unable to copy link",
        description: error instanceof Error ? error.message : "Copy the link manually.",
        variant: "destructive",
      })
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button size={size} className={cn("gap-2", className)}>
          <Share2Icon className="size-4" />
          {/* Share link */}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Share for client review</DialogTitle>
          <DialogDescription>
            Send a review link so your client can approve or request changes without logging in.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4">
          <div className="grid gap-2">
            <Label htmlFor="reviewer-name" className="text-sm font-medium">
              Reviewer name
            </Label>
            <Input
              id="reviewer-name"
              placeholder="e.g. Jane Client"
              value={reviewerName}
              onChange={(event) => setReviewerName(event.target.value)}
              disabled={isLoading}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="reviewer-email" className="text-sm font-medium">
              Email address
            </Label>
            <Input
              id="reviewer-email"
              type="email"
              placeholder="client@example.com"
              value={reviewerEmail}
              onChange={(event) => setReviewerEmail(event.target.value)}
              disabled={isLoading}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="reviewer-phone" className="text-sm font-medium">
              Phone (optional)
            </Label>
            <Input
              id="reviewer-phone"
              placeholder="+1 (555) 123-4567"
              value={reviewerPhone}
              onChange={(event) => setReviewerPhone(event.target.value)}
              disabled={isLoading}
            />
          </div>
          {shareLink && (
            <div className="border-border/70 bg-muted/30 text-muted-foreground rounded-md border p-3 text-xs break-all">
              {shareLink}
            </div>
          )}
        </div>

        <DialogFooter className="flex flex-col gap-2 sm:flex-row sm:justify-between">
          {shareLink ? (
            <>
              <Button
                variant="outline"
                onClick={handleCopyLink}
                disabled={isLoading}
                className="gap-2"
              >
                <ClipboardIcon className="size-4" />
                Copy link
              </Button>
              <Button
                variant="secondary"
                onClick={handleCreateLink}
                disabled={isLoading}
                className="gap-2"
              >
                <Share2Icon className="size-4" />
                Create another
              </Button>
            </>
          ) : (
            <Button onClick={handleCreateLink} loading={isLoading} className="gap-2">
              <Share2Icon className="size-4" />
              Send link
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
