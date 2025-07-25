"use client"
import { useState, useEffect } from "react"
import { UserInfo } from "@/types/user"
import AgentCard from "../agent/agent-card/agent-card"
import AgentStatusFilter from "../agents-page/agent-status-filter"
import { buttonVariants } from "@/components/ui/button"
import Link from "next/link"
import { useAgentStatus } from "@/context/agent-status/agent-status-provider"
import AgentCardSkeleton from "../agent/agent-card/agent-card-skeleton"

interface OverviewAgentListClientProps {
  user: UserInfo<{ withAgents: true; withCredentials: true }>
}

export default function OverviewAgentListClient({ user }: OverviewAgentListClientProps) {
  const { agentStatus } = useAgentStatus()
  const [selectedStatuses, setSelectedStatuses] = useState<string[]>([])
  const [filteredAgents, setFilteredAgents] = useState(user.agents)

  useEffect(() => {
    let agents = [...user.agents]
    
    // Apply status filter
    if (selectedStatuses.length > 0) {
      agents = agents.filter((agent) => {
        return selectedStatuses.some(status => {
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
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
        <h2 className="text-base sm:text-lg font-medium">Your Agents</h2>
        <div className="flex items-center gap-2">
          <AgentStatusFilter 
            selectedStatuses={selectedStatuses}
            onStatusChange={setSelectedStatuses}
          />
        </div>
      </div>
      {filteredAgents.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-6 sm:py-8 text-center">
          <p className="text-muted-foreground text-xs sm:text-sm px-4">
            No agents match the selected filters.
          </p>
          <button
            onClick={() => setSelectedStatuses([])}
            className="text-primary hover:underline text-xs sm:text-sm mt-2"
          >
            Clear filters
          </button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:gap-4 lg:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-3">
            {!agentStatus ? (
              // Show skeletons while loading
              filteredAgents.slice(0, 6).map((agent) => (
                <AgentCardSkeleton key={agent.id} />
              ))
            ) : (
              // Show actual agent cards when loaded
              filteredAgents.slice(0, 6).map((agent) => (
                <AgentCard key={agent.id} agent={agent} user={user} />
              ))
            )}
          </div>
          <div className="flex flex-col items-center gap-2 mt-4">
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

                <p className="text-muted-foreground text-xs text-center">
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