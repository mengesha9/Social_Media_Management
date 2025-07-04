"use client"
import { Button } from "@/components/ui/button"
import React from "react"
import FreeUserDialog from "../accounts/marketing/free-user-dialog"
import { PlayIcon, StopIcon } from "@heroicons/react/24/outline"
import MaxAgentsDialog from "../accounts/marketing/max-agents-dialog"
import { useAgentStatus } from "@/context/agent-status/agent-status-provider"
import { UserInfo } from "@/types/user"
import { AgentInfo } from "@/types/agent"

export default function StartStopDialog({
  user,
  agent,
  size = "default",
}: {
  user: UserInfo | Omit<UserInfo, "agents">
  agent: AgentInfo
  size?: "default" | "icon"
}) {
  const {
    agentStatus,
    isLoading,
    handleStartAgent,
    handleStopAgent,
    agentChanging,
  } = useAgentStatus()

  const statusLoading = isLoading || agentChanging.includes(agent.id)
  const isRunning = !!agentStatus.find((status) => status === agent.id)
  const isUnderAgentLimit = agentStatus.length < user.agentLimit

  if (user.plan === "free") {
    return (
      <FreeUserDialog
        title="Free users cannot start agents"
        message="To start your agent, you have to upgrade from the free plan."
      >
        <Button size={size} loading={statusLoading}>
          {size !== "icon" && "Start agent "}
          <PlayIcon className="h-4 w-4" />
        </Button>
      </FreeUserDialog>
    )
  } else {
    if (!isUnderAgentLimit) {
      return (
        <>
          {isRunning ? (
            <Button
              loading={statusLoading}
              size={size}
              onClick={() => handleStopAgent(agent.id)}
            >
              {size !== "icon" && "Stop agent "}
              <StopIcon className="h-4 w-4" />
            </Button>
          ) : (
            <MaxAgentsDialog plan={user.plan}>
              <Button size={size} loading={statusLoading}>
                {size !== "icon" && "Start agent "}
                <PlayIcon className="h-4 w-4" />
              </Button>
            </MaxAgentsDialog>
          )}
        </>
      )
    } else {
      return (
        <>
          {isRunning ? (
            <Button
              size={size}
              loading={statusLoading}
              onClick={() => handleStopAgent(agent.id)}
            >
              {size !== "icon" && "Stop agent "}
              <StopIcon className="h-4 w-4" />
            </Button>
          ) : (
            <Button
              size={size}
              loading={statusLoading}
              onClick={() => handleStartAgent(agent.id)}
            >
              {size !== "icon" && "Start agent "}
              <PlayIcon className="h-4 w-4" />
            </Button>
          )}
        </>
      )
    }
  }
}
