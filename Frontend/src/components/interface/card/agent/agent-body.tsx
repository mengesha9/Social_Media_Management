"use client"
import React from "react"

import { Agent } from "@/lib/types/dbFetches"

import SectionLayout from "@/components/layout/section-layout"
import { Skeleton } from "@/components/ui/skeleton"
import StatusBadge from "@/components/interface/badge/status-badge"
import { useAgentStatus } from "@/context/agent-status-provider"

const AgentBody = ({ agent }: { agent: Agent | undefined }) => {
  const { agentStatus, isLoading } = useAgentStatus()

  if (!agent) {
    return null
  }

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
        {isLoading === agent?.id || isLoading === "all" ? (
          <Skeleton className="h-[26px] w-20 rounded-full" />
        ) : (
          <StatusBadge
            status={
              agentStatus[agent?.id] === null
                ? "error"
                : agentStatus[agent?.id]
                  ? "running"
                  : "stopped"
            }
          />
        )}
      </div>
      <p className="text-base text-gray-700 font-light line-clamp-2">
        {(agent as { description?: string }).description || "Agent Description"}
      </p>
    </SectionLayout>
  )
}

export default AgentBody
