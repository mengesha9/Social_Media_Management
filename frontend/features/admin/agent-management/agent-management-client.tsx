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
import React, { useEffect, useState } from "react"

interface AgentManagementClientProps {
  data: (InferSelectModel<typeof elizaAgentTable> & {
    user: InferSelectModel<typeof usersTable>
  })[]
}

export default function AgentManagementClient({
  data,
}: AgentManagementClientProps) {
  const [runningAgents, setRunningAgents] = useState<string[]>([])
  const [loadingAgentStates, setLoadingAgentStates] = useState(false)
  const [loadingAgentChanges, setLoadingAgentChanges] = useState<string[]>([])

  const getAgentStates = async () => {
    setLoadingAgentStates(true)
    try {
      const res = await fetchWithAuthClient(AGENT_ADMIN_STATUS_URL)
      if (!res.ok) {
        throw new Error(await res.text())
      }
      const agentStates = await res.json()
      setRunningAgents(agentStates)
    } catch (error) {
      console.error(error)
      toast({
        title: "Failed to get agent states",
        description: "Failed to get agent states",
        variant: "destructive",
      })
    } finally {
      setLoadingAgentStates(false)
    }
  }

  const handleStartAgent = async (agentId: string) => {
    setLoadingAgentChanges([...loadingAgentChanges, agentId])
    try {
      const res = await fetchWithAuthClient(AGENT_ADMIN_START_URL(agentId), {
        method: "POST",
      })
      if (res.ok) {
        setRunningAgents([...runningAgents, agentId])
      } else {
        throw new Error(await res.text())
      }
    } catch (error) {
      console.error(error)
      toast({
        title: "Failed to start agent",
        description: "Failed to start agent",
        variant: "destructive",
      })
    } finally {
      setLoadingAgentChanges(loadingAgentChanges.filter((id) => id !== agentId))
    }
  }

  const handleStopAgent = async (agentId: string) => {
    setLoadingAgentChanges([...loadingAgentChanges, agentId])
    try {
      const res = await fetchWithAuthClient(AGENT_ADMIN_STOP_URL(agentId), {
        method: "POST",
      })
      if (res.ok) {
        setRunningAgents(runningAgents.filter((id) => id !== agentId))
      } else {
        throw new Error(await res.text())
      }
    } catch (error) {
      console.error(error)
      toast({
        title: "Failed to stop agent",
        description: "Failed to stop agent",
        variant: "destructive",
      })
    } finally {
      setLoadingAgentChanges(loadingAgentChanges.filter((id) => id !== agentId))
    }
  }

  useEffect(() => {
    getAgentStates()
  }, [])

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <Button loading={loadingAgentStates} onClick={getAgentStates}>
          Refresh
        </Button>
      </div>
      <table>
        <thead>
          <tr>
            <th>User's name</th>
            <th>User's email</th>
            <th>Agent's name</th>
            <th>Action</th>
          </tr>
        </thead>
        <tbody>
          {data.map((agent) => (
            <tr key={agent.id}>
              <td>{agent.user.fullName}</td>
              <td>{agent.user.email}</td>
              <td>{agent.name}</td>
              <td className="flex items-center justify-end gap-2">
                {runningAgents.includes(agent.id) ? (
                  <Button
                    onClick={() => handleStopAgent(agent.id)}
                    loading={loadingAgentChanges.includes(agent.id)}
                  >
                    Stop
                  </Button>
                ) : (
                  <Button
                    onClick={() => handleStartAgent(agent.id)}
                    loading={loadingAgentChanges.includes(agent.id)}
                  >
                    Start
                  </Button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
