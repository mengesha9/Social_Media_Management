import AuthPageWrapper from "@/features/accounts/auth-page-wrapper"
import SignInPage from "@/features/accounts/sign-in-page"

export default function AccountsSignInPage() {
  return (
    <AuthPageWrapper currentRoute="sign-in">
      <SignInPage />
    </AuthPageWrapper>
  )
}
