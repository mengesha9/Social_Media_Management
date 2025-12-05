import AuthPageWrapper from "@/features/accounts/auth-page-wrapper"
import SignUpPage from "@/features/accounts/sign-up-page"
import type { Metadata } from "next"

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
      <SignUpPage />
    </AuthPageWrapper>
  )
}
