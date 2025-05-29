import EmailVerifyAlert from "@/features/accounts/email-verify-alert/email-verify-alert"
import { getUserInfo } from "@/fetches/user/getUserInfo"

export default async function page() {
  const { data, error } = await getUserInfo()
  if (error || !data) {
    return <div>Error: {error || "Unknown error"}</div>
  }

  return (
    <div className="flex flex-grow flex-col gap-3">
      <EmailVerifyAlert />
      <div className="flex flex-col">
        <h2 className="text-2xl font-medium">Subscription</h2>
        <p className="text-muted-foreground text-sm">
          Manage your subscription plan, billing details, and agent allocation
        </p>
      </div>
    </div>
  )
}
