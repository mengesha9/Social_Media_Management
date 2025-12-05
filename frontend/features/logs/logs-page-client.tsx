"use client"
import StandardInput from "@/components/custom/standard-input"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { UserInfo } from "@/types/user"
import { MagnifyingGlassIcon } from "@heroicons/react/24/outline"
import { AlertCircle, AlertTriangle, Check, ChevronDown, Info, LogsIcon } from "lucide-react"
import { useState } from "react"
import LogsContent from "./logs-content"

interface LogsPageClientProps {
  user: UserInfo<{ withAgents: true }>
}

type LogLevel = "error" | "warn" | "info" | "other"

export default function LogsPageClient({ user }: LogsPageClientProps) {
  const agents = user.agents || []

  // Filter out draft agents
  const activeAgents = agents.filter((agent) => !agent.isDraft)

  // State for selected agents (array of agent IDs) - start with all agents selected
  const [selectedAgentIds, setSelectedAgentIds] = useState<string[]>(
    activeAgents.map((agent) => agent.id),
  )

  // State for log level filter
  const [selectedLevels, setSelectedLevels] = useState<LogLevel[]>([
    "error",
    "warn",
    "info",
    "other",
  ])

  // State for search
  const [searchQuery, setSearchQuery] = useState("")

  const handleAgentToggle = (agentId: string) => {
    setSelectedAgentIds((prev) => {
      if (prev.includes(agentId)) {
        // Allow deselecting even if it's the only one
        return prev.filter((id) => id !== agentId)
      } else {
        return [...prev, agentId]
      }
    })
  }

  const handleLevelToggle = (level: LogLevel) => {
    setSelectedLevels((prev) => {
      if (prev.includes(level)) {
        return prev.filter((l) => l !== level)
      } else {
        return [...prev, level]
      }
    })
  }

  const handleSelectAllAgents = () => {
    setSelectedAgentIds(activeAgents.map((agent) => agent.id))
  }

  const handleSelectAllLevels = () => {
    setSelectedLevels(["error", "warn", "info", "other"])
  }

  const getAgentFilterLabel = () => {
    if (selectedAgentIds.length === 0) return "No agents selected"
    if (selectedAgentIds.length === activeAgents.length) return "All agents"
    if (selectedAgentIds.length === 1) {
      const agent = activeAgents.find((a) => a.id === selectedAgentIds[0])
      return agent?.name || "1 agent"
    }
    return `${selectedAgentIds.length} agents`
  }

  const getLevelFilterLabel = () => {
    if (selectedLevels.length === 0) return "No levels"
    if (selectedLevels.length === 4) return "All levels"
    if (selectedLevels.length === 1) {
      return selectedLevels[0].charAt(0).toUpperCase() + selectedLevels[0].slice(1)
    }
    return `${selectedLevels.length} levels`
  }

  const getLevelIcon = (level: LogLevel) => {
    switch (level) {
      case "error":
        return <AlertTriangle className="h-4 w-4 text-red-500" />
      case "warn":
        return <AlertCircle className="h-4 w-4 text-yellow-500" />
      case "info":
        return <Info className="h-4 w-4 text-blue-500" />
      default:
        return <LogsIcon className="h-4 w-4 text-gray-500" />
    }
  }

  if (activeAgents.length === 0) {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-semibold">Agent Logs</h2>
          <p className="text-muted-foreground mt-1 text-sm">
            Monitor and debug your agents' activities
          </p>
        </div>
        <div className="bg-background-elevated flex h-[60vh] flex-col items-center justify-center rounded-lg border">
          <LogsIcon className="text-muted-foreground mb-4 h-12 w-12" />
          <h3 className="mb-2 text-xl font-semibold">No Active Agents</h3>
          <p className="text-muted-foreground">
            Complete setting up your agents to view their logs.
          </p>
        </div>
      </div>
    )
  }

  const selectedAgents = activeAgents.filter((agent) => selectedAgentIds.includes(agent.id))

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold">Agent Logs</h2>
        <p className="text-muted-foreground mt-1 text-sm">
          Monitor and debug your agents' activities
        </p>
      </div>

      {/* Filters and Search */}
      <div className="flex flex-col gap-4">
        {/* Search - Full width on mobile */}
        <StandardInput
          placeholder="Search logs"
          className="w-full"
          leftIconElement={MagnifyingGlassIcon}
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />

        {/* Filters - Stack on mobile, row on desktop */}
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="flex flex-1 flex-col gap-3 sm:flex-row">
            {/* Agent Filter */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="w-full justify-between sm:w-[250px]">
                  <span className="truncate">{getAgentFilterLabel()}</span>
                  <ChevronDown className="h-4 w-4 shrink-0 opacity-50" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-[250px]">
                <DropdownMenuItem onClick={handleSelectAllAgents}>
                  <Check
                    className={`mr-2 h-4 w-4 ${selectedAgentIds.length === activeAgents.length ? "opacity-100" : "opacity-0"}`}
                  />
                  All agents
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                {activeAgents.map((agent) => (
                  <DropdownMenuItem key={agent.id} onClick={() => handleAgentToggle(agent.id)}>
                    <Check
                      className={`mr-2 h-4 w-4 ${selectedAgentIds.includes(agent.id) ? "opacity-100" : "opacity-0"}`}
                    />
                    <span className="truncate">{agent.name}</span>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>

            {/* Log Level Filter */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="w-full justify-between sm:w-[150px]">
                  <span className="truncate">{getLevelFilterLabel()}</span>
                  <ChevronDown className="h-4 w-4 shrink-0 opacity-50" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-[150px]">
                <DropdownMenuItem onClick={handleSelectAllLevels}>
                  <Check
                    className={`mr-2 h-4 w-4 ${selectedLevels.length === 4 ? "opacity-100" : "opacity-0"}`}
                  />
                  All levels
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => handleLevelToggle("error")}>
                  <Check
                    className={`mr-2 h-4 w-4 ${selectedLevels.includes("error") ? "opacity-100" : "opacity-0"}`}
                  />
                  {getLevelIcon("error")}
                  <span className="ml-2">Error</span>
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleLevelToggle("warn")}>
                  <Check
                    className={`mr-2 h-4 w-4 ${selectedLevels.includes("warn") ? "opacity-100" : "opacity-0"}`}
                  />
                  {getLevelIcon("warn")}
                  <span className="ml-2">Warning</span>
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleLevelToggle("info")}>
                  <Check
                    className={`mr-2 h-4 w-4 ${selectedLevels.includes("info") ? "opacity-100" : "opacity-0"}`}
                  />
                  {getLevelIcon("info")}
                  <span className="ml-2">Info</span>
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleLevelToggle("other")}>
                  <Check
                    className={`mr-2 h-4 w-4 ${selectedLevels.includes("other") ? "opacity-100" : "opacity-0"}`}
                  />
                  {getLevelIcon("other")}
                  <span className="ml-2">Other</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          {/* Status text - Hidden on mobile */}
          <span className="text-muted-foreground hidden items-center text-sm whitespace-nowrap sm:flex">
            {selectedAgentIds.length === 1
              ? "Viewing logs from 1 agent"
              : `Viewing logs from ${selectedAgentIds.length} agents`}
          </span>
        </div>
      </div>

      {/* Logs Content */}
      {selectedAgents.length > 0 ? (
        <div className="space-y-4">
          {selectedAgents.map((agent) => (
            <LogsContent
              key={agent.id}
              agentId={agent.id}
              agentName={agent.name}
              userId={user.id}
              showAgentHeader={selectedAgents.length > 1}
              searchQuery={searchQuery}
              selectedLevels={selectedLevels}
            />
          ))}
        </div>
      ) : (
        <div className="bg-background-elevated flex h-[400px] flex-col items-center justify-center rounded-lg border">
          <LogsIcon className="text-muted-foreground mb-4 h-12 w-12" />
          <h3 className="mb-2 text-lg font-semibold">No Agents Selected</h3>
          <p className="text-muted-foreground max-w-md text-center">
            Select one or more agents from the dropdown above to view their logs.
          </p>
        </div>
      )}
    </div>
  )
}
