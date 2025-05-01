import AuthPageWrapper from "@/features/accounts/auth-page-wrapper";
import ForgotPasswordPage from "@/features/accounts/forgot-password-page";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; email?: string }>
}) {
  const params = await searchParams
  const token = params.token

  return (
    <AuthPageWrapper
      currentRoute={token ? "reset-password" : "forgot-password"}
    >
      <ForgotPasswordPage token={token} />
    </AuthPageWrapper>
  )
}
