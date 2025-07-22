import EmailAlert from "@/features/accounts/email-verify-alert/email-alert"
import OverviewAgentList from "@/features/overview/overview-agent-list"
import OverviewDataView from "@/features/overview/overview-data-view"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { UserInfo } from "@/types/user"
import React, { Suspense } from "react"
import OverviewPageSkeleton from "@/features/overview/overview-skeleton"
import PageHeader from "@/components/interface/page-header"

// Main overview content component
async function OverviewContent() {
  const { data, error } = await getUserInfo({ withAgents: true, withCredentials: true })
  
  if (error || !data) {
    return (
      <div className="flex flex-col">
        <PageHeader>Welcome</PageHeader>
        <p className="text-muted-foreground text-sm -mt-3 mb-4">Monitor your agents and track their performance</p>
        <div className="flex gap-3">
          <div className="flex flex-grow flex-col gap-3">
            <div className="bg-card rounded-lg border p-4">
              <p className="text-muted-foreground">Unable to load data. Please reload the page or contact support if the problem persists.</p>
            </div>
          </div>
        </div>
      </div>
    )
  }
  
  return (
    <div className="flex flex-col">
      <PageHeader>Welcome, {data.fullName.split(" ")[0]}</PageHeader>
      <p className="text-muted-foreground text-sm -mt-3 mb-4">Monitor your agents and track their performance</p>
      
      <div className="flex gap-3">
        <div className="flex flex-grow flex-col gap-3">
          {!data.emailVerified && <EmailAlert user={data} />}
          <OverviewDataView user={data as UserInfo<{ withAgents: true; withCredentials: true }>} />
          <OverviewAgentList user={data as UserInfo<{ withAgents: true; withCredentials: true }>} />
        </div>
      </div>
    </div>
  )
}

export default function page() {
  return (
    <Suspense fallback={<OverviewPageSkeleton />}>
      <OverviewContent />
    </Suspense>
  )
}
