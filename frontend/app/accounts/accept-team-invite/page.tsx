import AcceptTeamInviteClient from "@/features/accounts/accept-team-invite-client"
import AuthPageWrapper from "@/features/accounts/auth-page-wrapper"
import type { Metadata } from "next"
import { Suspense } from "react"

export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false,
    googleBot: {
      index: false,
      follow: false,
    },
  },
}

export default function AcceptTeamInvitePage() {
  return (
    <AuthPageWrapper currentRoute="accept-team-invite">
      <Suspense fallback={<div className="text-center">Loading...</div>}>
        <AcceptTeamInviteClient />
      </Suspense>
    </AuthPageWrapper>
  )
}
