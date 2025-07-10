"use client"
import StandardInput from "@/components/custom/standard-input"
import { UserInfo } from "@/types/user"
import { MagnifyingGlassIcon } from "@heroicons/react/24/outline"
import fuzzysort from "fuzzysort"
import { InfoIcon } from "lucide-react"
import React, { useEffect, useState } from "react"
import AgentCard from "../agent/agent-card/agent-card"
// import {
//   Select,
//   SelectContent,
//   SelectItem,
//   SelectTrigger,
//   SelectValue,
// } from "@/components/ui/select"

export default function AgentListClient({ user }: { user: UserInfo }) {
  const [filteredAgents, setFilteredAgents] = useState(user.agents)
  const [searchTerm, setSearchTerm] = useState("")
  // const [sortBy, setSortBy] = useState("createdAt_asc")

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

  useEffect(() => {
    console.log("filteredAgents", filteredAgents)
  }, [filteredAgents])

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
            <AgentCard key={agent.id} agent={agent} user={user} />
          ))
        )}
      </div>
    </div>
  )
}
