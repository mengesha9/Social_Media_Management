"use client"
import StandardInput from "@/components/custom/standard-input"
import { UserInfo } from "@/types/user"
import React, { useState } from "react"
import { MagnifyingGlassIcon } from "@heroicons/react/24/outline"
import AgentCard from "../agent/agent-card/agent-card"
import fuzzysort from "fuzzysort"
import { InfoIcon } from "lucide-react"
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

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <label className="flex flex-col">
          <span className="text-muted-foreground text-xs">Search by name</span>
          <StandardInput
            placeholder="Search agents"
            className="w-64"
            leftIconElement={MagnifyingGlassIcon}
            value={searchTerm}
            onChange={filterAgents}
          />
        </label>
        <div className="flex flex-col">
          {/* <span className="text-muted-foreground text-xs">Sort by</span>
          <Select onValueChange={setSortBy} value={sortBy}>
            <SelectTrigger className="w-fit">
              <SelectValue placeholder="Sort by" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="createdAt_asc">Created at (asc)</SelectItem>
              <SelectItem value="createdAt_desc">Created at (desc)</SelectItem>
              <SelectItem value="updatedAt_asc">Updated at (asc)</SelectItem>
              <SelectItem value="updatedAt_desc">Updated at (desc)</SelectItem>
            </SelectContent>
          </Select> */}
        </div>

        {/* more will be here, but for now just a plain text search and sort */}
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-3">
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
