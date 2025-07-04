"use client"

import HoverArrow from "@/components/custom/hover-arrow"
import { useAgentAnalytics } from "../analytics-provider"
import TwitterIcon from "@/components/interface/brand-icons/twitter-icon"
import { useAgentStatus } from "@/context/agent-status/agent-status-provider"
import { useMemo } from "react"
import StatusBadge from "@/features/agent/agent-card/status-badge"
import { Button } from "@/components/ui/button"
import { PauseIcon, PlayIcon } from "lucide-react"

export default function AnalyticsHeader() {
  const { agentData } = useAgentAnalytics()
  const {
    agentStatus,
    isLoading,
    handleStartAgent,
    handleStopAgent,
    agentChanging,
  } = useAgentStatus()

  const isAgentLoading = useMemo(
    () => isLoading || agentChanging.includes(agentData.id),
    [isLoading, agentData.id]
  )
  const isAgentRunning = useMemo(
    () => agentStatus.includes(agentData.id),
    [agentStatus, agentData.id]
  )

  return (
    <div className="flex justify-between">
      <div className="flex flex-col gap-2">
        <span className="flex items-center gap-2">
          <div className="bg-muted rounded-md border p-1.5">
            {agentData.plugins.includes("@elizaos/plugin-twitter") && (
              <TwitterIcon className="text-muted-foreground h-5 w-5" />
            )}
          </div>
          <h1 className="font-display text-4xl font-medium">
            {agentData.name}
          </h1>
        </span>
        <span className="flex items-center gap-2">
          {isAgentLoading ? (
            <StatusBadge status={"loading"} />
          ) : isAgentRunning ? (
            <StatusBadge status={"running"} />
          ) : (
            <StatusBadge status={"stopped"} />
          )}
          {agentData.settings.TWITTER_USERNAME && (
            <a
              href={`https://x.com/${agentData.settings.TWITTER_USERNAME}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-muted-foreground hover:text-foreground group flex cursor-pointer items-center gap-2 px-2 py-1 text-sm transition-colors duration-100"
            >
              View on X <HoverArrow />
            </a>
          )}
        </span>
      </div>
      <div className="flex items-center gap-2">
        {isAgentLoading ? (
          <Button loading={true}>
            <PlayIcon />
            Start Persona
          </Button>
        ) : isAgentRunning ? (
          <Button onClick={() => handleStopAgent(agentData.id)}>
            <PauseIcon />
            Stop Persona
          </Button>
        ) : (
          <Button onClick={() => handleStartAgent(agentData.id)}>
            <PlayIcon />
            Start Persona
          </Button>
        )}
      </div>
    </div>
  )
}
