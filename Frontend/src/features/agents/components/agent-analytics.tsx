"use client"
import AgentActivity from "@/components/agents/analytics/agent-activity"
import AnalyticsCard from "@/components/analytics/AnalyticsCard"
import StatusBadge from "@/components/interface/badge/status-badge"
import PageLayout from "@/components/layout/page-layout"
import SectionLayout from "@/components/layout/section-layout"
import { Button } from "@/components/ui/button"
import { useAgentAnalytics } from "@/hooks/use-agent-analytics"
import { ArrowLeftIcon } from "@heroicons/react/24/outline"
import Link from "next/link"
import React, { useState } from "react"

const AgentAnalytics = () => {
  return (
    <PageLayout gap="md" paddingTop="lg" paddingBottom="sm">
      <SectionLayout flexDirection="column">
        <Link
          className="flex items-center gap-2 text-sm text-gray-500 hover:text-gray-700"
          href="/dashboard/ai-agents"
        >
          <ArrowLeftIcon className="w-4 h-4" />
          Back
        </Link>
<AgentRunning />
        <div className="grid grid-cols-3 gap-4">
          <AnalyticsCard title="Total replies" />
          <AnalyticsCard title="Total posts" />
          <AnalyticsCard title="Engagement rate" />
        </div>
      </SectionLayout>
      {/* <AgentTrafficChart /> */}
      <AgentActivity />
    </PageLayout>
  )
}

export default AgentAnalytics

const AgentRunning = () => {
  const { data, startAgent, stopAgent } = useAgentAnalytics() as any
  const [isLoading, setIsLoading] = useState(false)

  const handleStartAgent = async () => {
    setIsLoading(true)
    await startAgent()
    setIsLoading(false)
  }

  const handleStopAgent = async () => {
    setIsLoading(true)
    await stopAgent()
    setIsLoading(false)
  }

  if(!data) return <AgentRunningSkeleton />


  return (
    <div className="flex justify-between items-center mb-8">
    <div className="flex items-center gap-2">
    <h1 className="text-2xl font-semibold">{data.Character.ProfileData.Data.name}</h1>
      <StatusBadge status={data.Status.Active ? "running" : "stopped"} />
    </div>
    <div className="flex items-center gap-2">


      {data.Status.Active ? (
        <Button variant="destructive" onClick={handleStopAgent} loading={isLoading}>Stop</Button>
      ) : (
        <Button onClick={handleStartAgent}  loading={isLoading}>Start</Button>
      )}
      <Button variant="outline">Modify agent</Button>

    </div>

  </div>
  )

}

const AgentRunningSkeleton = () => {
  return <div className="flex items-center justify-between mb-8">
    <div className="flex items-center gap-2">
    <div className="w-48 h-8 bg-gray-200 rounded-full" />
    <div className="w-16 h-5 bg-gray-200 rounded-full" />

    </div>
    <div className="flex items-center gap-2">
      <div className="h-9 rounded-md w-24 bg-gray-200" />
      <div className="h-9 rounded-md w-32 bg-gray-200" />
    </div>
  </div>
}

