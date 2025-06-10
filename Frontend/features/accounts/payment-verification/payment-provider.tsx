"use server"
import { buttonVariants } from "@/components/ui/button"
import { CheckIcon, X } from "lucide-react"
import Link from "next/link"
import React from "react"

import { eq } from "@squib/db"
import { usersTable } from "@squib/db/src/schema"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { db } from "@squib/db"
import { redirect } from "next/navigation"

export const PaymentSuccess = async () => {
  const {data:user, error} = await getUserInfo()
if (error || !user) {
  return <PaymentFailed error={error} />
}
  await db.update(usersTable).set({
    plan: "monthly",
  }).where(eq(usersTable.id, user.id))
  
setTimeout(() => {
  redirect("/dashboard/settings/subscription")
}, 4000)

  return (
    <div className="flex min-h-screen flex-col items-center justify-center p-4">
      <div className="bg-background w-full max-w-md rounded-lg border p-8 shadow-md">
        <h1 className="mb-6 text-center text-2xl font-bold">
          Payment Successful
        </h1>
        <div className="text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-green-300 bg-green-100 dark:bg-green-900">
            <CheckIcon className="h-6 w-6 text-green-600 dark:text-green-300" />
          </div>
          <Link
            className={`${buttonVariants({ variant: "primary" })} mt-4 w-full`}
            href="/dashboard/settings/subscription"
          >
            Back 
          </Link>
        </div>
      </div>
    </div>
  )
}

export const PaymentFailed = async ({ error }: { error?: string }) => {
  redirect("/dashboard/settings/subscription")
  return (
    <div className="flex min-h-screen flex-col items-center justify-center p-4">
      <div className="bg-background w-full max-w-md rounded-lg border p-8 shadow-md">
        <h1 className="mb-6 text-center text-2xl font-bold">
          Payment Verification
        </h1>
        <div className="text-center">
          <div className="bg-destructive-background border-destructive-border mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full border">
            <X className="text-destructive h-6 w-6" />
          </div>
          <p className="text-muted-foreground mb-4">
            {error || "User not found with the provided email or userId."}
          </p>
          <Link
            className={`${buttonVariants({ variant: "primary" })} mt-4 w-full`}
            href="/login"
          >
            Go to Login
          </Link>
        </div>
      </div>
    </div>
  )
}

