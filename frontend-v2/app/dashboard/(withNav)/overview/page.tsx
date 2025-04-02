import PageHeader from "@/components/interface/page-header"
import EmailVerifyAlert from "@/features/accounts/email-verify-alert/email-verify-alert"
import RightSideMenu from "@/features/navigation/right-side-menu/right-side-menu"
import OverviewAgentList from "@/features/overview/overview-agent-list"
import OverviewDataView from "@/features/overview/overview-data-view"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import React from "react"

export default async function page() {
  const { data, error } = await getUserInfo()
  if (error || !data) {
    return <></>
  }

  const { fullName } = data

  return (
    <div className="flex flex-col">
      <PageHeader>Welcome, {fullName.split(" ")[0]}</PageHeader>
      <div className="flex gap-3">
        <div className="flex flex-grow flex-col gap-3">
          <EmailVerifyAlert />
          <OverviewDataView user={data} />
          <OverviewAgentList user={data} />
        </div>
        <RightSideMenu />
      </div>
    </div>
  )
}
