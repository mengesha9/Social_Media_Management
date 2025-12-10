import EmailVerifyAlert from "@/features/accounts/email-verify-alert/email-verify-alert"
import NewNewSubView from "./new-new-sub-view"

export default async function SubscriptionPage() {
  return (
    <div className="flex flex-grow flex-col gap-3">
      <EmailVerifyAlert />
      <NewNewSubView />
      {/* {process.env.NEXT_PUBLIC_USE_FLOWGLAD === "true" ? (
        <SubscriptionViewNew user={data as unknown as UserInfo<{ withAgents: true }>} />
      ) : (
        <SubscriptionView user={data} />
      )} */}
    </div>
  )
}
