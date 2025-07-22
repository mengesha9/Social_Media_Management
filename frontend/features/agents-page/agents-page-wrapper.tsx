"use client"
import { useState } from "react"
import { UserInfo } from "@/types/user"
import AgentsSearch from "./agents-search"
import AgentListClient from "./agent-list-client"

interface AgentsPageWrapperProps {
  user: UserInfo<{ withAgents: true; withCredentials: true }>
  searchComponent: React.ReactNode
}

export default function AgentsPageWrapper({ user, searchComponent }: AgentsPageWrapperProps) {
  const [searchTerm, setSearchTerm] = useState("")
  const [selectedStatuses, setSelectedStatuses] = useState<string[]>([])

  return (
    <>
      <div className="flex items-center justify-between gap-4">
        <AgentsSearch 
          searchValue={searchTerm} 
          onSearchChange={setSearchTerm}
          selectedStatuses={selectedStatuses}
          onStatusFilterChange={setSelectedStatuses}
        />
        {searchComponent}
      </div>
      <AgentListClient 
        user={user} 
        searchTerm={searchTerm}
        selectedStatuses={selectedStatuses}
      />
    </>
  )
}