import AuthPageWrapper from "@/features/accounts/auth-page-wrapper"
import ForgotPasswordPage from "@/features/accounts/forgot-password-page"

export default async function Page() {
  return (
    <AuthPageWrapper currentRoute={"forgot-password"}>
      <ForgotPasswordPage />
    </AuthPageWrapper>
  )
}
