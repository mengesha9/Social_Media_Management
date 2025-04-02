import PageHeader from "@/components/interface/page-header"
import EmailVerifyAlert from "@/features/accounts/email-verify-alert/email-verify-alert"
import RightSideMenu from "@/features/navigation/right-side-menu/right-side-menu"
import React from "react"

export default function page() {
  return (
    <div className="flex flex-col">
      <PageHeader>Agents</PageHeader>
      <div className="flex gap-3">
        <div className="flex flex-grow flex-col gap-3">
          <EmailVerifyAlert />
        </div>
        <RightSideMenu />
      </div>
    </div>
  )
}
