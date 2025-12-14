import AdminReferralsPanel from "@/features/admin/referrals/admin-referrals-panel"
import checkIsAdmin from "@/fetches/checkIsAdmin"
import { redirect } from "next/navigation"
import { Suspense } from "react"

export const dynamic = "force-dynamic"

export default async function AdminReferralsPage() {
  try {
    const isAdmin = await checkIsAdmin()

    if (!isAdmin) {
      redirect("/dashboard")
    }

    return (
      <div className="container mx-auto max-w-7xl px-4 py-8">
        <Suspense fallback={<div>Loading...</div>}>
          <AdminReferralsPanel />
        </Suspense>
      </div>
    )
  } catch (error) {
    // If there's an error, redirect to dashboard instead of crashing
    console.error("Error in AdminReferralsPage:", error)
    redirect("/dashboard")
  }
}
