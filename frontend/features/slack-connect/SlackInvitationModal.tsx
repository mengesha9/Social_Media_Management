"use client"

import { useState } from "react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { SlackInvitationForm } from "./SlackInvitationForm"
import { fetchWithAuthClient } from "@/lib/fetches/fetchWithAuthClient"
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
    setIsLoading(true)
    try {
      const response = await fetchWithAuthClient('/api/slack-connect/invite', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data)
      })
      
      const result = await response.json()
      
      if (response.ok && result.success) {
        toast.success('Slack invitation sent successfully!')
        onClose()
      } else {
        toast.error(result.error || 'Failed to send invitation')
      }
    } catch (error) {
      console.error('Error sending invitation:', error)
      toast.error('Failed to send invitation')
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
            Enter your email address or Slack user ID to receive an invitation to join our Slack workspace.
          </DialogDescription>
        </DialogHeader>
        
        <SlackInvitationForm 
          onSubmit={handleSubmit}
          isLoading={isLoading}
        />
      </DialogContent>
    </Dialog>
  )
}