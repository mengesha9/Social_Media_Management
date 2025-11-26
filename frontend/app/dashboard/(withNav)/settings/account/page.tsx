import AccountSettingsWrapper from "@/features/settings/account/account-settings-wrapper"
import { AccountSettingsSkeleton } from "@/features/settings/account/account-settings-skeleton"
import React, { Suspense } from "react"

export const dynamic = "force-dynamic"

export default function page() {
  return (
    <div className="flex flex-grow flex-col gap-3">
      <Suspense fallback={<AccountSettingsSkeleton />}>
        <AccountSettingsWrapper />
      </Suspense>
    </div>
  )
}
