import PageHeader from "@/components/interface/page-header"
import EmailVerifyAlert from "@/features/accounts/email-verify-alert/email-verify-alert"
import RightSideMenu from "@/features/navigation/right-side-menu/right-side-menu"
import OverviewAgentList from "@/features/overview/overview-agent-list"
import OverviewDataView from "@/features/overview/overview-data-view"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { UserInfo } from "@/types/user"
import React from "react"

export default async function page() {
  const { data, error } = await getUserInfo({ withAgents: true, withCredentials: true })
  if (error || !data) {
    return <></>
  }

  return (
    <div className="flex flex-col">
      <PageHeader>Welcome, {data.fullName.split(" ")[0]}</PageHeader>
      <div className="flex gap-3">
        <div className="flex flex-grow flex-col gap-3">
          <EmailVerifyAlert />
          <OverviewDataView user={data} />
          <OverviewAgentList user={data as UserInfo<{ withAgents: true; withCredentials: true }>} />
        </div>
        <RightSideMenu />
      </div>
    </div>
  )
}
