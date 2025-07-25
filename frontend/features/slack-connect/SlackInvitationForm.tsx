"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

interface InvitationData {
  email?: string
}

interface SlackInvitationFormProps {
  onSubmit: (data: InvitationData) => Promise<void>
  isLoading: boolean
}

export function SlackInvitationForm({ onSubmit, isLoading }: SlackInvitationFormProps) {
  const [email, setEmail] = useState("")
  const [validationError, setValidationError] = useState("")

  const validateInput = () => {
    setValidationError("")

    if (!email.trim()) {
      setValidationError("Email address is required")
      return false
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(email.trim())) {
      setValidationError("Please enter a valid email address")
      return false
    }

    return true
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!validateInput()) {
      return
    }

    const data: InvitationData = {}
    data.email = email.trim()

    await onSubmit(data)
  }

  const handleInputChange =
    (setter: (value: string) => void) => (e: React.ChangeEvent<HTMLInputElement>) => {
      setter(e.target.value)
      if (validationError) {
        setValidationError("")
      }
    }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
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
        <p className="text-muted-foreground text-xs">
          We'll send you an invitation to join our Slack workspace
        </p>
      </div>

      {validationError && <p className="text-sm text-red-500">{validationError}</p>}

      <Button type="submit" loading={isLoading} className="w-full" disabled={isLoading}>
        {isLoading ? "Sending Invitation..." : "Send Invitation"}
      </Button>
    </form>
  )
}
