"use client"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { sendVerificationEmail } from "@/mutations/user/sendVerificationEmail"
import { useToast } from "@/hooks/use-toast"
import { UserInfo } from "@/types/user"
import { TriangleAlertIcon } from "lucide-react"
import { useState } from "react"

interface EmailAlertProps {
  user: UserInfo
}

export default function EmailAlert({ user }: EmailAlertProps) {
  const [isSending, setIsSending] = useState(false)
  const [message, setMessage] = useState<"success" | "failed" | null>(null)
  const { toast } = useToast()

  const handleSendEmail = async () => {
    setIsSending(true)

    try {
      const { data, error } = await sendVerificationEmail(user.email)
      if (!data || error) {
        console.error("Failed to send verification email:", error)
        setMessage("failed")
        setIsSending(false)
        return
      }

      setMessage("success")
      toast({
        title: "Verification Email Sent!",
        description: "Please check your email to verify your account.",
        variant: "default",
      })
    } catch (error) {
      console.error("Failed to send verification email:", error)
      setMessage("failed")
      toast({
        title: "Error",
        description:
          error instanceof Error
            ? error.message
            : "Failed to send verification email. Please try again.",
        variant: "destructive",
      })
    } finally {
      setIsSending(false)
    }
  }

  return (
    <Alert size="xl" variant="warning">
      <TriangleAlertIcon />
      <AlertTitle>Email Verification Required</AlertTitle>
      <AlertDescription className="space-y-4">
        <p>
          Please verify your email address to continue. We&apos;ll send you a
          verification link.
        </p>
        {message === "success" && (
          <p className="text-warning text-sm">
            Verification email sent! Please check your inbox.
          </p>
        )}
        {message === "failed" && (
          <p className="text-warning text-sm">
            Failed to send verification email. Please try again later.
          </p>
        )}
      </AlertDescription>
      {message === null && (
        <Button
          variant="link"
          onClick={handleSendEmail}
          loading={isSending}
          className="mt-2"
        >
          Send Verification Email
        </Button>
      )}
    </Alert>
  )
}
