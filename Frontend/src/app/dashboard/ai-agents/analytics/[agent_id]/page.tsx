import AgentTimelineLoadingSkeleton from "@/components/agents/analytics/agent-timeline-skeleton"
import AgentAnalytics from "@/features/agents/components/agent-analytics"
import { AgentAnalyticsProvider } from "@/hooks/use-agent-analytics"
import { getAgentActions } from "@/lib/database/agents/getAgentActions"
import { getAgentData } from "@/lib/database/agents/getAgentData"
import setUserViewedPage from "@/lib/database/user/setUserViewedPage"
import { AgentDataNoStatus } from "@/lib/types/agent"
import { Suspense } from "react"

interface Params {
  params: Promise<{ agent_id: string }>
}

export default async function page({ params }: Params) {
  return (
    <Suspense fallback={<AgentTimelineLoadingSkeleton />}>
      <AgentAnalyticsFetch params={params} />
    </Suspense>
  )
}

const AgentAnalyticsFetch = async ({ params }: Params) => {
  // await new Promise((resolve) => setTimeout(resolve, 1000))
  setUserViewedPage("hasMonitoredAgent")
  try {
    const id = (await params).agent_id

    // Try to fetch data, but handle errors gracefully
    let agentData, agentActions
    try {
      ;[agentData, agentActions] = await Promise.all([
        getAgentData(id),
        getAgentActions(id),
      ])
    } catch (error) {
      console.error("Error fetching agent data or actions:", error)
      // Create minimal placeholder data to allow the UI to render with the correct type
      agentData = {
        id,
        name: "Agent",
        createdAt: new Date(),
        userId: "placeholder-user-id",
        clients: ["twitter"],
        modelProvider: "anthropic",
        voiceModel: "default",
        characterId: "placeholder-character-id",
        updatedAt: new Date(),
      } as AgentDataNoStatus
      agentActions = []
    }

    // Even if we have data, wait a bit to avoid hammering the database
    await new Promise((resolve) => setTimeout(resolve, 1000))

    // Always render the component, even with placeholder data
    return (
      <AgentAnalyticsProvider
        initialAgentData={
          agentData || {
            id,
            name: "Agent",
            createdAt: new Date(),
            userId: "placeholder-user-id",
            clients: ["twitter"],
            modelProvider: "anthropic",
            voiceModel: "default",
            characterId: "placeholder-character-id",
            updatedAt: new Date(),
          }
        }
        initialAgentActions={agentActions || []}
        id={id}
      >
        <AgentAnalytics id={id} />
      </AgentAnalyticsProvider>
    )
  } catch (error) {
    console.error("Error in AgentAnalyticsFetch:", error)
    // Fallback to a simple error message if everything fails
    return (
      <div className="p-8 text-center">
        Unable to load agent analytics. Please try again later.
      </div>
    )
  }
}
