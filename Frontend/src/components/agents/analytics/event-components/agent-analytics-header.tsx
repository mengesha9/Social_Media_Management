"use client"
import StatusBadge from "@/components/interface/badge/status-badge"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { useAgentAnalytics } from "@/hooks/use-agent-analytics"

const AgentAnalyticsHeader = () => {
  const { agentData, agentStatus, handleToggleAgentStatus } =
    useAgentAnalytics()

  return (
    <div className="flex justify-between items-center mb-8">
      <div className="flex items-center gap-2">
        <h1 className="text-2xl font-semibold">{agentData.name}</h1>
        {/* <StatusBadge status={agentData.status.active ? "running" : "stopped"} /> */}
        {agentStatus === "loading" ? (
          <Skeleton className="w-20 h-6 rounded-full" />
        ) : agentStatus === null ? (
          <StatusBadge status="error" />
        ) : agentStatus ? (
          <StatusBadge status="running" />
        ) : (
          <StatusBadge status="stopped" />
        )}
      </div>
      <div className="flex items-center gap-2">
        {agentStatus === true && (
          <Button variant="outline" onClick={handleToggleAgentStatus}>
            Stop agent
          </Button>
        )}
        {agentStatus === false && (
          <Button variant="outline" onClick={handleToggleAgentStatus}>
            Start agent
          </Button>
        )}
        {agentStatus === "loading" && (
          <Button variant="outline" loading={true}>
            Start agent
          </Button>
        )}
        <Button variant="outline">Modify agent</Button>
      </div>
    </div>
  )
}

export default AgentAnalyticsHeader
