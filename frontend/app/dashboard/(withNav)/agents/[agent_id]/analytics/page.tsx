import HoverArrow from "@/components/custom/hover-arrow"
import { OAuthMigrationProvider } from "@/components/oauth-migration-provider"
import AnalyticsProvider from "@/features/NEW_analytics/analytics-provider"
import AnalyticsTabSelector from "@/features/NEW_analytics/body/analytics-tab-selector"
import AnalyticsHeader from "@/features/NEW_analytics/header/analytics-header"
import { getAgentInfo } from "@/fetches/agent/getAgentInfo"
import getAnalyticsChartData from "@/fetches/agent/getAnalyticsChartData"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { AgentInfo } from "@/types/agent"
import { InferSelectModel, charactersTable } from "@squib/db"
import Link from "next/link"

export default async function page({ params }: { params: Promise<{ agent_id: string }> }) {
  const agentId = (await params).agent_id
  const [user, agentData, chartData] = await Promise.all([
    getUserInfo({
      withPreferences: true,
      withCredentials: true,
      withCharacters: true,
      withAgents: true,
      withMetadata: true,
    }),
    getAgentInfo(agentId, {
      withSettings: true,
      withCredentials: true,
      withLogs: true,
      withCharacter: true,
      withImages: true,
      withDocuments: true,
    }),
    getAnalyticsChartData(agentId),
  ])
  if (user.error || !user.data) {
    return <div>Error: {user.error}</div>
  }
  if (agentData.error || !agentData.data) {
    return <div>Error: {agentData.error}</div>
  }
  if (!agentData.data.characterId) {
    return (
      <div>Opps! No character found. If you believe this is an error, please contact support.</div>
    )
  }

  const characters = user.data.characters.filter(
    (char: InferSelectModel<typeof charactersTable>) => char.agentId === agentId,
  )

  return (
    <OAuthMigrationProvider
      agents={user.data.agents as AgentInfo<{ withCredentials: true }>[] | undefined}
    >
      <AnalyticsProvider
        userInfo={user.data}
        agentInfo={
          agentData.data as AgentInfo<{
            withSettings: true
            withCredentials: true
            withLogs: true
            withCharacter: true
            withImages: true
            withDocuments: true
          }>
        }
        initialCharacters={characters}
        chartData={chartData.data}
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
          <div className="flex items-center justify-end">
            <Link
              href={`/dashboard/agents/${agentId}/settings/growth`}
              className="hover:bg-accent rounded-md border px-3 py-1 text-sm transition-colors"
            >
              Follower farming
            </Link>
          </div>
          <AnalyticsTabSelector />
        </div>
      </AnalyticsProvider>
    </OAuthMigrationProvider>
  )
}
