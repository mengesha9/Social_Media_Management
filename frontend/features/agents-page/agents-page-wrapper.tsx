"use client"
import { UserInfo } from "@/types/user"
import { useState } from "react"
import AgentListClient from "./agent-list-client"
import AgentsSearch from "./agents-search"

interface AgentsPageWrapperProps {
  user: UserInfo<{ withAgents: true; withCredentials: true }>
  searchComponent: React.ReactNode
}

export default function AgentsPageWrapper({ user, searchComponent }: AgentsPageWrapperProps) {
  const [searchTerm, setSearchTerm] = useState("")
  const [selectedStatuses, setSelectedStatuses] = useState<string[]>([])

  return (
    <>
      <div className="space-y-4">
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
            <AgentsSearch
              searchValue={searchTerm}
              onSearchChange={setSearchTerm}
              selectedStatuses={selectedStatuses}
              onStatusFilterChange={setSelectedStatuses}
            />
          </div>
          <div className="flex-shrink-0">{searchComponent}</div>
        </div>
      </div>
      <AgentListClient user={user} searchTerm={searchTerm} selectedStatuses={selectedStatuses} />
    </>
  )
}
