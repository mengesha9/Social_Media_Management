"use client"

import { useState, useEffect } from "react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { SlackInvitationForm } from "./SlackInvitationForm"
import { createClient } from "@/lib/supabase/client"
import { toast } from "sonner"

interface InvitationData {
  email?: string
  slackUserId?: string
}

interface SlackInvitationModalProps {
  isOpen: boolean
  onClose: () => void
}

interface InvitationResponse {
  success: boolean
  invitationId?: string
  channelName?: string
  error?: string
}

export function SlackInvitationModal({ isOpen, onClose }: SlackInvitationModalProps) {
  const [isLoading, setIsLoading] = useState(false)
  const [submissionState, setSubmissionState] = useState<"idle" | "success" | "error">("idle")
  const [channelName, setChannelName] = useState<string>("")
  const [errorMessage, setErrorMessage] = useState<string>("")
  const [successMessage, setSuccessMessage] = useState<string>("")

  const handleSubmit = async (data: InvitationData) => {
    setIsLoading(true)
    setSubmissionState("idle")
    setErrorMessage("")
    setSuccessMessage("")

    try {
      // Get current user ID from Supabase auth
      const supabase = createClient()
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser()

      if (authError || !user) {
        setErrorMessage("Authentication error. Please sign in and try again.")
        setSubmissionState("error")
        return
      }

      const response = await fetch("/api/slack-connect/invite", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...data,
          userId: user.id,
        }),
      })

      const result: InvitationResponse = await response.json()

      if (response.ok && result.success) {
        setSubmissionState("success")
        setChannelName(result.channelName || "")
        const channelInfo = result.channelName ? ` to channel #${result.channelName}` : ""
        setSuccessMessage(
          `Slack invitation sent successfully${channelInfo}! Check your email or Slack for the invitation.`,
        )
        // Close modal after a brief delay to show success state
        setTimeout(() => {
          onClose()
          setSubmissionState("idle")
          setSuccessMessage("")
        }, 1500)
      } else {
        setSubmissionState("error")
        // Handle specific error messages
        if (result.error === "You have exceeded the invitation limit. Please try again later.") {
          setErrorMessage("You've reached the daily invitation limit. Please try again tomorrow.")
        } else if (result.error === "An invitation has already been sent to this address.") {
          setErrorMessage(
            "An invitation was already sent recently. Please check your email or try again later.",
          )
        } else {
          setErrorMessage(result.error || "Failed to send invitation. Please try again.")
        }
      }
    } catch (error) {
      console.error("Error sending invitation:", error)
      setSubmissionState("error")
      if (error instanceof TypeError && error.message.includes("fetch")) {
        setErrorMessage("Network error. Please check your connection and try again.")
      } else {
        setErrorMessage("An unexpected error occurred. Please try again.")
      }
    } finally {
      setIsLoading(false)
    }
  }

  const handleClose = () => {
    if (!isLoading) {
      onClose()
      setSubmissionState("idle")
      setChannelName("")
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="max-w">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {submissionState === "success" ? (
              <>
                <div className="flex h-5 w-5 items-center justify-center rounded-full bg-green-500">
                  <svg
                    className="h-3 w-3 text-white"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M5 13l4 4L19 7"
                    />
                  </svg>
                </div>
                Invitation Sent!
              </>
            ) : (
              "Squib's Slack Workspace"
            )}
          </DialogTitle>
          <DialogDescription>
            {submissionState === "success"
              ? `Your invitation has been sent successfully${channelName ? ` to channel #${channelName}` : ""}. Check your email or Slack for the invitation link.`
              : "Enter your email address to receive an invitation to join our Slack workspace."}
          </DialogDescription>
        </DialogHeader>

        {/* Show error message if present and not in success state */}
        {errorMessage && submissionState !== "success" && (
          <div className="mb-2 rounded bg-red-100 px-3 py-2 text-sm text-red-700">
            {errorMessage}
          </div>
        )}
        {/* Show form unless in success state */}
        {submissionState !== "success" && (
          <SlackInvitationForm onSubmit={handleSubmit} isLoading={isLoading} />
        )}
        {/* Show success state and message */}
        {submissionState === "success" && (
          <>
            {successMessage && (
              <div className="mb-2 rounded bg-green-100 px-3 py-2 text-sm text-green-700">
                {successMessage}
              </div>
            )}
            <div className="flex justify-center py-4">
              <Button onClick={handleClose} variant="outline">
                Close
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
