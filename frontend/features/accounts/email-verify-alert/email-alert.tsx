"use client"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { sendVerificationEmail } from "@/mutations/user/sendVerificationEmail"
import { UserInfo } from "@/types/user"
import { TriangleAlertIcon, CircleCheckBigIcon } from "lucide-react"
import { useState } from "react"

interface EmailAlertProps {
  user: UserInfo
}

export default function EmailAlert({ user }: EmailAlertProps) {
  const [isSending, setIsSending] = useState(false)
  const [message, setMessage] = useState<"success" | "failed" | null>(null)

  const handleSendEmail = async () => {
    setIsSending(true)

    try {
      const { data, error } = await sendVerificationEmail(user.email)
      if (!data || error) {
        setMessage("failed")
        setIsSending(false)
        return
      }

      setMessage("success")
    } catch (error) {
      setMessage("failed")
    } finally {
      setIsSending(false)
    }
  }

  return (
    <>
      {message === "success" && (
        <Alert size="xl" variant="success">
          <CircleCheckBigIcon />
          <AlertTitle className="text-foreground">Email Verification Sent</AlertTitle>
          <AlertDescription className="space-y-4">
            <p className="text-foreground">
              Verification email sent to <strong>{user.email}</strong>. Please check your inbox.
            </p>
          </AlertDescription>
        </Alert>
      )}
      {message === "failed" && (
        <Alert size="xl" variant="warning">
          <TriangleAlertIcon />
          <AlertTitle>Email Verification Required</AlertTitle>
          <AlertDescription className="space-y-4">
            <p>
              Failed to send verification email. Please try again later.
            </p>
          </AlertDescription>
        </Alert>
      )}
      {message === null && (
        <Alert size="xl" variant="warning">
          <TriangleAlertIcon />
          <AlertTitle>Email Verification Required</AlertTitle>
          <AlertDescription className="space-y-4">
            <p>
              Please verify your email address to continue. We&apos;ll send you a
              verification link.
            </p>
            <Button
              variant="link"
              onClick={handleSendEmail}
              loading={isSending}
              className="mt-2 text-start pl-0 justify-start w-auto block"
            >
              Send Verification Email
            </Button>
          </AlertDescription>
        </Alert>
      )}
    </>
  )
}