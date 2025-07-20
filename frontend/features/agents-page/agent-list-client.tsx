"use client"
import StandardInput from "@/components/custom/standard-input"
import { UserInfo } from "@/types/user"
import { MagnifyingGlassIcon } from "@heroicons/react/24/outline"
import fuzzysort from "fuzzysort"
import { InfoIcon } from "lucide-react"
import React, { useState, useEffect } from "react"
import AgentCard from "../agent/agent-card/agent-card"
import { AgentInfo } from "@/types/agent"
import { useRouter, useSearchParams } from "next/navigation"
import { useAgentStatus } from "@/context/agent-status/agent-status-provider"
import { toast } from "@/utils/toast"

export default function AgentListClient({ user }: { user: UserInfo<{ withAgents: true; withCredentials: true }> }) {
  const [filteredAgents, setFilteredAgents] = useState(user.agents)
  const [searchTerm, setSearchTerm] = useState("")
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

  const filterAgents = (event: React.ChangeEvent<HTMLInputElement>) => {
    const newSearchTerm = event.target.value.trim().toLowerCase()
    setSearchTerm(newSearchTerm)
    if (newSearchTerm.length === 0) {
      setFilteredAgents(user.agents)
      return
    }
    const filtered = fuzzysort.go(newSearchTerm, user.agents, {
      keys: ["name"],
    })
    setFilteredAgents(filtered.map((result) => result.obj))
  }

  const clearSearch = () => {
    setSearchTerm("")
    setFilteredAgents(user.agents)
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <StandardInput
          placeholder="Search agents"
          className="w-full md:w-64"
          leftIconElement={MagnifyingGlassIcon}
          value={searchTerm}
          onChange={filterAgents}
        />

        {/* more will be here, but for now just a plain text search and sort */}
      </div>
      <div className="grid grid-cols-1 gap-2 md:gap-4 lg:grid-cols-2 2xl:grid-cols-3">
        {filteredAgents.length === 0 ? (
          <div className="3xl:col-span-3 col-span-2 mt-12 flex flex-col items-center justify-center gap-2">
            <InfoIcon className="text-muted-foreground h-12 w-12" />
            <p className="text-lg font-medium">No agents found</p>
            <p className="text-muted-foreground text-sm">
              Try searching with a different name or description or{" "}
              <span
                onClick={clearSearch}
                className="text-primary cursor-pointer font-medium hover:underline"
              >
                clear search
              </span>
              .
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
    </div>
  )
}
