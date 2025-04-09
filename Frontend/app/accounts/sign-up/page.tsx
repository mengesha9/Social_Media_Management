import AuthPageWrapper from "@/features/accounts/auth-page-wrapper"
import SignUpPage from "@/features/accounts/sign-up-page"

export default function page() {
  return (
    <AuthPageWrapper currentRoute="sign-up">
      <SignUpPage />
    </AuthPageWrapper>
  )
}
