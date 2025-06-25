import EmailVerifyAlert from "@/features/accounts/email-verify-alert/email-verify-alert"
import AccountSettings from "@/features/settings/account/account-settings"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import React from "react"

export default async function page() {
  const { data, error } = await getUserInfo()
  if (error || !data) {
    return <div>Error: {error || "Unknown error"}</div>
  }
  return (
    <div className="flex flex-grow flex-col gap-3">
      <EmailVerifyAlert />
      <AccountSettings user={data} />
    </div>
  )
}
