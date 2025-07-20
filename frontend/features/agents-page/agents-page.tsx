import { getUserInfo } from "@/fetches/user/getUserInfo"
import { notFound } from "next/navigation"
import React, { Suspense } from "react"
import StandardInput from "@/components/custom/standard-input"
import NoAgentsView from "./no-agents-view"
import AgentListClient from "./agent-list-client"
import AgentCardSkeleton from "../agent/agent-card/agent-card-skeleton"
import { UserInfo } from "@/types/user"
import { AgentLimitBanner } from "./agent-limit-banner"

export default async function AgentsPage() {
  return (
    <Suspense fallback={<AgentsPageSkeleton />}>
      <AgentsPageInner />
    </Suspense>
  )
}

async function AgentsPageInner() {
  const { data, error } = await getUserInfo({ withAgents: true, withCredentials: true })
  if (!data || error) {
    notFound()
  }

  if (data.agents.length === 0) {
    return (
      <>
        <AgentLimitBanner 
          currentCount={0} 
          limit={data.agentLimit} 
          plan={data.plan} 
        />
        <NoAgentsView />
      </>
    )
  }

  return (
    <>
      <AgentLimitBanner 
        currentCount={data.agents.length} 
        limit={data.agentLimit} 
        plan={data.plan} 
      />
      <AgentListClient user={data as UserInfo<{ withAgents: true; withCredentials: true }>} />
    </>
  )
}

export function AgentsPageSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <StandardInput placeholder="Search agents" className="w-full md:w-64" disabled />
      </div>
      <div className="grid grid-cols-1 gap-2 md:gap-4 lg:grid-cols-2 2xl:grid-cols-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <AgentCardSkeleton key={index} />
        ))}
      </div>
    </div>
  )
}
