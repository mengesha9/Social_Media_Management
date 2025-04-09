import AuthPageWrapper from "@/features/accounts/auth-page-wrapper"
import SignInPage from "@/features/accounts/sign-in-page"

export default function page() {
  return (
    <AuthPageWrapper currentRoute="sign-in">
      <SignInPage />
    </AuthPageWrapper>
  )
}
