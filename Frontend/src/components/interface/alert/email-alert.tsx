"use client"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { useToast } from "@/hooks/use-toast"
import { createClient } from "@/lib/utils/supabase/client"
import { TriangleAlertIcon } from "lucide-react"
import { useState } from "react"
<<<<<<< HEAD
=======
import { useToast } from "@/hooks/use-toast"
>>>>>>> origin/main

export default function EmailAlert() {
  const [isSending, setIsSending] = useState(false)
  const [message, setMessage] = useState("")
  const { toast } = useToast()

  const handleSendEmail = async () => {
    setIsSending(true)

    try {
<<<<<<< HEAD
      const supabase = createClient()
      const user = await supabase.auth.getUser()
      
      if (!user.data.user?.email) {
        throw new Error("No email found for user")
      }

      
      console.log(JSON.stringify({
        email: user.data.user.email,
        name: user.data.user.user_metadata?.name || 'User',
        verificationUrl: `${window.location.origin}/auth/verify?token=${encodeURIComponent(user.data.user.id)}`
      }))
      const response = await fetch('/api/auth/send-verification-email', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          email: user.data.user.email,
          name: user.data.user.user_metadata?.name || 'User',
          verificationUrl: `${window.location.origin}/auth/verify?token=${encodeURIComponent(user.data.user.id)}`
        })
      });

      console.log(response)

      if (response.ok) {
        setMessage("success")
        toast({
          title: "Verification Email Sent!",
          description: "Please check your email to verify your account.",
          variant: "default",
        })
      } else {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to send email");
      }
=======
      // Your email sending logic here
      await new Promise((resolve) => setTimeout(resolve, 2000))

      toast({
        title: "Success!",
        description: "Verification email has been sent.",
        variant: "default",
      })
      setMessage("success")
>>>>>>> origin/main
    } catch (error) {
      console.error('Error sending verification email:', error)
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
      <AlertTitle>Email Verification Required</AlertTitle>
      <AlertDescription className="space-y-4">
        <p>
          Please verify your email address to continue. We&apos;ll send you a verification link.
        </p>
        {message === "success" && (
          <p className="text-sm text-green-600">
            Verification email sent! Please check your inbox.
          </p>
        )}
      </AlertDescription>
      {message !== "success" && (
        <Button 
          variant="link" 
          onClick={handleSendEmail} 
          disabled={isSending}
          className="mt-2"
        >
          {isSending ? "Sending..." : "Send Verification Email"}
        </Button>
      )}
    </Alert>
  )
}
