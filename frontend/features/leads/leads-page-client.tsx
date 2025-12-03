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
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { UserInfo } from "@/types/user"
import { MagnifyingGlassIcon } from "@heroicons/react/24/outline"
import { Check, ChevronDown, Info, Users } from "lucide-react"
import { useState } from "react"
import LeadsContent from "./leads-content"

interface LeadsPageClientProps {
  user: UserInfo<{ withAgents: true; withCharacters: true }>
}

export default function LeadsPageClient({ user }: LeadsPageClientProps) {
  const agents = user.agents || []

  // Filter out draft agents
  const activeAgents = agents.filter((agent) => !agent.isDraft)

  // State for selected agents (array of agent IDs)
  const [selectedAgentIds, setSelectedAgentIds] = useState<string[]>(
    activeAgents.length > 0 ? [activeAgents[0].id] : [],
  )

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

  const handleSelectAll = () => {
    setSelectedAgentIds(activeAgents.map((agent) => agent.id))
  }

  const getFilterLabel = () => {
    if (selectedAgentIds.length === 0) return "No agents selected"
    if (selectedAgentIds.length === activeAgents.length) return "All agents"
    if (selectedAgentIds.length === 1) {
      const agent = activeAgents.find((a) => a.id === selectedAgentIds[0])
      return agent?.name || "1 agent"
    }
    return `${selectedAgentIds.length} agents`
  }

  if (activeAgents.length === 0) {
    return (
      <div className="space-y-4 px-4 sm:space-y-6 sm:px-0">
        <div>
          <h2 className="text-xl font-semibold sm:text-2xl">Leads Management</h2>
          <p className="text-muted-foreground mt-1 text-xs sm:text-sm">
            Track and enrich leads from your agents' interactions
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Info className="ml-1 inline-block h-4 w-4" />
                </TooltipTrigger>
                <TooltipContent side="right">
                  <p>This includes all engagements with leads through reply, quote or repost</p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </p>
        </div>
        <div className="bg-background-elevated flex min-h-[50vh] flex-col items-center justify-center rounded-lg border p-6 sm:h-[60vh] sm:p-8">
          <Users className="text-muted-foreground mb-4 h-10 w-10 sm:h-12 sm:w-12" />
          <h3 className="mb-2 text-center text-lg font-semibold sm:text-xl">No Active Agents</h3>
          <p className="text-muted-foreground text-center text-sm sm:text-base">
            Complete setting up your agents to manage their leads.
          </p>
        </div>
      </div>
    )
  }

  const selectedAgents = activeAgents.filter((agent) => selectedAgentIds.includes(agent.id))

  return (
    <div className="space-y-4 px-4 sm:space-y-6 sm:px-0">
      <div>
        <h2 className="text-xl font-semibold sm:text-2xl">Leads Management</h2>
        <p className="text-muted-foreground mt-1 text-xs sm:text-sm">
          Track and enrich leads from your agents' interactions
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Info className="ml-1 inline-block h-4 w-4 cursor-help" />
              </TooltipTrigger>
              <TooltipContent side="right">
                <p>This includes all engagements with leads through reply, quote or repost</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </p>
      </div>

      {/* Filters and Search */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        {/* Left side - Agent Filter and Status */}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="w-full justify-between sm:w-[250px]">
                <span className="truncate">{getFilterLabel()}</span>
                <ChevronDown className="h-4 w-4 shrink-0 opacity-50" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-full sm:w-[250px]">
              <DropdownMenuItem onClick={handleSelectAll}>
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

          <span className="text-muted-foreground px-1 text-xs sm:px-0 sm:text-sm">
            {selectedAgentIds.length === 1
              ? "Viewing leads from 1 agent"
              : `Viewing leads from ${selectedAgentIds.length} agents`}
          </span>
        </div>

        {/* Right side - Search */}
        <StandardInput
          placeholder="Search leads"
          className="w-full sm:max-w-xs"
          leftIconElement={MagnifyingGlassIcon}
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
      </div>

      {/* Leads Content */}
      {selectedAgents.length > 0 ? (
        <div className="space-y-4">
          {selectedAgents.map((agent) => (
            <LeadsContent
              key={agent.id}
              agentId={agent.id}
              agentName={agent.name}
              userId={user.id}
              userCharacters={user.characters}
              showAgentHeader={selectedAgents.length > 1}
              searchQuery={searchQuery}
            />
          ))}
        </div>
      ) : (
        <div className="bg-background-elevated flex min-h-[300px] flex-col items-center justify-center rounded-lg border p-6 sm:h-[400px] sm:p-8">
          <Users className="text-muted-foreground mb-4 h-10 w-10 sm:h-12 sm:w-12" />
          <h3 className="mb-2 text-center text-base font-semibold sm:text-lg">
            No Agents Selected
          </h3>
          <p className="text-muted-foreground max-w-md px-4 text-center text-sm sm:px-0 sm:text-base">
            Select one or more agents from the dropdown above to view their leads.
          </p>
        </div>
      )}
    </div>
  )
}
