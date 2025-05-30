/**
 * Pending Access Page Route
 *
 * This file defines the Next.js page component for the pending access route.
 * It serves as an intermediate page for users whose account access is pending approval
 * or verification, providing information about their current status.
 *
 * The page is structured as a server component that renders the pending access content within
 * an authentication wrapper, providing consistent styling and layout for auth-related pages.
 *
 * Route: /accounts/pending-access
 *
 * @author Squib Labs
 * @since 1.0.0
 */

import AuthPageWrapper from "@/features/accounts/auth-page-wrapper"
import PendingAccess from "@/features/accounts/pending-access"
import { createClient } from "@/lib/supabase/server"
import { checkBilling } from "@/mutations/user/checkBilling"
import { redirect } from "next/navigation"

/**
 * Pending Access Page Component
 *
 * Next.js page component that renders the pending access interface.
 * This component combines the PendingAccess feature component with the AuthPageWrapper
 * to provide users with information about their pending account status and next steps.
 */
export default async function AccountsPendingAccessPage({
  searchParams,
}: {
  searchParams: Promise<{ checkout?: string }>
}) {
  const supabase = await createClient()
  const params = await searchParams

  // Check billing if checkout was successful
  if (params?.checkout === "success") {
    const billingResult = await checkBilling()

    if (billingResult.success) {
      // Redirect to the same page without the checkout parameter
      // This ensures a fresh page load with updated user data
      redirect("/accounts/pending-access")
    }
  }

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser()

  if (error) {
    console.error("Error fetching user:", error)
    return null
  }

  const pendingAccess = (user?.user_metadata.pending_access as number) || 0

  return (
    <AuthPageWrapper currentRoute={"pending-access"}>
      <PendingAccess initialPendingAccess={pendingAccess} />
    </AuthPageWrapper>
  )
}
