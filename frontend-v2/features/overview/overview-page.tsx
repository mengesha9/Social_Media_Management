import PageHeader from "@/components/interface/page-header"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import React from "react"
import OverviewDataView from "./overview-data-view"
import EmailVerifyAlert from "../accounts/email-verify-alert/email-verify-alert"
import OverviewAgentList from "./overview-agent-list"
import RightSideMenu from "../navigation/right-side-menu/right-side-menu"

export default async function OverviewPage() {
  const { data, error } = await getUserInfo()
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
          <OverviewAgentList user={data} />
        </div>
        <RightSideMenu />
      </div>
    </div>
  )
}
