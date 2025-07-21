import EmailVerifyAlert from "@/features/accounts/email-verify-alert/email-verify-alert"
import AccountSettingsWrapper from "@/features/settings/account/account-settings-wrapper"
import { AccountSettingsSkeleton } from "@/features/settings/account/account-settings-skeleton"
import React, { Suspense } from "react"

export default function page() {
  return (
    <div className="flex flex-grow flex-col gap-3">
      <EmailVerifyAlert />
      <Suspense fallback={<AccountSettingsSkeleton />}>
        <AccountSettingsWrapper />
      </Suspense>
    </div>
  )
}
