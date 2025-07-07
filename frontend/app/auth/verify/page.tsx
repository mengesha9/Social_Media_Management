/**
 * Email Verification Page
 *
 * This page handles the email verification process after a user clicks the verification link.
 * It verifies the token from the URL against the user's ID and provides appropriate feedback.
 */

import { buttonVariants } from "@/components/ui/button"
import { db, eq, usersTable } from "@squib/db"
import { createClient } from "@/lib/supabase/server"
import { CheckIcon, X } from "lucide-react"
import Link from "next/link"

export default async function page({
  searchParams,
}: {
  searchParams: Promise<{ token: string }>
}) {
  // type was given, but not sure why its here so I removed it
  const { token } = await searchParams
  const supabase = await createClient()
  const { data, error } = await supabase.auth.getUser()
  if (error || !data.user) {
    return <VerifyEmailFailed />
  }

  if (token !== data.user.id) {
    return <VerifyEmailFailed />
  }

  // we need to update our database that the users email is verified
  try {
    await db
      .update(usersTable)
      .set({ emailVerified: true })
      .where(eq(usersTable.id, data.user.id))
    await supabase.auth.updateUser({
      data: {
        we_verified_email: true,
      },
    })
  } catch (_error) {
    console.error("Exception during email verification:", _error)
    return <VerifyEmailFailed />
  }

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
            Your email has been successfully verified!
          </p>
          <Link
            className={`${buttonVariants({ variant: "primary" })} mt-4 w-full`}
            href="/dashboard/overview"
          >
            Go to Dashboard
          </Link>
        </div>

        {/* <VerifyContent token={token} type={type} /> */}
      </div>
    </div>
  )
}

function VerifyEmailFailed() {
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
          <p className="text-muted-foreground mb-4">Failed to verify email</p>
        </div>

        {/* <VerifyContent token={token} type={type} /> */}
      </div>
    </div>
  )
}
