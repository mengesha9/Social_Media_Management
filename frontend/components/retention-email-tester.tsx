"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
  DropdownMenuLabel,
} from "@/components/ui/dropdown-menu"
import { toast } from "sonner"
import { Mail, Loader2 } from "lucide-react"

interface RetentionEmailTesterProps {
  userId: string
}

type EmailType = "weekly" | "retention" | "approval" | "first-action" | "all"

const emailTypeLabels: Record<EmailType, string> = {
  weekly: "Weekly Scheduling Reminder",
  retention: "Retention Email (No Agent/Draft)",
  approval: "Post Approval Reminder",
  "first-action": "First Action Notification",
  all: "All Email Types",
}

export function RetentionEmailTester({ userId }: RetentionEmailTesterProps) {
  const [sending, setSending] = useState(false)
  const [emailType, setEmailType] = useState<EmailType | null>(null)

  const sendTestEmail = async (type: EmailType) => {
    setSending(true)
    setEmailType(type)

    try {
      const response = await fetch(`/api/test-retention-emails`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          userId,
          emailType: type,
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || "Failed to send test email")
      }

      toast.success(
        type === "all"
          ? "Test emails sent! Check your inbox."
          : `${emailTypeLabels[type]} sent! Check your inbox.`,
        {
          description: data.message || "The email should arrive within a few minutes.",
        }
      )
    } catch (error) {
      console.error("Error sending test email:", error)
      toast.error("Failed to send test email", {
        description: error instanceof Error ? error.message : "Please try again later.",
      })
    } finally {
      setSending(false)
      setEmailType(null)
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          disabled={sending}
          className="gap-2"
        >
          {sending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Sending...
            </>
          ) : (
            <>
              <Mail className="h-4 w-4" />
              Test Emails
            </>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel>Send Test Retention Email</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onClick={() => sendTestEmail("weekly")}
          disabled={sending}
        >
          <div className="flex flex-col gap-1">
            <span className="font-medium">Weekly Scheduling</span>
            <span className="text-xs text-muted-foreground">
              Sunday reminder to schedule posts
            </span>
          </div>
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => sendTestEmail("retention")}
          disabled={sending}
        >
          <div className="flex flex-col gap-1">
            <span className="font-medium">Retention Email</span>
            <span className="text-xs text-muted-foreground">
              No agent (5 days) or draft incomplete (3 days)
            </span>
          </div>
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => sendTestEmail("approval")}
          disabled={sending}
        >
          <div className="flex flex-col gap-1">
            <span className="font-medium">Post Approval</span>
            <span className="text-xs text-muted-foreground">
              Reminder to approve pending posts
            </span>
          </div>
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => sendTestEmail("first-action")}
          disabled={sending}
        >
          <div className="flex flex-col gap-1">
            <span className="font-medium">First Action</span>
            <span className="text-xs text-muted-foreground">
              Agent's first approved action notification
            </span>
          </div>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onClick={() => sendTestEmail("all")}
          disabled={sending}
          className="font-medium text-primary"
        >
          Send All Test Emails
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}