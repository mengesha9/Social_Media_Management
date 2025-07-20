/**
 * Email Verification Success Page
 *
 * This page is shown after successful email verification.
 * Users are redirected here from the API route handler after their email is verified.
 */

import { buttonVariants } from "@/components/ui/button"
import { createClient } from "@/lib/supabase/server"
import { CheckIcon } from "lucide-react"
import Link from "next/link"

export default async function VerifySuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ already?: string }>
}) {
  const params = await searchParams
  const alreadyVerified = params.already === "true"

  // Check if user is signed in
  const supabase = await createClient()
  const { data: authData } = await supabase.auth.getUser()
  
  // If user is signed in, redirect to dashboard after a short delay
  if (authData.user) {
    return <VerifyEmailSuccess alreadyVerified={alreadyVerified} redirectToDashboard />
  }

  return <VerifyEmailSuccess alreadyVerified={alreadyVerified} />
}

function VerifyEmailSuccess({ 
  alreadyVerified, 
  redirectToDashboard = false 
}: { 
  alreadyVerified: boolean
  redirectToDashboard?: boolean 
}) {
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
          
          {redirectToDashboard ? (
            <>
              <p className="text-sm text-muted-foreground mb-6">
                Redirecting you to your dashboard...
              </p>
              <Link
                className={`${buttonVariants({ variant: "primary" })} mt-4 w-full`}
                href="/dashboard/overview"
              >
                Go to Dashboard Now
              </Link>
              <script dangerouslySetInnerHTML={{
                __html: `
                  setTimeout(() => {
                    window.location.href = '/dashboard/overview';
                  }, 2000);
                `
              }} />
            </>
          ) : (
            <div className="space-y-2 mt-6">
              <Link
                className={`${buttonVariants({ variant: "primary" })} w-full`}
                href="/accounts/sign-in"
              >
                Sign In to Continue
              </Link>
              <Link
                className={`${buttonVariants({ variant: "outline" })} w-full`}
                href="/"
              >
                Go to Homepage
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}