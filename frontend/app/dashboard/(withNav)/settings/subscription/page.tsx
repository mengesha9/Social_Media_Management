import EmailVerifyAlert from "@/features/accounts/email-verify-alert/email-verify-alert"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import NewNewSubView from "./new-new-sub-view"

export default async function SubscriptionPage() {
  const { data: user } = await getUserInfo({ withOrganization: true })

  return (
    <div className="flex flex-grow flex-col gap-3">
      <EmailVerifyAlert />
      <NewNewSubView hasAgency={!!user?.agencyId} />
      {/* {process.env.NEXT_PUBLIC_USE_FLOWGLAD === "true" ? (
        <SubscriptionViewNew user={data as unknown as UserInfo<{ withAgents: true }>} />
      ) : (
        <SubscriptionView user={data} />
      )} */}
    </div>
  )
}
