import AgentAnalytics from "@/features/agents/components/agent-analytics"
import { AgentAnalyticsProvider } from "@/hooks/use-agent-analytics"

interface Params {
  params: Promise<{ agent_id: string }>
}

export default async function page({ params }: Params) {
  const id = (await params).agent_id
  return (
    <AgentAnalyticsProvider id={id}>
      <AgentAnalytics />
    </AgentAnalyticsProvider>
  )
}
