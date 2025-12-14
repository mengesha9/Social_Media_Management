import AuthPageWrapper from "@/features/accounts/auth-page-wrapper"
import SignUpPage from "@/features/accounts/sign-up-page"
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

export default function AccountsSignUpPage() {
  return (
    <AuthPageWrapper currentRoute="sign-up">
      <Suspense fallback={<div>Loading...</div>}>
        <SignUpPage />
      </Suspense>
    </AuthPageWrapper>
  )
}
