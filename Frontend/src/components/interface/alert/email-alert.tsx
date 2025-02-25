"use client"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { TriangleAlertIcon } from "lucide-react"
import { useState } from "react"
import { useToast } from "@/components/ui/use-toast"

export default function EmailAlert({ userId }: { userId: string }) {
  const [isSending, setIsSending] = useState(false)
  const [message, setMessage] = useState("")
  const { toast } = useToast()

  const handleSendEmail = async () => {
    setIsSending(true)
    
    try {
      // Your email sending logic here
      await new Promise((resolve) => setTimeout(resolve, 2000))
      
      toast({
        title: "Success!",
        description: "Verification email has been sent.",
        variant: "default",
      })
      setMessage("success")
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to send verification email. Please try again.",
        variant: "destructive",
      })
    } finally {
      setIsSending(false)
    }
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
