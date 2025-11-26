import type { Metadata } from "next"
import AuthPageWrapper from "@/features/accounts/auth-page-wrapper"
import ForgotPasswordPage from "@/features/accounts/forgot-password-page"

export const dynamic = "force-dynamic"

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

export default async function Page() {
  return (
    <AuthPageWrapper currentRoute={"forgot-password"}>
      <ForgotPasswordPage />
    </AuthPageWrapper>
  )
}
