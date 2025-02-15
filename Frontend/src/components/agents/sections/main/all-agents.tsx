import AgentCard from "@/components/interface/card/agent/agent-card"
import CardBackground from "@/components/interface/card/card-background"
import EmptyAgents from "@/components/interface/empty/empty-agents"
import GridLayout from "@/components/layout/grid/grid-layout"
import SectionLayout from "@/components/layout/section-layout"
import React from "react"
import { Agent } from "@/lib/types/dbFetches"

const AllAgents = ({
  agents,
  filteredAgents,
}: {
  agents: Agent[]
  filteredAgents: Agent[] | undefined
}) => {
  let agentFeed

  if (
    agents &&
    agents.length > 0 &&
    filteredAgents &&
    filteredAgents.length > 0
  ) {
    agentFeed = filteredAgents.map((agent, index) => (
      <AgentCard agent={agent} key={index} />
    ))
  } else if (
    agents &&
    agents.length > 0 &&
    filteredAgents &&
    filteredAgents.length === 0
  ) {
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

  return (
    <SectionLayout>
      <GridLayout columns={3} gap="md">
        {filteredAgents?.map((agent, index) => (
          <AgentCard agent={agent} key={agent.id || index} />
        ))}
      </GridLayout>
    </SectionLayout>
  )
}

export default AllAgents
