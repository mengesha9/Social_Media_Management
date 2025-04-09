import { getUserInfo } from "@/fetches/user/getUserInfo"
import { notFound } from "next/navigation"
import React, { Suspense } from "react"
import StandardInput from "@/components/custom/standard-input"
import NoAgentsView from "./no-agents-view"
import AgentListClient from "./agent-list-client"
import AgentCardSkeleton from "../agent/agent-card/agent-card-skeleton"

export default async function AgentsPage() {
  return (
    <Suspense fallback={<AgentsPageSkeleton />}>
      <AgentsPageInner />
    </Suspense>
  )
}

async function AgentsPageInner() {
  const { data, error } = await getUserInfo()
  if (!data || error) {
    notFound()
  }

  if (data.agents.length === 0) {
    return <NoAgentsView />
  }

  return <AgentListClient user={data} />
}

export function AgentsPageSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <label className="flex flex-col">
          <span className="text-muted-foreground text-xs">Search by name</span>
          <StandardInput
            placeholder="Search agents"
            className="w-64"
            disabled
          />
        </label>
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <AgentCardSkeleton key={index} />
        ))}
      </div>
    </div>
  )
}
