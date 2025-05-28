import AuthPageWrapper from "@/features/accounts/auth-page-wrapper"
import UpdatePassword from "@/features/accounts/update-password"

export default function UpdatePasswordPage() {
  return (
    <AuthPageWrapper currentRoute={"update-password"}>
      <UpdatePassword />
    </AuthPageWrapper>
  )
}
