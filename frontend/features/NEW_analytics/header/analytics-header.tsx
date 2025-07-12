"use client"

import HoverArrow from "@/components/custom/hover-arrow"
import { useAgentAnalytics } from "../analytics-provider"
import TwitterIcon from "@/components/interface/brand-icons/twitter-icon"
import { useAgentStatus } from "@/context/agent-status/agent-status-provider"
import StatusBadge from "@/features/agent/agent-card/status-badge"
import LinkedInIcon from "@/components/interface/brand-icons/linkedin-icon"
import { TwitterCredentials } from "@squib/db"
import StartStopButton from "@/features/agent/start-stop-button"

export default function AnalyticsHeader() {
  const { agentData } = useAgentAnalytics()
  const { agentStatus } = useAgentStatus()

  const status =
    agentStatus?.find((agentStatus) => agentStatus.id === agentData.id)?.status || "starting"

  return (
    <div className="flex justify-between">
      <div className="flex flex-col gap-2">
        <span className="flex items-center gap-2">
          <div className="bg-muted rounded-md border p-1.5">
            {agentData.client === "twitter" && (
              <TwitterIcon className="text-muted-foreground h-5 w-5" />
            )}
            {agentData.client === "linkedin" && (
              <LinkedInIcon className="text-muted-foreground h-5 w-5" />
            )}
          </div>
          <h1 className="font-display text-4xl font-medium">{agentData.name}</h1>
        </span>
        <span className="flex items-center gap-2">
          <StatusBadge status={status} />
          {agentData.client === "twitter" && (
            <a
              href={`https://x.com/${(agentData.credentials?.data as TwitterCredentials).username}`}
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
        <StartStopButton agentId={agentData.id} />
      </div>
    </div>
  )
}
