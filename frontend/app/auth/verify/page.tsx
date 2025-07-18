/**
 * Email Verification Page
 *
 * This page handles the email verification process after a user clicks the verification link.
 * It displays the result of the verification that was performed by the API route handler.
 */

import { buttonVariants } from "@/components/ui/button"
import { createClient } from "@/lib/supabase/server"
import { CheckIcon, X } from "lucide-react"
import Link from "next/link"
import { redirect } from "next/navigation"

export default async function page({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; success?: string; already?: string; error?: string }>
}) {
  const params = await searchParams
  
  // If there's a token, redirect to the API route to process it
  if (params.token) {
    redirect(`/api/auth/verify?token=${params.token}`)
  }

  // Check if user is already signed in
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  // Handle the result from the API route
  if (params.success === "true") {
    // If user is signed in and verification successful, redirect to dashboard
    if (user) {
      redirect("/dashboard/overview")
    }
    return <VerifyEmailSuccess alreadyVerified={params.already === "true"} />
  }

  return <VerifyEmailFailed error={params.error} />
}

function VerifyEmailSuccess({ alreadyVerified }: { alreadyVerified: boolean }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center p-4">
      <div className="bg-background w-full max-w-md rounded-lg border p-8 shadow-md">
        <h1 className="mb-6 text-center text-2xl font-bold">
          Email Verification
        </h1>
        <div className="text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-green-300 bg-green-100 dark:bg-green-900">
            <CheckIcon className="h-6 w-6 text-green-600 dark:text-green-300" />
          </div>
          <p className="text-muted-foreground mb-4">
            {alreadyVerified 
              ? "Your email was already verified!" 
              : "Your email has been successfully verified!"
            }
          </p>
          <Link
            className={`${buttonVariants({ variant: "primary" })} mt-4 w-full`}
            href="/dashboard/overview"
          >
            Go to Dashboard
          </Link>
        </div>
      </div>
    </div>
  )
}

function VerifyEmailFailed({ error }: { error?: string }) {
  const errorMessages: Record<string, string> = {
    "no-token": "No verification token provided.",
    "invalid-token": "The verification link is invalid or expired.",
    "failed": "Failed to verify email. Please try again.",
  }

  const errorMessage = error && errorMessages[error] 
    ? errorMessages[error] 
    : "Failed to verify email. The verification link may be invalid or expired."

  return (
    <div className="flex min-h-screen flex-col items-center justify-center p-4">
      <div className="bg-background w-full max-w-md rounded-lg border p-8 shadow-md">
        <h1 className="mb-6 text-center text-2xl font-bold">
          Email Verification
        </h1>
        <div className="text-center">
          <div className="bg-destructive-background border-destructive-border mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full border">
            <X className="text-destructive h-6 w-6" />
          </div>
          <p className="text-muted-foreground mb-4">
            {errorMessage}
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
