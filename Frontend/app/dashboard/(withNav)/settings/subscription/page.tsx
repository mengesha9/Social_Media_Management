import EmailVerifyAlert from "@/features/accounts/email-verify-alert/email-verify-alert"
import { createClient } from "@/lib/supabase/server"
import { redirect } from "next/navigation"
import SubscriptionView from "./subscription-view"
import { db } from "@squib/db"
import { usersTable } from "@squib/db/src/schema"
import { eq } from "drizzle-orm"
import { toast } from "@/utils/toast"
import { getUserInfo } from "@/fetches/user/getUserInfo"
export default async function SubscriptionPage() {
  const { data, error } = await getUserInfo()

  if (error || !data) {
    return toast({
      title: "Error",
      description: "User profile not found. Please contact support.",
    })
  }

  return (
    <div className="flex flex-grow flex-col gap-3">
      <EmailVerifyAlert />
      <div className="mb-6 flex flex-col">
        <h2 className="text-2xl font-medium">Subscription</h2>
        <p className="text-muted-foreground text-sm">
          Manage your subscription plan, billing details, and agent allocation
        </p>
      </div>

      {/* Pass user data to client component */}
      <SubscriptionView user={data} />
    </div>
  )
}
