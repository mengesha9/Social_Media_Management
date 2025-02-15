"use client"
import React from "react"

import { Agent } from "@/lib/types/dbFetches"

import SectionLayout from "@/components/layout/section-layout"
import { Skeleton } from "@/components/ui/skeleton"
import StatusBadge from "@/components/interface/badge/status-badge"
import { useAgentStatus } from "@/context/agent-status-provider"

// Map of platform names to their display names
const platformNames: Record<string, string> = {
  twitter: "X",
  x: "X",
  linkedin: "LinkedIn",
  facebook: "Facebook",
  discord: "Discord",
  telegram: "Telegram",
  instagram: "Instagram",
  slack: "Slack",
}

const AgentBody = ({ agent }: { agent: Agent | undefined }) => {
  const { agentStatus, isLoading } = useAgentStatus()

  if (!agent) {
    return null
  }
  // Get the first platform from the agent's platforms list
  const platform = agent.clients[0] || "x"
  const platformName = platformNames[platform] || "AI"

  return (
    <SectionLayout
      flexDirection="column"
      horizontalPadding="none"
      className="gap-2"
      paddingBottom="xs"
    >
      <div className="flex items-center gap-3">
        <span className="text-lg font-semibold text-gray-900">
          {agent?.name || "Agent Name"}
        </span>
        {isLoading === agent.id || isLoading === "all" ? (
          <Skeleton className="h-[26px] w-20 rounded-full" />
        ) : (
          <StatusBadge
            status={
              agentStatus[agent.id] === null
                ? "error"
                : agentStatus[agent.id]
                  ? "running"
                  : "stopped"
            }
          />
        )}
      </div>
      <p className="text-base text-gray-700 font-light line-clamp-2">
        {agent.description || "Agent Description"}
      </p>
    </SectionLayout>
  )
}

export default AgentBody
