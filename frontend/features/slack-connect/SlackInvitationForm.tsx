"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Label } from "@/components/ui/label"

interface InvitationData {
  email?: string
  slackUserId?: string
}

interface SlackInvitationFormProps {
  onSubmit: (data: InvitationData) => Promise<void>
  isLoading: boolean
}

export function SlackInvitationForm({ onSubmit, isLoading }: SlackInvitationFormProps) {
  const [invitationType, setInvitationType] = useState<'email' | 'slack_id'>('email')
  const [email, setEmail] = useState('')
  const [slackUserId, setSlackUserId] = useState('')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    // Basic client-side validation
    if (invitationType === 'email' && !email.trim()) {
      return
    }
    if (invitationType === 'slack_id' && !slackUserId.trim()) {
      return
    }
    
    const data: InvitationData = {}
    if (invitationType === 'email') {
      data.email = email.trim()
    } else {
      data.slackUserId = slackUserId.trim()
    }

    await onSubmit(data)
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <RadioGroup value={invitationType} onValueChange={(value) => setInvitationType(value as 'email' | 'slack_id')}>
        <div className="flex items-center space-x-2">
          <RadioGroupItem value="email" id="email" />
          <Label htmlFor="email">Email Address</Label>
        </div>
        <div className="flex items-center space-x-2">
          <RadioGroupItem value="slack_id" id="slack_id" />
          <Label htmlFor="slack_id">Slack User ID</Label>
        </div>
      </RadioGroup>
      
      {invitationType === 'email' ? (
        <Input
          type="email"
          placeholder="your@email.com"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          disabled={isLoading}
        />
      ) : (
        <Input
          type="text"
          placeholder="U1234567890"
          required
          value={slackUserId}
          onChange={(e) => setSlackUserId(e.target.value)}
          disabled={isLoading}
        />
      )}
      
      <Button type="submit" loading={isLoading} className="w-full">
        Send Invitation
      </Button>
    </form>
  )
}