/**
 * Email Verification Page
 *
 */

import { buttonVariants } from "@/components/ui/button"
import { createClient } from "@/lib/supabase/server"
import EmailAlert from "@/features/accounts/email-verify-alert/email-alert"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { Mail, X } from "lucide-react"
import Link from "next/link"
import { redirect } from "next/navigation"

export default async function EmailVerifyPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>
}) {
  const params = await searchParams
  const error = params.error

  // Check if user is signed in
  const supabase = await createClient()
  const { data: authData } = await supabase.auth.getUser()
  
  if (!authData.user) {
    return <NotSignedInView error={error} />
  }

  // Get user info to check if already verified
  const { data: userInfo, error: userError } = await getUserInfo()
  
  if (userError || !userInfo) {
    return <NotSignedInView error={error} />
  }

  if (userInfo.emailVerified) {
    // User is already verified, redirect to dashboard
    redirect("/dashboard/overview")
  }

  // Show the email verification prompt with resend option
  return <SignedInView user={userInfo} error={error} />
}

function NotSignedInView({ error }: { error?: string }) {
  const errorMessages: Record<string, string> = {
    "no-token": "No verification token provided.",
    "invalid-token": "The verification link is invalid or expired.",
    "failed": "Failed to verify email. Please try again.",
  }

  const showError = error && errorMessages[error]

  return (
    <div className="flex min-h-screen flex-col items-center justify-center p-4">
      <div className="bg-background w-full max-w-md rounded-lg border p-8 shadow-md">
        <h1 className="mb-6 text-center text-2xl font-bold">
          Email Verification
        </h1>
        <div className="text-center">
          <div className={`mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full border ${
            showError 
              ? "border-destructive-border bg-destructive-background" 
              : "border-muted-foreground/20 bg-muted"
          }`}>
            {showError ? (
              <X className="h-6 w-6 text-destructive" />
            ) : (
              <Mail className="h-6 w-6 text-muted-foreground" />
            )}
          </div>
          <p className="text-muted-foreground mb-6">
            {showError 
              ? errorMessages[error] 
              : "Please sign in to verify your email address."
            }
          </p>
          <div className="space-y-2">
            <Link
              className={`${buttonVariants({ variant: "primary" })} w-full`}
              href="/accounts/sign-in"
            >
              Sign In
            </Link>
            <Link
              className={`${buttonVariants({ variant: "outline" })} w-full`}
              href="/accounts/sign-up"
            >
              Create New Account
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}

function SignedInView({ user, error }: { user: any; error?: string }) {
  const errorMessages: Record<string, string> = {
    "no-token": "No verification token provided.",
    "invalid-token": "The verification link is invalid or expired.",
    "failed": "Failed to verify email. Please try again.",
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center p-4">
      <div className="bg-background w-full max-w-md rounded-lg border p-8 shadow-md">
        <h1 className="mb-6 text-center text-2xl font-bold">
          Verify Your Email
        </h1>
        {error && errorMessages[error] && (
          <div className="mb-6">
            <div className="bg-destructive-background border-destructive-border mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full border">
              <X className="h-6 w-6 text-destructive" />
            </div>
            <p className="text-center text-muted-foreground">
              {errorMessages[error]}
            </p>
          </div>
        )}
        <EmailAlert user={user} />
      </div>
    </div>
  )
}