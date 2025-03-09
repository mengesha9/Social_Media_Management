import AgentCard from "@/components/interface/card/agent/agent-card"
import CardBackground from "@/components/interface/card/card-background"
import EmptyAgents from "@/components/interface/empty/empty-agents"
import GridLayout from "@/components/layout/grid/grid-layout"
import SectionLayout from "@/components/layout/section-layout"
import React from "react"
import { Agent } from "@/lib/types/dbFetches"
import { useAgentStatus } from "@/context/agent-status-provider"

const AllAgents = ({
  agents,
  filteredAgents,
  plan,
}: {
  agents: Agent[]
  filteredAgents: Agent[] | undefined
  plan: string
}) => {
  const { agentStatus, handleStatusChange, isLoading } = useAgentStatus()

  if (!filteredAgents || !agents) {
    return (
      <SectionLayout flexDirection="column" gap="sm">
        <CardBackground className="h-[400px] flex items-center justify-center">
          <EmptyAgents paddingTop="none" />
        </CardBackground>
      </SectionLayout>
    )
  }

  if (filteredAgents && filteredAgents.length === 0) {
    return (
      <SectionLayout flexDirection="column" gap="sm">
        <CardBackground className="h-[400px] flex items-center justify-center">
          <EmptyAgents
            paddingTop="none"
            message="No agents match your search criteria. Please try adjusting your filters."
          />
        </CardBackground>
      </SectionLayout>
    )
  }

  const canRunAnyAgent =
    filteredAgents.filter((agent) => agentStatus[agent.id]).length === 0
  const runningAgent = filteredAgents.find((agent) => agentStatus[agent.id])

  return (
    <SectionLayout>
      <GridLayout columns={3} gap="md">
        {filteredAgents?.map((agent, index) => (
          <AgentCard
            agent={agent}
            key={agent.id || index}
            canRunAnyAgent={canRunAnyAgent}
            runningAgent={runningAgent}
          />
        ))}
      </GridLayout>
    </SectionLayout>
  )
}

export default AllAgents
