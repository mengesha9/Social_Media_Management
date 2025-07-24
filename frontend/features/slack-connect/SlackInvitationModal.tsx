"use client"

import { useState } from "react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { SlackInvitationForm } from "./SlackInvitationForm"
import { fetchWithAuthClient } from "@/lib/fetches/fetchWithAuthClient"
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

export function SlackInvitationModal({ isOpen, onClose }: SlackInvitationModalProps) {
  const [isLoading, setIsLoading] = useState(false)

  const handleSubmit = async (data: InvitationData) => {
    console.log("handleSubmit", data)
    setIsLoading(true)
    try {
      // Get current user ID from Supabase auth
      const supabase = createClient()
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser()

      if (authError || !user) {
        toast.error("Authentication error. Please try again.")
        return
      }

      console.log("Sending Slack Connect invitation", { ...data, userId: user.id })
      const response = await fetchWithAuthClient("/api/slack-connect/invite", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...data,
          userId: user.id,
        }),
      })

      const result = await response.json()

      if (response.ok && result.success) {
        toast.success("Slack invitation sent successfully!")
        onClose()
      } else {
        toast.error(result.error || "Failed to send invitation")
      }
    } catch (error) {
      console.error("Error sending invitation:", error)
      toast.error("Failed to send invitation")
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Connect to Squib Slack Workspace</DialogTitle>
          <DialogDescription>
            Enter your email address or Slack user ID to receive an invitation to join our Slack
            workspace.
          </DialogDescription>
        </DialogHeader>

        <SlackInvitationForm onSubmit={handleSubmit} isLoading={isLoading} />
      </DialogContent>
    </Dialog>
  )
}
