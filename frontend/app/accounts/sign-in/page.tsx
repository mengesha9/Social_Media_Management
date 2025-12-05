import AuthPageWrapper from "@/features/accounts/auth-page-wrapper"
import SignInPage from "@/features/accounts/sign-in-page"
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

export default function AccountsSignInPage() {
  return (
    <AuthPageWrapper currentRoute="sign-in">
      <Suspense fallback={<div>Loading...</div>}>
        <SignInPage />
      </Suspense>
    </AuthPageWrapper>
  )
}
