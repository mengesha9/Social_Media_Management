import { getUserInfo } from "@/fetches/user/getUserInfo"
import { flowgladServer } from "@/lib/flowglad"
import { createClient } from "@/lib/supabase/server"
import { agentsTable, and, db, eq, or } from "@squib/db"
import { notFound, redirect } from "next/navigation"

// TODO: clean this up

export default async function page({
  searchParams,
}: {
  searchParams: Promise<{ checkout: string }>
}) {
  const { checkout } = await searchParams

  if (checkout === "success") {
    const { data, error } = await getUserInfo({ withOrganization: true })
    if (error || !data) {
      return notFound()
    }

    if (data.agencyId) {
      redirect("/dashboard/overview")
    }

    try {
      const { currentSubscriptions } = await flowgladServer.getBilling()
      const toCancel = currentSubscriptions?.filter(
        (subscription) =>
          subscription.metadata?.plan === "engagement_only_monthly" ||
          subscription.metadata?.plan === "full_access_monthly",
      )
      if (toCancel && toCancel.length > 0) {
        await Promise.all(
          toCancel.map((subscription) =>
            flowgladServer.cancelSubscription({
              id: subscription.id,
              cancellation: {
                timing: "immediately",
              },
            }),
          ),
        )
      }
      // update supabase metadata for user
      const supabase = await createClient()
      const { error: updateUserError } = await supabase.auth.updateUser({
        data: {
          is_agency: true,
        },
      })
      if (updateUserError) {
        console.error(
          "NOTICE ME !!!!!!!!!!!!!!!!!!!!!!!!! FAILED TO UPDATE USER METADATA",
          updateUserError,
        )
        redirect("/dashboard/settings/subscription")
      }
      await db
        .delete(agentsTable)
        .where(
          and(
            eq(agentsTable.userId, data.id),
            or(eq(agentsTable.type, "full_access"), eq(agentsTable.type, "engagement_only")),
          ),
        )
    } catch (error) {
      console.error("NOTICE ME !!!!!!!!!!!!!!!!!!!!!!!!! FAILED TO UPGRADE TO AGENCY", error)
      return (
        <div className="flex min-h-screen items-center justify-center">
          <div className="text-center">
            <h1 className="text-2xl font-bold">Failed to upgrade to agency</h1>
            <p className="text-muted-foreground mt-2">
              We were not able to upgrade your account to agency. Please try again later.
            </p>
          </div>
        </div>
      )
    }
    // cancel flowglad subscriptions

    // redirect to organization creation flow
    redirect("/dashboard/create-organization")
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold">Agency Upgrade in Progress</h1>
          <p className="text-muted-foreground mt-2">
            Your agency upgrade is in progress. Please wait while we set up your account...
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen items-center justify-center">
      <div className="text-center">
        <h1 className="text-2xl font-bold">Invalid Access</h1>
        <p className="text-muted-foreground mt-2">
          This page can only be accessed after a successful agency checkout.
        </p>
      </div>
    </div>
  )
}
