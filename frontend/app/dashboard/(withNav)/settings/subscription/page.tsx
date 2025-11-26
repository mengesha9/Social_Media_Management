import EmailVerifyAlert from "@/features/accounts/email-verify-alert/email-verify-alert"
import SubscriptionView from "./subscription-view"
import { toast } from "@/utils/toast"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import SubscriptionViewNew from "./subscription-view-new"
import { UserInfo } from "@/types/user"

export default async function SubscriptionPage() {
  const { data, error } = await getUserInfo({ withAgents: true })

  if (error || !data) {
    return toast({
      title: "Error",
      description: "User profile not found. Please contact support.",
    })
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
