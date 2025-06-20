import AuthPageWrapper from "@/features/accounts/auth-page-wrapper"
import SignUpPage from "@/features/accounts/sign-up-page"

export default function AccountsSignUpPage() {
  return (
    <AuthPageWrapper currentRoute="sign-up">
      <SignUpPage />
    </AuthPageWrapper>
  )
}
