"use client"
import { Button } from "@/components/ui/button"
import {
  AGENT_ADMIN_START_URL,
  AGENT_ADMIN_STATUS_URL,
  AGENT_ADMIN_STOP_URL,
} from "@/constants/api"
import { fetchWithAuthClient } from "@/lib/fetches/fetchWithAuthClient"
import { toast } from "@/utils/toast"
import { InferSelectModel, usersTable, elizaAgentTable } from "@squib/db"
import React, { useState } from "react"

interface AgentManagementClientProps {
  data: (InferSelectModel<typeof elizaAgentTable> & {
    user: InferSelectModel<typeof usersTable>
  })[]
}

export default function AgentManagementClient({
  data,
}: AgentManagementClientProps) {
  const [runningAgents, setRunningAgents] = useState<string[]>([])

  const getAgentStates = async () => {
    const res = await fetchWithAuthClient(AGENT_ADMIN_STATUS_URL)
    if (!res.ok) {
      toast({
        title: "Failed to get agent states",
        description: "Failed to get agent states",
        variant: "destructive",
      })
      return
    }
    const agentStates = await res.json()
    console.log(agentStates)
    setRunningAgents(agentStates)
  }

  const handleStartAgent = async (agentId: string) => {
    const res = await fetchWithAuthClient(AGENT_ADMIN_START_URL(agentId), {
      method: "POST",
    })
    if (res.ok) {
      toast({
        title: "Agent started",
        description: "Refresh status to see changes",
      })
    } else {
      toast({
        title: "Failed to start agent",
        description: "Failed to start agent",
        variant: "destructive",
      })
    }
  }

  const handleStopAgent = async (agentId: string) => {
    const res = await fetchWithAuthClient(AGENT_ADMIN_STOP_URL(agentId), {
      method: "POST",
    })
    if (res.ok) {
      toast({
        title: "Agent stopped",
        description: "Refresh status to see changes",
      })
    } else {
      toast({
        title: "Failed to stop agent",
        description: "Failed to stop agent",
        variant: "destructive",
      })
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <Button onClick={getAgentStates}>Refresh</Button>
      </div>
      {data.map((agent, index) => (
        <div key={agent.id} className="grid grid-cols-4 gap-2">
          <div className="col-span-1">{agent.user.fullName}</div>
          <div className="col-span-1">{agent.user.email}</div>
          <div className="col-span-1">{agent.name}</div>
          <div className="flex items-center justify-end gap-2">
            {runningAgents.includes(agent.id) ? (
              <Button
                onClick={() => handleStopAgent(agent.id)}
                variant="destructive"
              >
                Stop agent
              </Button>
            ) : (
              <Button onClick={() => handleStartAgent(agent.id)}>
                Start agent
              </Button>
            )}
          </div>
        </div>
      ))}
    </div>
  )
}
