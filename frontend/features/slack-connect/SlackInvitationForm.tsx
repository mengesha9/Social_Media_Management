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
  const [validationError, setValidationError] = useState('')

  const validateInput = () => {
    setValidationError('')
    
    if (invitationType === 'email') {
      if (!email.trim()) {
        setValidationError('Email address is required')
        return false
      }
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
      if (!emailRegex.test(email.trim())) {
        setValidationError('Please enter a valid email address')
        return false
      }
    } else {
      if (!slackUserId.trim()) {
        setValidationError('Slack User ID is required')
        return false
      }
      // Basic Slack User ID format validation (starts with U followed by alphanumeric)
      const slackIdRegex = /^[UW][A-Z0-9]{8,}$/
      if (!slackIdRegex.test(slackUserId.trim())) {
        setValidationError('Please enter a valid Slack User ID (e.g., U1234567890)')
        return false
      }
    }
    
    return true
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!validateInput()) {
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

  const handleInputChange = (setter: (value: string) => void) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setter(e.target.value)
    if (validationError) {
      setValidationError('')
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <RadioGroup 
        value={invitationType} 
        onValueChange={(value) => {
          setInvitationType(value as 'email' | 'slack_id')
          setValidationError('')
          setEmail('')
          setSlackUserId('')
        }}
        disabled={isLoading}
      >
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
        <div className="space-y-2">
          <Input
            type="email"
            placeholder="your@email.com"
            required
            value={email}
            onChange={handleInputChange(setEmail)}
            disabled={isLoading}
            className={validationError ? "border-red-500" : ""}
          />
          <p className="text-xs text-muted-foreground">
            We'll send you an invitation to join our Slack workspace
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          <Input
            type="text"
            placeholder="U1234567890"
            required
            value={slackUserId}
            onChange={handleInputChange(setSlackUserId)}
            disabled={isLoading}
            className={validationError ? "border-red-500" : ""}
          />
          <p className="text-xs text-muted-foreground">
            Find your Slack User ID in your Slack profile settings
          </p>
        </div>
      )}

      {validationError && (
        <p className="text-sm text-red-500">{validationError}</p>
      )}
      
      <Button type="submit" loading={isLoading} className="w-full" disabled={isLoading}>
        {isLoading ? "Sending Invitation..." : "Send Invitation"}
      </Button>
    </form>
  )
}