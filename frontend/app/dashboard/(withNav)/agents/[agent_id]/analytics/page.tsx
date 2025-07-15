import HoverArrow from "@/components/custom/hover-arrow"
import AnalyticsProvider from "@/features/NEW_analytics/analytics-provider"
import AnalyticsTabSelector from "@/features/NEW_analytics/body/analytics-tab-selector"
import AnalyticsHeader from "@/features/NEW_analytics/header/analytics-header"
import { getAgentInfo } from "@/fetches/agent/getAgentInfo"
import getCharacterHistory from "@/fetches/user/getCharacterHistory"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import Link from "next/link"
import React from "react"

export default async function page({ params }: { params: Promise<{ agent_id: string }> }) {
  const agentId = (await params).agent_id
  const [user, agentData, characters] = await Promise.all([
    getUserInfo({ withPreferences: true, withCredentials: true }),
    getAgentInfo(agentId, { withSettings: true, withCredentials: true, withLogs: true }),
    getCharacterHistory(agentId),
  ])
  if (user.error || !user.data) {
    return <div>Error: {user.error}</div>
  }
  if (agentData.error || !agentData.data) {
    return <div>Error: {agentData.error}</div>
  }

  return (
    <AnalyticsProvider
      userInfo={user.data}
      agentInfo={agentData.data}
      initialCharacters={characters.data ?? []}
    >
      <div className="flex flex-col gap-6 pt-4">
        <Link
          className="text-muted-foreground hover:text-foreground group -mt-1 -ml-2 flex w-fit items-center gap-2 px-2 py-1 text-sm font-medium transition-colors duration-100 max-md:hidden"
          href="/dashboard/agents"
        >
          <HoverArrow className="rotate-180" />
          Back
        </Link>
        <AnalyticsHeader />
        <AnalyticsTabSelector />
      </div>
    </AnalyticsProvider>
  )
}
