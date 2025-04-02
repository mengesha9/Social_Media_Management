"use client"

import AgentsFilter from "@/components/agents/sections/main/agents-filter"
import AllAgents from "@/components/agents/sections/main/all-agents"
import { Button } from "@/components/ui/button"
import { useAgentStatus } from "@/context/agent-status-provider"
import { useSearch } from "@/hooks/use-search"
import { Agent } from "@/lib/types/dbFetches"
import { useRouter } from "next/navigation"

export default function AgentFeedClient({ agents }: { agents: Agent[] }) {
  const { handleSearch, filteredAgents } = useSearch({
    agents,
  })

  return (
    <>
      <AgentsFilter onChange={handleSearch} />
      <AllAgents agents={agents} filteredAgents={filteredAgents} />
    </>
  )
}

export const AgentPageHeader = () => {
  const { agentStatus, user } = useAgentStatus()
  const router = useRouter()

  const handleUpgrade = () => {
    router.push(`/dashboard/settings?activePage=subscription`)
  }
  return (
    <div className="flex flex-row items-center px-4 gap-4">
      <h1 className="text-2xl font-medium">AI Agents</h1>
      <span className="text-sm text-gray-500 px-2 py-1 rounded-md bg-gray-100">
        {user.agents.filter((agent) => agentStatus[agent.id]).length}/
        {user.agentLimit} agents running
      </span>
      <span className="text-sm text-gray-500 px-2 py-1 rounded-md bg-gray-100">
        12/{user.plan === "monthly" ? "∞" : "40"} hours used
      </span>
      {user.plan === "monthly" ? (
        <span className="text-sm text-gray-500 px-2 py-1 rounded-md bg-gray-100">
          Monthly plan
        </span>
      ) : (
        <Button variant="outline" size="sm" onClick={handleUpgrade}>
          Upgrade for higher limits
        </Button>
      )}
    </div>
  )
}
