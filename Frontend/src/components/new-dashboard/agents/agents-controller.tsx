"use client"

import { mediaSlugs } from "@/new-src/constants/agents/types"
import { SearchIcon } from "lucide-react"
import { useState } from "react"
import AgentCard, {
  AgentCardFooter,
  AgentCardHeader,
} from "../cards/agent-card"
import { LayoutContentCard } from "../layouts/layout-content"

export type MockAgent = {
  id: string
  name: string
  platform: mediaSlugs
  status: "running" | "stopped"
}

// TODO: Remove mock agents
const mockAgents: MockAgent[] = [
  {
    id: "1",
    name: "Agent 1",
    platform: "x",
    status: "running",
  },
  {
    id: "2",
    name: "Agent 2",
    platform: "x",
    status: "stopped",
  },
]

export default function AgentsController({
  title,
  agents = mockAgents,
  background = "dark",
  filter = false,
  filterPlaceholder = "Search",
}: {
  title?: string
  agents?: MockAgent[]
  background?: "default" | "dark" | "transparent"
  filter?: boolean
  filterPlaceholder?: string
}) {
  const [search, setSearch] = useState("")

  const filteredAgents = agents.filter((agent) =>
    agent.name.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <AgentsControllerBackground background={background}>
      <div className="flex flex-row items-center justify-between">
        <h2 className="text-lg font-medium">{title}</h2>
        {filter && (
          <div className="flex flex-row items-center gap-2 h-9 w-64 rounded-md border border-input bg-transparent px-3 py-1 text-base shadow-sm transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 md:text-sm">
            <input
              placeholder={filterPlaceholder}
              className="w-full outline-none flex-1"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <SearchIcon className="w-4 h-4 text-gray-500 stroke-[1.7]" />
          </div>
        )}
      </div>
      <div className="grid grid-cols-2 gap-4">
        {filteredAgents.map((agent) => (
          <AgentCard key={agent.id} platform={agent.platform}>
            <AgentCardHeader
              name={agent.name}
              platform={agent.platform}
              status={agent.status}
            />
            <AgentCardFooter />
          </AgentCard>
        ))}
      </div>
    </AgentsControllerBackground>
  )
}

function AgentsControllerBackground({
  children,
  background,
}: {
  children: React.ReactNode
  background: "default" | "dark" | "transparent"
}) {
  if (background === "transparent") {
    return <>{children}</>
  }

  return (
    <LayoutContentCard variant={background} className="flex flex-col gap-4">
      {children}
    </LayoutContentCard>
  )
}
