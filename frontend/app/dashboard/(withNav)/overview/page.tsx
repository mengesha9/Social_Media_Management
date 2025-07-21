import EmailVerifyAlert from "@/features/accounts/email-verify-alert/email-verify-alert"
import OverviewAgentList from "@/features/overview/overview-agent-list"
import OverviewDataView from "@/features/overview/overview-data-view"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { UserInfo } from "@/types/user"
import React, { Suspense } from "react"
import { OverviewDataViewSkeleton } from "@/features/overview/overview-data-view"
import { OverviewAgentListSkeleton } from "@/features/overview/overview-agent-list"

// Header component that loads user data
async function OverviewHeader() {
  const { data, error } = await getUserInfo({ withAgents: true, withCredentials: true })
  if (error || !data) {
    return <h2 className="text-2xl font-semibold">Welcome</h2>
  }
  
  return (
    <div>
      <h2 className="text-2xl font-semibold">Welcome, {data.fullName.split(" ")[0]}</h2>
      <p className="text-muted-foreground text-sm mt-1">Monitor your agents and track their performance</p>
    </div>
  )
}

// Data components that load independently
async function OverviewDataSection() {
  const { data, error } = await getUserInfo({ withAgents: true, withCredentials: true })
  if (error || !data) return null
  return <OverviewDataView user={data} />
}

async function OverviewAgentSection() {
  const { data, error } = await getUserInfo({ withAgents: true, withCredentials: true })
  if (error || !data) return null
  return <OverviewAgentList user={data as UserInfo<{ withAgents: true; withCredentials: true }>} />
}

export default function page() {
  return (
    <div className="flex flex-col gap-3">
      <EmailVerifyAlert />
      <div className="space-y-6">
        {/* Header loads independently */}
        <Suspense fallback={
          <div>
            <h2 className="text-2xl font-semibold">Welcome</h2>
            <p className="text-muted-foreground text-sm mt-1">Monitor your agents and track their performance</p>
          </div>
        }>
          <OverviewHeader />
        </Suspense>
        
        {/* Data view streams independently */}
        <Suspense fallback={<OverviewDataViewSkeleton />}>
          <OverviewDataSection />
        </Suspense>
        
        {/* Agent list streams independently */}
        <Suspense fallback={<OverviewAgentListSkeleton />}>
          <OverviewAgentSection />
        </Suspense>
      </div>
    </div>
  )
}
