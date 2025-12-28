"use client"
import { buttonVariants } from "@/components/ui/button"
import { useAgentStatus } from "@/context/agent-status/agent-status-provider"
import { UserInfo } from "@/types/user"
import Link from "next/link"
import { useEffect, useState } from "react"
import AgentCard from "../agent/agent-card/agent-card"
import AgentCardSkeleton from "../agent/agent-card/agent-card-skeleton"
import AgentStatusFilter from "../agents-page/agent-status-filter"

interface OverviewAgentListClientProps {
  user: UserInfo<{ withAgents: true; withCredentials: true }>
  title?: string
}

export default function OverviewAgentListClient({
  user,
  title = "Your Agents",
}: OverviewAgentListClientProps) {
  const { agentStatus } = useAgentStatus()
  const [selectedStatuses, setSelectedStatuses] = useState<string[]>([])
  const [filteredAgents, setFilteredAgents] = useState(user.agents)

  useEffect(() => {
    let agents = [...user.agents]

    // Apply status filter
    if (selectedStatuses.length > 0) {
      agents = agents.filter((agent) => {
        return selectedStatuses.some((status) => {
          switch (status) {
            case "running":
              return agent.status === "running" && !agent.isDraft
            case "stopped":
              return agent.status === "stopped" && !agent.isDraft
            case "completed":
              return !agent.isDraft
            case "draft":
              return agent.isDraft
            default:
              return false
          }
        })
      })
    }

    // Sort: running → stopped → draft
    const sortedAgents = agents.sort((a, b) => {
      // If one is draft and the other isn't, draft goes last
      if (a.isDraft !== b.isDraft) {
        return a.isDraft ? 1 : -1
      }

      // If both are not drafts, sort by status (running first, then stopped)
      if (!a.isDraft && !b.isDraft) {
        if (a.status === "running" && b.status !== "running") return -1
        if (a.status !== "running" && b.status === "running") return 1
      }

      // Otherwise maintain original order
      return 0
    })

    setFilteredAgents(sortedAgents)
  }, [user.agents, selectedStatuses])

  return (
    <>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-base font-medium sm:text-lg">{title}</h2>
        <AgentStatusFilter
          selectedStatuses={selectedStatuses}
          onStatusChange={setSelectedStatuses}
        />
      </div>
      {filteredAgents.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-6 text-center sm:py-8">
          <p className="text-muted-foreground px-4 text-xs sm:text-sm">
            No agents match the selected filters.
          </p>
          <button
            onClick={() => setSelectedStatuses([])}
            className="text-primary mt-2 text-xs hover:underline sm:text-sm"
          >
            Clear filters
          </button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:gap-4 lg:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-3">
            {!agentStatus
              ? // Show skeletons while loading
                filteredAgents.slice(0, 6).map((agent) => <AgentCardSkeleton key={agent.id} />)
              : // Show actual agent cards when loaded
                filteredAgents
                  .slice(0, 6)
                  .map((agent) => <AgentCard key={agent.id} agent={agent} user={user} />)}
          </div>
          <div className="mt-4 flex flex-col items-center gap-2">
            {filteredAgents.length > 6 && (
              <>
                <Link
                  href="/dashboard/agents"
                  className={buttonVariants({
                    variant: "outline",
                    size: "lg",
                  })}
                >
                  View all agents
                </Link>

                <p className="text-muted-foreground text-center text-xs">
                  Showing 6 of {filteredAgents.length} agents.
                </p>
              </>
            )}
          </div>
        </>
      )}
    </>
  )
}
