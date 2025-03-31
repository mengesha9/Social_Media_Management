"use client"
import StatusBadge from "@/components/interface/badge/status-badge"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { useAgentAnalytics } from "@/hooks/use-agent-analytics"

const AgentAnalyticsHeader = () => {
  const { agentData, agentStatus, handleStartAgent, handleStopAgent, user } =
    useAgentAnalytics()

  const currentHour = new Date().getHours()
  const isWithinHourlyWindow = currentHour >= 9 && currentHour < 17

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
        {user.plan === "free" ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <div>
                <Button variant="outline" disabled>
                  Start agent
                </Button>
              </div>
            </TooltipTrigger>
            <TooltipContent>Free users cannot start agents.</TooltipContent>
          </Tooltip>
        ) : (
          <>
            {user.plan === "hourly" && !isWithinHourlyWindow ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <div>
                    <Button variant="outline" disabled>
                      Start agent
                    </Button>
                  </div>
                </TooltipTrigger>
                <TooltipContent>
                  Basic plan users can only start agents between 9am and 5pm.
                </TooltipContent>
              </Tooltip>
            ) : (
              <>
                {agentStatus === true && (
                  <Button variant="outline" onClick={handleStopAgent}>
                    Stop agent
                  </Button>
                )}
                {(agentStatus === false || agentStatus === null) && (
                  <Button variant="outline" onClick={handleStartAgent}>
                    Start agent
                  </Button>
                )}
                {agentStatus === "loading" && (
                  <Button variant="outline" loading={true}>
                    Start agent
                  </Button>
                )}
              </>
            )}
          </>
        )}
        <Button variant="outline">Modify agent</Button>
      </div>
    </div>
  )
}

export default AgentAnalyticsHeader
