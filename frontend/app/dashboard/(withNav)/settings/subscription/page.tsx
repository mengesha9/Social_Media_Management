import EmailVerifyAlert from "@/features/accounts/email-verify-alert/email-verify-alert"
import SubscriptionView from "./subscription-view"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import SubscriptionViewNew from "./subscription-view-new"
import { UserInfo } from "@/types/user"

export default async function SubscriptionPage() {
  const { data, error } = await getUserInfo({ withAgents: true })

  if (error || !data) {
    return (
      <div className="flex flex-grow flex-col items-center justify-center gap-3">
        <h2 className="text-xl font-semibold text-destructive">Error Loading Subscription</h2>
        <p className="text-muted-foreground">User profile not found. Please contact support.</p>
      </div>
    )
  }

  return (
    <div className="flex flex-grow flex-col gap-3">
      <EmailVerifyAlert />
      {process.env.NEXT_PUBLIC_USE_FLOWGLAD === "true" ? (
        <SubscriptionViewNew user={data as unknown as UserInfo<{ withAgents: true }>} />
      ) : (
        <SubscriptionView user={data} />
      )}
    </div>
  )
}
