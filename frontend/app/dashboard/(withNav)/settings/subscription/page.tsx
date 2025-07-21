import EmailVerifyAlert from "@/features/accounts/email-verify-alert/email-verify-alert"
import SubscriptionView from "./subscription-view"
import { toast } from "@/utils/toast"
import { getUserInfo } from "@/fetches/user/getUserInfo"

export default async function SubscriptionPage() {
  const { data, error } = await getUserInfo()

  if (error || !data) {
    return toast({
      title: "Error",
      description: "User profile not found. Please contact support.",
    })
  }

  return (
    <div className="flex flex-grow flex-col gap-3">
      <EmailVerifyAlert />
      <SubscriptionView user={data} />
    </div>
  )
}
