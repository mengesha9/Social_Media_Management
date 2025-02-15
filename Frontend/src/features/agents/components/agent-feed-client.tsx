"use client"

import AgentsFilter from "@/components/agents/sections/main/agents-filter"
import AllAgents from "@/components/agents/sections/main/all-agents"
import { AgentStatusProvider } from "@/context/agent-status-provider"
import { useSearch } from "@/hooks/use-search"
import { Agent } from "@/lib/types/dbFetches"

export default function AgentFeedClient({ agents }: { agents: Agent[] }) {
  const { handleSearch, filteredAgents } = useSearch({
    agents,
  })
  return (
    <>
      <AgentStatusProvider agentIds={agents.map((agent) => agent.id)}>
        <AgentsFilter onChange={handleSearch} />
        <AllAgents agents={agents} filteredAgents={filteredAgents} />
      </AgentStatusProvider>
    </>
  )
}
