"use client"
import StandardInput from "@/components/custom/standard-input"
import { MagnifyingGlassIcon } from "@heroicons/react/24/outline"
import AgentStatusFilter from "./agent-status-filter"

interface AgentsSearchProps {
  onSearchChange: (value: string) => void
  searchValue: string
  selectedStatuses: string[]
  onStatusFilterChange: (statuses: string[]) => void
}

export default function AgentsSearch({ 
  onSearchChange, 
  searchValue, 
  selectedStatuses, 
  onStatusFilterChange 
}: AgentsSearchProps) {
  return (
    <div className="flex items-center gap-2">
      <StandardInput
        placeholder="Search agents"
        className="w-full md:w-64"
        leftIconElement={MagnifyingGlassIcon}
        value={searchValue}
        onChange={(e) => onSearchChange(e.target.value)}
      />
      <AgentStatusFilter 
        selectedStatuses={selectedStatuses}
        onStatusChange={onStatusFilterChange}
      />
    </div>
  )
}