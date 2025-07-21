"use client"
import { UserInfo } from "@/types/user"
import fuzzysort from "fuzzysort"
import { InfoIcon } from "lucide-react"
import React, { useState, useEffect } from "react"
import AgentCard from "../agent/agent-card/agent-card"
import { AgentInfo } from "@/types/agent"
import { useRouter, useSearchParams } from "next/navigation"
import { useAgentStatus } from "@/context/agent-status/agent-status-provider"
import { toast } from "@/utils/toast"

interface AgentListClientProps {
  user: UserInfo<{ withAgents: true; withCredentials: true }>
  searchTerm?: string
}

export default function AgentListClient({ user, searchTerm = "" }: AgentListClientProps) {
  const [filteredAgents, setFilteredAgents] = useState(user.agents)
  const router = useRouter()
  const searchParams = useSearchParams()
  const { handleStartAgent } = useAgentStatus()

  useEffect(() => {
    const trialSuccess = searchParams?.get("trial")
    if (trialSuccess === "success" && user.agents.length > 0) {
      const firstAgent = user.agents[0]

      handleStartAgent(firstAgent.id)

      toast({
        title: "Trial started successfully!",
        description: `Your agent "${firstAgent.name}" is now starting up.`,
        variant: "default",
      })

      const newUrl = new URL(window.location.href)
      newUrl.searchParams.delete("trial")
      router.replace(newUrl.pathname + (newUrl.search || ""))
    }
  }, [searchParams, user.agents, handleStartAgent, router])

  useEffect(() => {
    const trimmedSearchTerm = searchTerm.trim().toLowerCase()
    if (trimmedSearchTerm.length === 0) {
      setFilteredAgents(user.agents)
      return
    }
    const filtered = fuzzysort.go(trimmedSearchTerm, user.agents, {
      keys: ["name"],
    })
    setFilteredAgents(filtered.map((result) => result.obj))
  }, [searchTerm, user.agents])

  return (
    <div className="grid grid-cols-1 gap-2 md:gap-4 lg:grid-cols-2 2xl:grid-cols-3">
        {filteredAgents.length === 0 ? (
          <div className="3xl:col-span-3 col-span-2 mt-12 flex flex-col items-center justify-center gap-2">
            <InfoIcon className="text-muted-foreground h-12 w-12" />
            <p className="text-lg font-medium">No agents found</p>
            <p className="text-muted-foreground text-sm">
              Try searching with a different name or description.
            </p>
          </div>
        ) : (
          filteredAgents.map((agent) => (
            <AgentCard
              key={agent.id}
              agent={agent as AgentInfo<{ withCredentials: true; withIsDraft: true }>}
              user={user}
            />
          ))
        )}
    </div>
  )
}
