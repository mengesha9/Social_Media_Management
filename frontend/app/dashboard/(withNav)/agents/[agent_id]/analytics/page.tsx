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
      withAgencyRole: true,
    }),
    getAgentInfo(agentId, {
      withSettings: true,
      withCredentials: true,
      withLogs: true,
      withCharacter: true,
      withImages: true,
      withDocuments: true,
      withVideos: true,
      withBucket: true,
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
    const isAgencyMember = !!user.data.agencyId && !!agentData.data.agencyBucketId

    if (isAgencyMember) {
      return (
        <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 p-8 text-center">
          <h2 className="text-2xl font-semibold">Agent Setup Required</h2>
          <p className="text-muted-foreground max-w-md">
            This agent needs to be set up before you can view analytics. Please complete the
            onboarding process to configure your agent.
          </p>
          <Link
            href={`/build-agent/${agentId}/setup`}
            className="bg-primary text-primary-foreground hover:bg-primary/90 mt-4 rounded-md px-6 py-2 font-medium transition-colors"
          >
            Complete Setup
          </Link>
        </div>
      )
    } else {
      return (
        <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 p-8 text-center">
          <h2 className="text-2xl font-semibold">Agent Setup In Progress</h2>
          <p className="text-muted-foreground max-w-md">
            This agent is being set up by the agency. Analytics will be available once the setup is
            complete.
          </p>
          <Link
            href="/dashboard/agents"
            className="bg-primary text-primary-foreground hover:bg-primary/90 mt-4 rounded-md px-6 py-2 font-medium transition-colors"
          >
            Back to Dashboard
          </Link>
        </div>
      )
    }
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
            withVideos: true
            withBucket: true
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
          <AnalyticsTabSelector />
        </div>
      </AnalyticsProvider>
    </OAuthMigrationProvider>
  )
}
