"use client"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { TriangleAlertIcon } from "lucide-react"
import { useState } from "react"

export default function EmailAlert({ userId }: { userId: string }) {
  const [isSending, setIsSending] = useState(false)
  const [message, setMessage] = useState("")

  const handleSendEmail = async () => {
    // wait 2 seconds
    setIsSending(true)
    await new Promise((resolve) => setTimeout(resolve, 2000))
    setIsSending(false)
  }

  return (
    <Alert size="xl" variant="warning">
      <TriangleAlertIcon />
      <AlertTitle>Email not verified</AlertTitle>
      <AlertDescription>
        Please verify your email address. A link has been sent to the email
        address associated to this account.
      </AlertDescription>
      {message !== "success" && (
        <Button variant="link" onClick={handleSendEmail} loading={isSending}>
          Send verification email
        </Button>
      )}
    </Alert>
  )
}
