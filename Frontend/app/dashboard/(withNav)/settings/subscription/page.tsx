import EmailVerifyAlert from "@/features/accounts/email-verify-alert/email-verify-alert"
import { createClient } from "@/lib/supabase/server"
import { redirect } from "next/navigation"
import SubscriptionView from "./subscription-view"
import { db } from "@squib/db"
import { usersTable } from "@squib/db/src/schema"
import { eq } from "drizzle-orm"
import { toast } from "@/utils/toast"
export default async function SubscriptionPage() {

  const supabase = await createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  
  if (authError || !user) {
    redirect("/accounts/sign-in")
  }


  const [userData] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.id, user.id))
    .limit(1)

  if (!userData) {
    return (
      toast({title: "Error", description: "User profile not found. Please contact support."})
    )
  }

  return (
    <div className="flex flex-grow flex-col gap-3">
      <EmailVerifyAlert />
      <div className="flex flex-col mb-6">
        <h2 className="text-2xl font-medium">Subscription</h2>
        <p className="text-muted-foreground text-sm">
          Manage your subscription plan, billing details, and agent allocation
        </p>
      </div>
      
      {/* Pass user data to client component */}
      <SubscriptionView user={userData} />
    </div>
  )
}
