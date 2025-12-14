import ReferralsPageClient from "@/features/referrals/referrals-page-client"
import { Suspense } from "react"

export const dynamic = "force-dynamic"

export default function ReferralsPage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <ReferralsPageClient />
    </Suspense>
  )
}
