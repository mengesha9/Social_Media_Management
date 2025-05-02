"use client"

import { Toaster } from "@/components/ui/toaster"
import { ForgotPasswordContext, ForgotPasswordProvider } from "@/context/accounts/forgot-password-provider"
import { Loader2 } from "lucide-react"
import { Suspense, useContext } from "react"
import EmailRequest from "./forgot-password-steps/email-request"
import ResetMode from "./forgot-password-steps/reset-mode"
import VerificationMode from "./forgot-password-steps/verification-mode"

// The main content component that uses the context
function ForgotPasswordContent() {
  const { 
    isVerifying, 
    emailSent, 
    isResetMode, 
    headerContent,
    error 
  } = useContext(ForgotPasswordContext)!;

  let content = null

  // Show password reset form if the token is valid
  if (isResetMode) {
    content = <ResetMode />
  }
  // Show verification code entry form if email has been sent
  else if (emailSent) {
    content = <VerificationMode />
  }
  // Show email request form (default view)
  else {
    content = <EmailRequest />
  }

  return (
    <div className="w-full space-y-6">
      <div className="flex flex-col items-center gap-2">
        <h3 className="text-2xl font-semibold">{headerContent.title}</h3>
        <p className="text-center text-base text-gray-500">
          {headerContent.description}
        </p>
      </div>
      {error && !isResetMode && !emailSent && (
        <div className="text-destructive text-sm font-medium">{error}</div>
      )}
      {!isVerifying && content}
    </div>
  )
}

// The page component that wraps the content with the provider
export default function ForgotPasswordPage() {
  return (
    <Suspense fallback={
        <div className="flex h-screen items-center justify-center">
          <Loader2 className="w-10 h-10 animate-spin" />
        </div>
      }
    >
      <ForgotPasswordProvider>
        <ForgotPasswordContent />
      </ForgotPasswordProvider>
      <Toaster />
    </Suspense>
  )
}
