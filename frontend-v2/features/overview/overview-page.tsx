import PageHeader from "@/components/interface/page-header"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import React, { Suspense } from "react"
import OverviewDataView, {
  OverviewDataViewSkeleton,
} from "./overview-data-view"
import EmailVerifyAlert from "../accounts/email-verify-alert/email-verify-alert"
import OverviewAgentList, {
  OverviewAgentListSkeleton,
} from "./overview-agent-list"
import RightSideMenu from "../navigation/right-side-menu/right-side-menu"
import { Skeleton } from "@/components/ui/skeleton"
import BuildAgentDropdown from "../navigation/right-side-menu/build-agent-dropdown"

export default function OverviewPage() {
  return (
    <Suspense fallback={<OverviewPageSkeleton />}>
      <OverviewPageInner />
    </Suspense>
  )
}

async function OverviewPageInner() {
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

const OverviewPageSkeleton = () => {
  return (
    <div className="flex flex-col">
      <PageHeader>
        Welcome <Skeleton className="h-7 w-32" />
      </PageHeader>
      <div className="flex gap-3">
        <div className="flex flex-grow flex-col gap-3">
          <OverviewDataViewSkeleton />
          <OverviewAgentListSkeleton />
        </div>
        <div className="sticky top-2 flex h-[calc(100vh_-_16px)] w-56 flex-shrink-0 flex-col gap-3 xl:w-75">
          <BuildAgentDropdown />
        </div>
      </div>
    </div>
  )
}
