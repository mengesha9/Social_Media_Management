import PageHeader from "@/components/interface/page-header"
import EmailVerifyAlert from "@/features/accounts/email-verify-alert/email-verify-alert"
import SettingsPage from "@/features/settings/settings-page"
import React from "react"

export default async function page({
  searchParams,
}: {
  searchParams: Promise<{ tab: string }>
}) {
  return (
    <div className="flex flex-col">
      <PageHeader>Settings</PageHeader>
      <div className="flex gap-3">
        <div className="flex flex-grow flex-col gap-3">
          <EmailVerifyAlert />
          <SettingsPage searchParams={searchParams} />
        </div>
      </div>
    </div>
  )
}
